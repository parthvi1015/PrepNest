"""
Interview app MongoDB collection schema.
Collection: interviews
"""
from datetime import datetime
import mongoengine as me
from apps.authentication.models import User


class Interview(me.Document):
    """Master interview session document."""
    user_id = me.ReferenceField(User, required=True)
    interview_type = me.StringField(
        choices=["text", "voice", "coding"], required=True
    )
    company_target = me.StringField()
    role_target = me.StringField()
    difficulty = me.StringField(choices=["easy", "medium", "hard"], default="medium")
    status = me.StringField(
        choices=["in_progress", "completed", "abandoned"],
        default="in_progress"
    )
    # Generated questions — list of dicts with keys:
    # {question_text, category, difficulty, expected_topics}
    questions = me.ListField(me.DictField())
    reasoning = me.StringField()
    started_at = me.DateTimeField(default=datetime.utcnow)
    completed_at = me.DateTimeField()

    meta = {
        "collection": "interviews",
        "indexes": ["user_id", "status"],
    }
