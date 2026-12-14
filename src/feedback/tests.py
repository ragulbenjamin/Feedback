from unittest import mock

from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient, APITestCase

from . import customer as customer_auth
from .models import (
    CategoryGroup,
    Customer,
    CustomerFeedback,
    CustomerIdentity,
    FeedbackCategory,
    FeedbackStatus,
    FeedbackType,
)


class CustomerApiTests(APITestCase):
    def test_categories_filtered_by_type(self):
        res = self.client.get("/api/categories/?type=complaint")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data)
        self.assertTrue(
            all(c["feedback_type"] == "complaint" for c in res.data)
        )

    def test_lookup_tables_seeded(self):
        self.assertEqual(
            set(FeedbackType.objects.values_list("slug", flat=True)),
            {"rating", "suggestion", "complaint"},
        )
        self.assertEqual(CategoryGroup.objects.count(), 6)
        self.assertFalse(FeedbackCategory.objects.filter(group=None).exists())
        res = self.client.get("/api/feedback-types/")
        self.assertEqual(
            [t["slug"] for t in res.data],
            ["rating", "suggestion", "complaint"],
        )

    def test_inactive_type_rejected(self):
        FeedbackType.objects.filter(slug="suggestion").update(is_active=False)
        cat = FeedbackCategory.objects.filter(
            feedback_type__slug="suggestion"
        ).first()
        res = self.client.post(
            "/api/feedback/",
            {
                "feedback_type": "suggestion",
                "category": cat.id,
                "message": "x",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 400)

    def test_submit_rating_gets_pending_status(self):
        res = self.client.post(
            "/api/feedback/",
            {"feedback_type": "rating", "rating": 5, "tea_rating": 4},
            format="json",
        )
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(CustomerFeedback.objects.get().status.slug, "pending")

    def test_rating_requires_overall_stars(self):
        res = self.client.post(
            "/api/feedback/", {"feedback_type": "rating"}, format="json"
        )
        self.assertEqual(res.status_code, 400)

    def test_suggestion_rejects_complaint_category(self):
        cat = FeedbackCategory.objects.filter(
            feedback_type__slug="complaint"
        ).first()
        res = self.client.post(
            "/api/feedback/",
            {
                "feedback_type": "suggestion",
                "category": cat.id,
                "message": "x",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 400)


class AdminApiTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            "owner", password="pass12345", is_staff=True
        )
        cat = FeedbackCategory.objects.filter(
            feedback_type__slug="complaint"
        ).first()
        self.fb = CustomerFeedback.objects.create(
            feedback_type=FeedbackType.objects.get(slug="complaint"),
            category=cat,
            message="Cold tea",
        )

    def test_admin_endpoints_need_staff(self):
        self.assertEqual(
            self.client.get("/api/admin/feedback/").status_code, 403
        )
        self.assertEqual(
            self.client.get("/api/admin/dashboard/").status_code, 403
        )

    def test_login_status_update_and_response(self):
        res = self.client.post(
            "/api/auth/login/",
            {"username": "owner", "password": "pass12345"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        resolved = FeedbackStatus.objects.get(slug="resolved")
        res = self.client.patch(
            f"/api/admin/feedback/{self.fb.id}/",
            {"status": resolved.id, "message": "hacked"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.fb.refresh_from_db()
        self.assertEqual(self.fb.status, resolved)
        self.assertEqual(self.fb.message, "Cold tea")  # read-only
        res = self.client.post(
            f"/api/admin/feedback/{self.fb.id}/response/",
            {"response": "Sorry!"},
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        dash = self.client.get("/api/admin/dashboard/").data
        self.assertEqual(dash["total"], 1)
        self.assertEqual(dash["by_type"]["complaint"], 1)
        self.assertEqual(
            dash["by_group"][0]["name"], self.fb.category.group.name
        )
        listed = self.client.get(
            "/api/admin/feedback/?type=complaint"
            f"&group={self.fb.category.group.slug}"
        ).data
        self.assertEqual(listed["count"], 1)
        self.assertEqual(listed["results"][0]["feedback_type"], "complaint")
        self.assertEqual(
            len(self.client.get("/api/admin/category-groups/").data), 6
        )
        for period in ("daily", "weekly", "monthly"):
            rep = self.client.get(f"/api/admin/reports/?period={period}")
            self.assertEqual(rep.status_code, 200)
            self.assertEqual(rep.data["series"][0]["complaints"], 1)
        self.assertEqual(
            self.client.get("/api/admin/qr/")["Content-Type"], "image/png"
        )


def google_claims(sub="g-123", email="asha@example.com", nonce=None):
    return {
        "sub": sub,
        "email": email,
        "email_verified": True,
        "name": "Asha",
        "picture": "https://example.com/a.png",
        "nonce": nonce,
    }


class CustomerAuthTests(APITestCase):
    def setUp(self):
        cache.clear()  # reset rate-limit counters between tests

    def nonce(self):
        return self.client.post("/api/customer/auth/nonce/").data["nonce"]

    def google_login(self, **claims):
        nonce = claims.pop("nonce", None) or self.nonce()
        with mock.patch.object(
            customer_auth,
            "verify_google_token",
            return_value=google_claims(nonce=nonce, **claims),
        ):
            return self.client.post(
                "/api/customer/auth/google/",
                {"credential": "x"},
                format="json",
            )

    def test_config_is_public(self):
        res = self.client.get("/api/customer/auth/config/")
        self.assertEqual(res.status_code, 200)
        self.assertIn("google_client_id", res.data)

    def test_google_login_creates_customer_and_session(self):
        res = self.google_login()
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["email"], "asha@example.com")
        self.assertEqual(res.data["providers"], ["Google"])
        me = self.client.get("/api/customer/me/")
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.data["name"], "Asha")
        # signing in again reuses the same customer
        self.google_login()
        self.assertEqual(Customer.objects.count(), 1)

    def test_nonce_mismatch_rejected(self):
        self.nonce()
        res = self.google_login(nonce="wrong")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(Customer.objects.count(), 0)

    def test_nonce_is_single_use(self):
        nonce = self.nonce()
        self.assertEqual(self.google_login(nonce=nonce).status_code, 200)
        self.assertEqual(self.google_login(nonce=nonce).status_code, 400)

    def test_apple_links_to_same_verified_email(self):
        self.google_login()
        nonce = self.nonce()
        claims = {
            "sub": "apple-1",
            "email": "asha@example.com",
            "email_verified": "true",
            "nonce": nonce,
        }
        with mock.patch.object(
            customer_auth, "verify_apple_token", return_value=claims
        ):
            res = self.client.post(
                "/api/customer/auth/apple/",
                {"id_token": "x", "user": {"name": {"firstName": "A"}}},
                format="json",
            )
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(Customer.objects.count(), 1)
        self.assertEqual(res.data["providers"], ["Apple", "Google"])
        self.assertEqual(CustomerIdentity.objects.count(), 2)

    def test_unconfigured_provider_gives_clear_error(self):
        self.nonce()
        res = self.client.post(
            "/api/customer/auth/google/", {"credential": "abc"}, format="json"
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("not set up", res.data["detail"])

    def test_signed_in_feedback_is_linked_and_listed(self):
        self.google_login()
        res = self.client.post(
            "/api/feedback/",
            {"feedback_type": "rating", "rating": 4},
            format="json",
        )
        self.assertEqual(res.status_code, 201, res.data)
        # anonymous feedback from someone else stays unlinked/hidden
        APIClient().post(
            "/api/feedback/",
            {"feedback_type": "rating", "rating": 1},
            format="json",
        )
        mine = self.client.get("/api/customer/feedback/").data
        self.assertEqual([f["rating"] for f in mine], [4])
        self.assertEqual(
            CustomerFeedback.objects.filter(customer=None).count(), 1
        )

    def test_customer_endpoints_need_sign_in(self):
        self.assertEqual(self.client.get("/api/customer/me/").status_code, 403)
        self.assertEqual(
            self.client.get("/api/customer/feedback/").status_code, 403
        )

    def test_customer_cannot_use_admin_api(self):
        self.google_login()
        self.assertEqual(
            self.client.get("/api/admin/dashboard/").status_code, 403
        )

    def test_owner_and_customer_sessions_are_separate(self):
        User.objects.create_user("owner", password="pw12345!", is_staff=True)
        self.google_login()
        self.client.post(
            "/api/auth/login/",
            {"username": "owner", "password": "pw12345!"},
            format="json",
        )
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 200)
        self.assertEqual(self.client.get("/api/customer/me/").status_code, 200)
        self.client.post("/api/auth/logout/")
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)
        self.assertEqual(self.client.get("/api/customer/me/").status_code, 200)
        self.client.post("/api/customer/auth/logout/")
        self.assertEqual(self.client.get("/api/customer/me/").status_code, 403)

    def test_customer_session_enforces_csrf(self):
        client = APIClient(enforce_csrf_checks=True)
        client.force_authenticate(user=None)
        nonce = client.post("/api/customer/auth/nonce/").data["nonce"]
        with mock.patch.object(
            customer_auth,
            "verify_google_token",
            return_value=google_claims(nonce=nonce),
        ):
            client.post(
                "/api/customer/auth/google/",
                {"credential": "x"},
                format="json",
            )
        res = client.post(
            "/api/feedback/",
            {"feedback_type": "rating", "rating": 5},
            format="json",
        )
        self.assertEqual(res.status_code, 403)

    @override_settings(CUSTOMER_DEV_LOGIN=False)
    def test_dev_login_off_by_default(self):
        res = self.client.post(
            "/api/customer/auth/dev/", {"email": "a@b.c"}, format="json"
        )
        self.assertEqual(res.status_code, 404)

    @override_settings(CUSTOMER_DEV_LOGIN=True)
    def test_dev_login_when_enabled(self):
        res = self.client.post(
            "/api/customer/auth/dev/",
            {"email": "Dev@Shop.test"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["email"], "dev@shop.test")
