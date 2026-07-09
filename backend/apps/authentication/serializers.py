"""
Authentication serializers using plain DRF Serializer
(MongoEngine doesn't use Django ORM, so ModelSerializer is not applicable).
"""
import re
from rest_framework import serializers


class SignupSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(min_length=8, write_only=True)
    confirm_password = serializers.CharField(min_length=8, write_only=True)
    role = serializers.ChoiceField(choices=["student", "admin"], default="student")
    admin_secret = serializers.CharField(required=False, allow_blank=True)

    def validate_email(self, value):
        from apps.authentication.models import User
        user = User.objects(email=value.lower()).first()
        if user:
            if user.is_verified:
                raise serializers.ValidationError("An account with this email already exists.")
            else:
                # Delete the unverified user to allow them to register again with new parameters
                user.delete()
        return value.lower()

    def validate(self, data):
        if data["password"] != data["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        if data.get("role") == "admin":
            expected = "PREPNEST_ADMIN_2024"
            if data.get("admin_secret") != expected:
                raise serializers.ValidationError(
                    {"admin_secret": "Invalid admin registration secret."}
                )
        return data


class OTPVerifySerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp_code = serializers.CharField(min_length=6, max_length=6)
    purpose = serializers.ChoiceField(
        choices=["signup", "password_reset"], default="signup"
    )

    def validate_email(self, value):
        return value.lower()


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate_email(self, value):
        return value.lower()


class TokenRefreshSerializer(serializers.Serializer):
    refresh_token = serializers.CharField()


class LogoutSerializer(serializers.Serializer):
    refresh_token = serializers.CharField()


class ResendOTPSerializer(serializers.Serializer):
    email = serializers.EmailField()
    purpose = serializers.ChoiceField(
        choices=["signup", "password_reset"], default="signup"
    )

    def validate_email(self, value):
        return value.lower()


class UserProfileSerializer(serializers.Serializer):
    """Read/write user profile fields (not sensitive fields)."""
    full_name = serializers.CharField(max_length=150, required=False)
    target_job = serializers.CharField(max_length=100, required=False, allow_blank=True)
    target_company = serializers.CharField(max_length=100, required=False, allow_blank=True)

    # Read-only fields
    email = serializers.EmailField(read_only=True)
    role = serializers.CharField(read_only=True)
    is_verified = serializers.BooleanField(read_only=True)
    created_at = serializers.DateTimeField(read_only=True)
