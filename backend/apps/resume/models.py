"""
Resume app MongoDB collection schema.
Collection: resumes
"""
from datetime import datetime
import mongoengine as me
from apps.authentication.models import User


class Resume(me.Document):
    """Stores uploaded resume metadata and all AI/ML extracted data."""
    user_id = me.ReferenceField(User, required=True)
    file_path = me.StringField(required=True)
    file_name = me.StringField()
    file_type = me.StringField(choices=["pdf", "docx"])
    raw_text = me.StringField()               # Extracted raw text from the file
    target_job = me.StringField()
    target_company = me.StringField()

    # Gemini extraction output (Phase 2 — populated later)
    parsed_data = me.DictField()              # Full ParsedResumeSchema dict

    # ML/ATS computed fields (Phase 2 — populated later)
    ats_score = me.FloatField()               # 0-100
    ats_category = me.StringField(
        choices=["Low Match", "Moderate Match", "Strong Match"]
    )
    missing_skills = me.ListField(me.StringField())
    grammar_score = me.IntField()             # 1-10

    uploaded_at = me.DateTimeField(default=datetime.utcnow)
    updated_at = me.DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "resumes",
        "indexes": ["user_id"],
    }

    def save(self, *args, **kwargs):
        self.updated_at = datetime.utcnow()
        return super().save(*args, **kwargs)
