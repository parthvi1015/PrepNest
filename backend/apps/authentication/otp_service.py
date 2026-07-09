"""
OTP service: generate, send via Gmail SMTP, and verify 6-digit OTP codes.
"""
import random
import string
import os
from datetime import datetime, timedelta, timezone
from django.core.mail import send_mail
from django.conf import settings


def generate_otp(length: int = 6) -> str:
    """Generate a cryptographically reasonable numeric OTP."""
    return ''.join(random.choices(string.digits, k=length))


def send_otp_email(email: str, otp_code: str, purpose: str = "signup") -> None:
    """
    Send OTP via Gmail SMTP using Django's email backend.
    If settings.DEBUG is True, print the OTP to terminal instead of sending email.
    """
    subject_map = {
        "signup": "PrepNest — Verify your email",
        "password_reset": "PrepNest — Password reset OTP",
    }
    subject = subject_map.get(purpose, "PrepNest — Your OTP")
    expire_minutes = getattr(settings, 'OTP_EXPIRE_MINUTES', 5)

    if getattr(settings, 'DEBUG', False):
        print(f"\n==========================================")
        print(f"[DEBUG MODE] OTP for {email} ({purpose}): {otp_code}")
        print(f"==========================================\n")
        return

    message = (
        f"Hi,\n\n"
        f"Your PrepNest verification code is:\n\n"
        f"    {otp_code}\n\n"
        f"This code expires in {expire_minutes} minute(s).\n"
        f"If you did not request this, please ignore this email.\n\n"
        f"— The PrepNest Team"
    )

    send_mail(
        subject=subject,
        message=message,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[email],
        fail_silently=False,
    )


def create_otp_record(email: str, purpose: str = "signup"):
    """
    Generates a new OTP, saves an OTPRecord to MongoDB, and returns the code.
    Invalidates any existing unused OTPs for this email+purpose pair first.
    """
    from apps.authentication.models import OTPRecord

    # Invalidate previous OTPs for this email+purpose
    OTPRecord.objects(email=email, purpose=purpose, is_used=False).update(
        set__is_used=True
    )

    otp_code = generate_otp()
    expire_minutes = int(os.environ.get('OTP_EXPIRE_MINUTES', 5))
    expires_at = datetime.now(tz=timezone.utc) + timedelta(minutes=expire_minutes)

    OTPRecord(
        email=email,
        otp_code=otp_code,
        purpose=purpose,
        expires_at=expires_at.replace(tzinfo=None),
    ).save()

    return otp_code


def verify_otp(email: str, otp_code: str, purpose: str = "signup") -> bool:
    """
    Validates an OTP code for the given email and purpose.
    Returns True on success, False otherwise.
    Marks the OTP as used on success.
    """
    from apps.authentication.models import OTPRecord

    try:
        record = OTPRecord.objects.get(
            email=email,
            otp_code=otp_code,
            purpose=purpose,
            is_used=False,
        )
    except OTPRecord.DoesNotExist:
        return False

    # Check expiry
    if record.expires_at < datetime.utcnow():
        return False

    # Mark as used
    record.is_used = True
    record.save()
    return True
