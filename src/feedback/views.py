import io
from datetime import timedelta

import qrcode
from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.db.models import Avg, Count, Q
from django.db.models.functions import TruncDate, TruncMonth, TruncWeek
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_date
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from .models import (
    CategoryGroup,
    CustomerFeedback,
    FeedbackCategory,
    FeedbackStatus,
    FeedbackType,
)
from .customer import SESSION_CUSTOMER, CustomerSessionAuthentication
from .serializers import (
    AdminFeedbackSerializer,
    CategorySerializer,
    LookupSerializer,
    FeedbackSubmitSerializer,
    ResponseSerializer,
    StatusSerializer,
)

RATING_AVGS = {
    "rating": Avg("rating"),
    "tea_rating": Avg("tea_rating"),
    "food_rating": Avg("food_rating"),
    "cleanliness_rating": Avg("cleanliness_rating"),
    "service_rating": Avg("service_rating"),
}


def _round(d):
    return {k: (round(v, 2) if v is not None else None) for k, v in d.items()}


# ---------------------------------------------------------------- auth
@api_view(["GET"])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def csrf(request):
    return Response({"detail": "ok"})


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request):
    user = authenticate(
        request,
        username=request.data.get("username"),
        password=request.data.get("password"),
    )
    if user is None or not user.is_staff:
        return Response(
            {"detail": "Invalid username or password."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    login(request, user)
    return Response({"username": user.username})


@api_view(["POST"])
@permission_classes([AllowAny])
def logout_view(request):
    # Owner logout must not sign out a customer in the same browser.
    customer_id = request.session.get(SESSION_CUSTOMER)
    logout(request)
    if customer_id:
        request.session[SESSION_CUSTOMER] = customer_id
    return Response({"detail": "Logged out."})


@api_view(["GET"])
@permission_classes([AllowAny])
def me(request):
    if request.user.is_authenticated and request.user.is_staff:
        return Response({"username": request.user.username})
    return Response(
        {"detail": "Not logged in."}, status=status.HTTP_401_UNAUTHORIZED
    )


# ---------------------------------------------------------------- customer
class SubmitThrottle(AnonRateThrottle):
    rate = "20/hour"


class CategoryList(generics.ListAPIView):
    serializer_class = CategorySerializer
    permission_classes = [AllowAny]
    pagination_class = None

    def get_queryset(self):
        qs = FeedbackCategory.objects.filter(
            is_active=True, feedback_type__is_active=True
        ).select_related("feedback_type", "group")
        ftype = self.request.query_params.get("type")
        return qs.filter(feedback_type__slug=ftype) if ftype else qs


class FeedbackCreate(generics.CreateAPIView):
    serializer_class = FeedbackSubmitSerializer
    permission_classes = [AllowAny]
    # Anonymous QR submissions need no session/CSRF. If a customer is signed
    # in, CSRF is enforced and the feedback is linked to their account.
    authentication_classes = [CustomerSessionAuthentication]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    throttle_classes = [SubmitThrottle]

    def perform_create(self, serializer):
        customer = self.request.auth
        serializer.save(customer=customer if customer else None)


# ---------------------------------------------------------------- admin
class AdminFeedbackList(generics.ListAPIView):
    serializer_class = AdminFeedbackSerializer
    permission_classes = [IsAdminUser]

    def get_queryset(self):
        p = self.request.query_params
        qs = CustomerFeedback.objects.select_related(
            "feedback_type", "category__group", "status", "customer"
        ).prefetch_related("responses__responded_by")
        if p.get("type"):
            qs = qs.filter(feedback_type__slug=p["type"])
        if p.get("status"):
            qs = qs.filter(status__slug=p["status"])
        if p.get("group"):
            qs = qs.filter(category__group__slug=p["group"])
        if p.get("category"):
            qs = qs.filter(category_id=p["category"])
        if p.get("rating"):
            qs = qs.filter(rating=p["rating"])
        if p.get("search"):
            s = p["search"]
            qs = qs.filter(
                Q(message__icontains=s)
                | Q(customer_name__icontains=s)
                | Q(customer_phone__icontains=s)
            )
        if d := parse_date(p.get("date_from", "")):
            qs = qs.filter(created_at__date__gte=d)
        if d := parse_date(p.get("date_to", "")):
            qs = qs.filter(created_at__date__lte=d)
        return qs


class AdminFeedbackDetail(generics.RetrieveUpdateAPIView):
    serializer_class = AdminFeedbackSerializer
    permission_classes = [IsAdminUser]
    queryset = CustomerFeedback.objects.select_related(
        "feedback_type", "category__group", "status", "customer"
    )
    http_method_names = ["get", "patch"]


@api_view(["POST"])
@permission_classes([IsAdminUser])
def add_response(request, pk):
    feedback = get_object_or_404(CustomerFeedback, pk=pk)
    serializer = ResponseSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save(feedback=feedback, responded_by=request.user)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsAdminUser])
