"""Customer sign-in (Google / Apple) and the customer's own dashboard.

Customers are kept apart from Django staff users: the customer id lives in
its own session key, so the owner login and a customer login never replace
or log out each other.
"""

import secrets

import jwt
from django.conf import settings
from django.contrib.auth.models import AnonymousUser
from django.http import Http404
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.authentication import (
    BaseAuthentication,
    SessionAuthentication,
)
from rest_framework.decorators import (
    api_view,
    authentication_classes,
    permission_classes,
    throttle_classes,
)
from rest_framework.permissions import AllowAny, BasePermission
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from .models import AuthProvider, Customer, CustomerIdentity
from .serializers import CustomerFeedbackSerializer, CustomerSerializer

SESSION_CUSTOMER = "customer_id"
SESSION_NONCE = "customer_login_nonce"

GOOGLE_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}
APPLE_ISSUER = "https://appleid.apple.com"
GOOGLE_JWKS = jwt.PyJWKClient("https://www.googleapis.com/oauth2/v3/certs")
APPLE_JWKS = jwt.PyJWKClient("https://appleid.apple.com/auth/keys")


class SignInError(Exception):
    pass


# ---------------------------------------------------------------- auth
class CustomerSessionAuthentication(BaseAuthentication):
    """request.auth = the signed-in Customer (request.user stays anonymous).

    CSRF is enforced whenever a customer session is used.
    """

    def authenticate(self, request):
        customer_id = request._request.session.get(SESSION_CUSTOMER)
        if not customer_id:
            return None
        customer = Customer.objects.filter(
            pk=customer_id, is_active=True
        ).first()
        if customer is None:
            return None
        SessionAuthentication().enforce_csrf(request)
        return (AnonymousUser(), customer)


class IsCustomer(BasePermission):
    def has_permission(self, request, view):
        return isinstance(request.auth, Customer)


class LoginThrottle(AnonRateThrottle):
    rate = "30/hour"


# ---------------------------------------------------------------- tokens
def _decode(token, jwks, audience):
    if not audience:
        raise SignInError("This sign-in option is not set up yet.")
    try:
        key = jwks.get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            key.key,
            algorithms=["RS256"],
            audience=audience,
            options={"require": ["exp", "iat", "iss", "aud", "sub"]},
        )
    except (jwt.PyJWTError, jwt.PyJWKClientError) as exc:
        raise SignInError("Sign-in failed. Please try again.") from exc


def verify_google_token(token):
    claims = _decode(token, GOOGLE_JWKS, settings.GOOGLE_CLIENT_ID)
    if claims.get("iss") not in GOOGLE_ISSUERS:
        raise SignInError("Sign-in failed. Please try again.")
    return claims


def verify_apple_token(token):
    claims = _decode(token, APPLE_JWKS, settings.APPLE_CLIENT_ID)
    if claims.get("iss") != APPLE_ISSUER:
        raise SignInError("Sign-in failed. Please try again.")
    return claims


def _email_verified(claims):
    # Google sends a bool, Apple sends "true"/"false" strings.
    return str(claims.get("email_verified", "")).lower() == "true"


def _check_nonce(request, claims):
    expected = request.session.pop(SESSION_NONCE, None)
    got = claims.get("nonce") or ""
    if not expected or not secrets.compare_digest(str(got), expected):
        raise SignInError("Sign-in expired. Please try again.")


def _find_or_create_customer(provider_slug, claims, name="", avatar=""):
    provider = AuthProvider.objects.get(slug=provider_slug, is_active=True)
    email = claims.get("email", "") if _email_verified(claims) else ""
    identity = (
        CustomerIdentity.objects.select_related("customer")
        .filter(provider=provider, subject=claims["sub"])
        .first()
    )
    if identity:
        customer = identity.customer
    else:
        # Same verified email from another provider = same customer.
        customer = (
            Customer.objects.filter(email__iexact=email).first()
            if email
            else None
        ) or Customer.objects.create(email=email)
        CustomerIdentity.objects.create(
            customer=customer,
            provider=provider,
            subject=claims["sub"],
            email=email,
        )
    if not customer.is_active:
        raise SignInError("This account has been disabled.")
    customer.name = customer.name or name
    customer.email = customer.email or email
    customer.avatar_url = avatar or customer.avatar_url
    customer.last_login_at = timezone.now()
    customer.save()
    return customer


