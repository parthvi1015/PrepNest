"""
Analytics app MongoDB collection schemas.
Collections: analytics_snapshots, learning_resources
"""
from datetime import datetime
import mongoengine as me
from apps.authentication.models import User


class AnalyticsSnapshot(me.Document):
    """
    Pre-aggregated analytics document for fast dashboard rendering.
    One document per user per period.
    """
    user_id = me.ReferenceField(User, required=True)
    snapshot_type = me.StringField(
        choices=["weekly", "monthly", "cumulative"], required=True
    )
    period_label = me.StringField()    # e.g. "2026-W28", "2026-07", "all-time"

    # Core metrics dict — fed directly to Recharts
    # Example: {"technical": 72, "behavioral": 85, "communication": 68}
    metrics = me.DictField()

    interview_count = me.IntField(default=0)
    average_score = me.FloatField(default=0.0)

    # Skill trend breakdown
    # [{skill: str, score: float, trend: "up"|"down"|"stable"}]
    skill_breakdown = me.ListField(me.DictField())

    # K-Means cluster label (Phase 6 — populated later)
    # Example: "Strong Technical / Weak Communication"
    cluster_label = me.StringField()

    generated_at = me.DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "analytics_snapshots",
        "indexes": ["user_id", "snapshot_type", "period_label"],
    }


class LearningResource(me.Document):
    """
    Curated learning resources mapped by skill tags.
    Used by the Skill Gap Analyzer (Phase 6) to deliver recommendations.
    """
    title = me.StringField(required=True)
    url = me.StringField(required=True)
    description = me.StringField()
    skill_tags = me.ListField(me.StringField())
    resource_type = me.StringField(
        choices=["article", "video", "course", "documentation", "practice"]
    )
    difficulty = me.StringField(
        choices=["beginner", "intermediate", "advanced"]
    )
    platform = me.StringField()    # e.g. YouTube, Coursera, LeetCode
    added_at = me.DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "learning_resources",
        "indexes": ["skill_tags"],
    }


class SkillGapReport(me.Document):
    """
    Persisted Skill Gap evaluation report for a user.
    Generated on demand or per interview completion.
    """
    user_id = me.ReferenceField(User, required=True)
    weak_categories = me.DictField()       # {category: {avg_score, is_weak}}
    strong_categories = me.DictField()     # {category: {avg_score, is_weak}}
    at_risk = me.BooleanField(default=False)
    risk_confidence = me.FloatField(default=0.0)
    gemini_weak_tags = me.ListField(me.StringField())
    gemini_strong_tags = me.ListField(me.StringField())
    gemini_focus_areas = me.ListField(me.StringField())
    generated_at = me.DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "skill_gap_reports",
        "indexes": ["user_id", "generated_at"],
    }

