"""
Custom JWT utility for PrepNest.
Uses PyJWT directly (not djangorestframework-simplejwt) so we can
authenticate against MongoEngine User documents instead of Django ORM users.
"""
import jwt
import os
from datetime import datetime, timedelta, timezone
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed


def _secret():
    return os.environ.get('SECRET_KEY', 'dev-secret-not-for-production')


def generate_access_token(user) -> str:
    """
    Generate a signed JWT access token for a MongoEngine User document.
    Expiry: JWT_ACCESS_TOKEN_EXPIRE_HOURS (default 1 hour).
    """
    expire_hours = int(os.environ.get('JWT_ACCESS_TOKEN_EXPIRE_HOURS', 1))
    payload = {
        "user_id": str(user.id),
        "email": user.email,
        "role": user.role,
        "token_type": "access",
        "exp": datetime.now(tz=timezone.utc) + timedelta(hours=expire_hours),
        "iat": datetime.now(tz=timezone.utc),
    }
    return jwt.encode(payload, _secret(), algorithm="HS256")


def generate_refresh_token(user) -> str:
    """
    Generate a signed JWT refresh token and persist it in the RefreshToken
    collection for blacklisting support.
    Expiry: JWT_REFRESH_TOKEN_EXPIRE_DAYS (default 30 days).
    """
    from apps.authentication.models import RefreshToken

    expire_days = int(os.environ.get('JWT_REFRESH_TOKEN_EXPIRE_DAYS', 30))
    expires_at = datetime.now(tz=timezone.utc) + timedelta(days=expire_days)

    payload = {
        "user_id": str(user.id),
        "token_type": "refresh",
        "exp": expires_at,
        "iat": datetime.now(tz=timezone.utc),
    }
    token = jwt.encode(payload, _secret(), algorithm="HS256")

    # Persist to MongoDB for blacklist tracking
    RefreshToken(
        user_id=user,
        token=token,
        expires_at=expires_at.replace(tzinfo=None),
    ).save()

    return token


def decode_token(token: str) -> dict:
    """
    Decode and validate a JWT. Raises jwt.ExpiredSignatureError or
    jwt.InvalidTokenError on failure.
    """
    return jwt.decode(token, _secret(), algorithms=["HS256"])


class JWTAuthentication(BaseAuthentication):
    """
    Custom DRF authentication class.
    Reads Bearer token from Authorization header, validates it, and
    attaches the MongoEngine User document to request.user.
    """

    def authenticate(self, request):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return None

        token = auth_header.split(" ", 1)[1]

        try:
            payload = decode_token(token)
        except jwt.ExpiredSignatureError:
            raise AuthenticationFailed("Access token has expired.")
        except jwt.InvalidTokenError:
            raise AuthenticationFailed("Invalid access token.")

        if payload.get("token_type") != "access":
            raise AuthenticationFailed("Expected an access token.")

        from apps.authentication.models import User
        try:
            user = User.objects.get(id=payload["user_id"])
        except User.DoesNotExist:
            raise AuthenticationFailed("User not found.")

        if not user.is_verified:
            raise AuthenticationFailed("Email not verified.")

        return (user, token)

    def authenticate_header(self, request):
        return "Bearer"
