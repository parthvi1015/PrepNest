"""
Authentication views: signup, verify-otp, login, refresh, logout, profile, resend-otp.
Admin signup uses the same endpoint with role=admin + admin_secret header.
"""
import hashlib
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated

from apps.authentication.models import User, RefreshToken
from apps.authentication.serializers import (
    SignupSerializer,
    OTPVerifySerializer,
    LoginSerializer,
    TokenRefreshSerializer,
    LogoutSerializer,
    ResendOTPSerializer,
    UserProfileSerializer,
)
from apps.authentication.otp_service import create_otp_record, send_otp_email, verify_otp
from apps.authentication.jwt_utils import (
    generate_access_token,
    generate_refresh_token,
    decode_token,
)
import jwt


def _hash_password(password: str) -> str:
    """SHA-256 hash of password. For production, use bcrypt/argon2."""
    return hashlib.sha256(password.encode()).hexdigest()


def _check_password(password: str, hashed: str) -> bool:
    return hashlib.sha256(password.encode()).hexdigest() == hashed


# ---------------------------------------------------------------------------
# POST /api/auth/signup/
# ---------------------------------------------------------------------------
class SignupView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = SignupSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        user = User(
            email=data["email"],
            password_hash=_hash_password(data["password"]),
            full_name=data["full_name"],
            role=data.get("role", "student"),
            is_verified=False,
        )
        user.save()

        # Generate and send OTP
        otp_code = create_otp_record(data["email"], purpose="signup")
        send_otp_email(data["email"], otp_code, purpose="signup")

        return Response(
            {"message": "Account created. Check your email for the OTP verification code."},
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------------------
# POST /api/auth/verify-otp/
# ---------------------------------------------------------------------------
class VerifyOTPView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = OTPVerifySerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        valid = verify_otp(data["email"], data["otp_code"], data["purpose"])

        if not valid:
            return Response(
                {"error": "Invalid or expired OTP."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Mark user as verified
        try:
            user = User.objects.get(email=data["email"])
        except User.DoesNotExist:
            return Response({"error": "User not found."}, status=status.HTTP_404_NOT_FOUND)

        user.is_verified = True
        user.save()

        return Response({"message": "Email verified successfully. You can now log in."})


# ---------------------------------------------------------------------------
# POST /api/auth/login/
# ---------------------------------------------------------------------------
class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data

        try:
            user = User.objects.get(email=data["email"])
        except User.DoesNotExist:
            return Response(
                {"error": "Invalid email or password."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if not _check_password(data["password"], user.password_hash):
            return Response(
                {"error": "Invalid email or password."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if not user.is_verified:
            return Response(
                {"error": "Email not verified. Please verify your email before logging in."},
                status=status.HTTP_403_FORBIDDEN,
            )

        access_token = generate_access_token(user)
        refresh_token = generate_refresh_token(user)

        return Response({
            "access_token": access_token,
            "refresh_token": refresh_token,
            "user": {
                "id": str(user.id),
                "email": user.email,
                "full_name": user.full_name,
                "role": user.role,
            },
        })


# ---------------------------------------------------------------------------
# POST /api/auth/refresh/
# ---------------------------------------------------------------------------
class TokenRefreshView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = TokenRefreshSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        raw_token = serializer.validated_data["refresh_token"]

        # Check blacklist
        try:
            record = RefreshToken.objects.get(token=raw_token)
        except RefreshToken.DoesNotExist:
            return Response(
                {"error": "Refresh token not found."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if record.is_blacklisted:
            return Response(
                {"error": "Refresh token has been revoked."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        # Decode and validate
        try:
            payload = decode_token(raw_token)
        except jwt.ExpiredSignatureError:
            return Response(
                {"error": "Refresh token has expired."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        except jwt.InvalidTokenError:
            return Response(
                {"error": "Invalid refresh token."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if payload.get("token_type") != "refresh":
            return Response(
                {"error": "Expected a refresh token."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user = User.objects.get(id=payload["user_id"])
        except User.DoesNotExist:
            return Response({"error": "User not found."}, status=status.HTTP_404_NOT_FOUND)

        new_access_token = generate_access_token(user)
        return Response({"access_token": new_access_token})


# ---------------------------------------------------------------------------
# POST /api/auth/logout/
# ---------------------------------------------------------------------------
class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        raw_token = serializer.validated_data["refresh_token"]

        try:
            record = RefreshToken.objects.get(token=raw_token)
            record.is_blacklisted = True
            record.save()
        except RefreshToken.DoesNotExist:
            pass  # Already gone — treat as success

        return Response({"message": "Logged out successfully."})


# ---------------------------------------------------------------------------
# GET|PUT /api/auth/profile/
# ---------------------------------------------------------------------------
class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        serializer = UserProfileSerializer({
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
            "is_verified": user.is_verified,
            "target_job": user.target_job or "",
            "target_company": user.target_company or "",
            "created_at": user.created_at,
        })
        return Response(serializer.data)

    def put(self, request):
        user = request.user
        serializer = UserProfileSerializer(data=request.data, partial=True)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        if "full_name" in data:
            user.full_name = data["full_name"]
        if "target_job" in data:
            user.target_job = data["target_job"]
        if "target_company" in data:
            user.target_company = data["target_company"]
        user.save()

        return Response({"message": "Profile updated successfully."})


# ---------------------------------------------------------------------------
# POST /api/auth/resend-otp/
# ---------------------------------------------------------------------------
class ResendOTPView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ResendOTPSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        otp_code = create_otp_record(data["email"], purpose=data["purpose"])
        send_otp_email(data["email"], otp_code, purpose=data["purpose"])

        return Response({"message": "A new OTP has been sent to your email."})