def _start_session(request, customer):
    request.session.cycle_key()  # new session id on sign-in
    request.session[SESSION_CUSTOMER] = customer.pk
    return Response(CustomerSerializer(customer).data)


def _sign_in(request, provider_slug, verify, token, name="", avatar=""):
    if not token:
        return Response(
            {"detail": "Missing sign-in token."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    try:
        claims = verify(token)
        _check_nonce(request, claims)
        customer = _find_or_create_customer(
            provider_slug,
            claims,
            name=name or claims.get("name", ""),
            avatar=avatar or claims.get("picture", ""),
        )
    except (SignInError, AuthProvider.DoesNotExist) as exc:
        msg = str(exc) if isinstance(exc, SignInError) else "Not available."
        return Response({"detail": msg}, status=status.HTTP_400_BAD_REQUEST)
    return _start_session(request, customer)


# ---------------------------------------------------------------- views
@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def auth_config(request):
    """Public settings the login page needs (client IDs are not secret)."""
    return Response(
        {
            "google_client_id": settings.GOOGLE_CLIENT_ID,
            "apple_client_id": settings.APPLE_CLIENT_ID,
            "apple_redirect_uri": settings.APPLE_REDIRECT_URI,
            "dev_login": settings.CUSTOMER_DEV_LOGIN,
        }
    )


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([LoginThrottle])
def auth_nonce(request):
    """One-time value the Google/Apple token must carry back."""
    nonce = secrets.token_urlsafe(24)
    request.session[SESSION_NONCE] = nonce
    return Response({"nonce": nonce})


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([LoginThrottle])
def google_login(request):
    return _sign_in(
        request,
        AuthProvider.GOOGLE,
        verify_google_token,
        request.data.get("credential"),
    )


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([LoginThrottle])
def apple_login(request):
    # Apple sends the name only on the very first sign-in.
    user = request.data.get("user")
    full = user.get("name") if isinstance(user, dict) else None
    full = full if isinstance(full, dict) else {}
    name = " ".join(
        p for p in (full.get("firstName"), full.get("lastName")) if p
    )
    return _sign_in(
        request,
        AuthProvider.APPLE,
        verify_apple_token,
        request.data.get("id_token"),
        name=name,
    )


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def dev_login(request):
    """Email-only sign-in for local testing (DEBUG + CUSTOMER_DEV_LOGIN)."""
    if not settings.CUSTOMER_DEV_LOGIN:
        raise Http404
    email = (request.data.get("email") or "").strip().lower()
    if "@" not in email:
        return Response(
            {"detail": "Enter an email address."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    customer, _ = Customer.objects.get_or_create(
        email=email, defaults={"name": request.data.get("name", "")}
    )
    customer.last_login_at = timezone.now()
    customer.save(update_fields=["last_login_at"])
    return _start_session(request, customer)


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def customer_logout(request):
    request.session.pop(SESSION_CUSTOMER, None)
    return Response({"detail": "Signed out."})


@api_view(["GET"])
@authentication_classes([CustomerSessionAuthentication])
@permission_classes([IsCustomer])
def customer_me(request):
    return Response(CustomerSerializer(request.auth).data)


@api_view(["GET"])
@authentication_classes([CustomerSessionAuthentication])
@permission_classes([IsCustomer])
def my_feedback(request):
    qs = (
        request.auth.feedback.select_related(
            "feedback_type", "category", "status"
        )
        .prefetch_related("responses")
        .order_by("-created_at")[:100]
    )
    return Response(CustomerFeedbackSerializer(qs, many=True).data)