def statuses(request):
    return Response(
        StatusSerializer(FeedbackStatus.objects.all(), many=True).data
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def feedback_types(request):
    return Response(
        LookupSerializer(
            FeedbackType.objects.filter(is_active=True), many=True
        ).data
    )


@api_view(["GET"])
@permission_classes([IsAdminUser])
def category_groups(request):
    return Response(
        LookupSerializer(
            CategoryGroup.objects.filter(is_active=True), many=True
        ).data
    )


@api_view(["GET"])
@permission_classes([IsAdminUser])
def dashboard(request):
    qs = CustomerFeedback.objects.all()
    today = timezone.localdate()
    by_type = FeedbackType.objects.annotate(count=Count("feedback")).values(
        "slug", "name", "count"
    )
    by_status = list(
        FeedbackStatus.objects.annotate(count=Count("feedback")).values(
            "name", "slug", "count"
        )
    )
    open_complaints = (
        qs.filter(feedback_type__slug=FeedbackType.COMPLAINT)
        .exclude(status__slug__in=["resolved", "rejected"])
        .count()
    )
    by_group = list(
        qs.exclude(category=None)
        .values("category__group__slug", "category__group__name")
        .annotate(count=Count("id"))
        .order_by("-count")
    )
    distribution = dict(
        qs.exclude(rating=None).values_list("rating").annotate(c=Count("id"))
    )
    recent = AdminFeedbackSerializer(
        qs.select_related(
            "feedback_type", "category__group", "status", "customer"
        ).prefetch_related("responses")[:5],
        many=True,
        context={"request": request},
    ).data
    return Response(
        {
            "total": qs.count(),
            "today": qs.filter(created_at__date=today).count(),
            "by_type": {t["slug"]: t["count"] for t in by_type},
            "types": list(by_type),
            "open_complaints": open_complaints,
            "averages": _round(qs.aggregate(**RATING_AVGS)),
            "by_status": by_status,
            "by_group": [
                {
                    "group": g["category__group__slug"],
                    "name": g["category__group__name"],
                    "count": g["count"],
                }
                for g in by_group
            ],
            "rating_distribution": {
                str(i): distribution.get(i, 0) for i in range(1, 6)
            },
            "recent": recent,
        }
    )


REPORT_PERIODS = {
    "daily": (TruncDate, timedelta(days=13)),
    "weekly": (TruncWeek, timedelta(weeks=11)),
    "monthly": (TruncMonth, timedelta(days=365)),
}


@api_view(["GET"])
@permission_classes([IsAdminUser])
def reports(request):
    period = request.query_params.get("period", "daily")
    if period not in REPORT_PERIODS:
        return Response(
            {"detail": "period must be daily, weekly or monthly."}, status=400
        )
    trunc, span = REPORT_PERIODS[period]
    end = (
        parse_date(request.query_params.get("date_to", ""))
        or timezone.localdate()
    )
    start = parse_date(request.query_params.get("date_from", "")) or (
        end - span
    )
    qs = CustomerFeedback.objects.filter(
        created_at__date__gte=start, created_at__date__lte=end
    )

    rows = (
        qs.annotate(bucket=trunc("created_at"))
        .values("bucket")
        .annotate(
            total=Count("id"),
            ratings=Count(
                "id", filter=Q(feedback_type__slug=FeedbackType.RATING)
            ),
            suggestions=Count(
                "id", filter=Q(feedback_type__slug=FeedbackType.SUGGESTION)
            ),
            complaints=Count(
                "id", filter=Q(feedback_type__slug=FeedbackType.COMPLAINT)
            ),
            resolved=Count("id", filter=Q(status__slug="resolved")),
            avg_rating=Avg("rating"),
        )
        .order_by("bucket")
    )
    series = [
        {
            **r,
            "bucket": (
                r["bucket"].date()
                if hasattr(r["bucket"], "date")
                else r["bucket"]
            ).isoformat(),
            "avg_rating": (
                round(r["avg_rating"], 2)
                if r["avg_rating"] is not None
                else None
            ),
        }
        for r in rows
    ]
    categories = list(
        qs.exclude(category=None)
        .values(
            "category__name",
            "category__group__slug",
            "category__group__name",
            "feedback_type__slug",
            "feedback_type__name",
        )
        .annotate(
            count=Count("id"),
            resolved=Count("id", filter=Q(status__slug="resolved")),
        )
        .order_by("-count")
    )
    return Response(
        {
            "period": period,
            "date_from": start.isoformat(),
            "date_to": end.isoformat(),
            "totals": {
                "total": qs.count(),
                **_round(qs.aggregate(**RATING_AVGS)),
            },
            "series": series,
            "categories": [
                {
                    "name": c["category__name"],
                    "group": c["category__group__slug"],
                    "group_name": c["category__group__name"],
                    "type": c["feedback_type__slug"],
                    "type_name": c["feedback_type__name"],
                    "count": c["count"],
                    "resolved": c["resolved"],
                }
                for c in categories
            ],
        }
    )


@api_view(["GET"])
@permission_classes([IsAdminUser])
def qr_code(request):
    url = (
        request.query_params.get("url")
        or settings.FRONTEND_URL.rstrip("/") + "/"
    )
    img = qrcode.make(url, box_size=12, border=2)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    resp = HttpResponse(buf.getvalue(), content_type="image/png")
    resp["Content-Disposition"] = 'inline; filename="tea-shop-feedback-qr.png"'
    return resp
