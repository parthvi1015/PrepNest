"""
Authentication app MongoDB collection schemas.
Collections: users, otp_records, refresh_tokens
"""
from datetime import datetime
import mongoengine as me


class User(me.Document):
    """Master user document. Roles: student, admin."""
    email = me.StringField(required=True, unique=True, max_length=254)
    password_hash = me.StringField(required=True)
    full_name = me.StringField(required=True, max_length=150)
    role = me.StringField(choices=["student", "admin"], default="student")
    target_job = me.StringField(max_length=100)
    target_company = me.StringField(max_length=100)
    is_verified = me.BooleanField(default=False)
    created_at = me.DateTimeField(default=datetime.utcnow)
    updated_at = me.DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "users",
        "indexes": ["email"],
    }

    def save(self, *args, **kwargs):
        self.updated_at = datetime.utcnow()
        return super().save(*args, **kwargs)

    @property
    def is_authenticated(self):
        return True

    @property
    def is_anonymous(self):
        return False

    def __str__(self):
        return f"<User {self.email} ({self.role})>"


class OTPRecord(me.Document):
    """One-time password records. TTL index auto-expires documents."""
    email = me.StringField(required=True)
    otp_code = me.StringField(required=True, max_length=6)
    purpose = me.StringField(choices=["signup", "password_reset"], required=True)
    created_at = me.DateTimeField(default=datetime.utcnow)
    expires_at = me.DateTimeField(required=True)
    is_used = me.BooleanField(default=False)

    meta = {
        "collection": "otp_records",
        "indexes": [
            "email",
            # TTL index: MongoDB auto-deletes documents when expires_at is past
            {"fields": ["expires_at"], "expireAfterSeconds": 0},
        ],
    }

    def __str__(self):
        return f"<OTP {self.email} ({self.purpose})>"


class RefreshToken(me.Document):
    """Stored refresh tokens, supporting blacklisting on logout."""
    user_id = me.ReferenceField(User, required=True)
    token = me.StringField(required=True, unique=True)
    created_at = me.DateTimeField(default=datetime.utcnow)
    expires_at = me.DateTimeField(required=True)
    is_blacklisted = me.BooleanField(default=False)

    meta = {
        "collection": "refresh_tokens",
        "indexes": ["token", "user_id"],
    }

    def __str__(self):
        return f"<RefreshToken user={self.user_id.id} blacklisted={self.is_blacklisted}>"
