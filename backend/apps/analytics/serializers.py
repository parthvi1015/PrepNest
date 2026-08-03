"""
Serializers for the Analytics app endpoints.
"""
from rest_framework import serializers


class LearningResourceSerializer(serializers.Serializer):
    id = serializers.CharField(read_only=True)
    title = serializers.CharField()
    url = serializers.CharField()
    description = serializers.CharField()
    skill_tags = serializers.ListField(child=serializers.CharField())
    resource_type = serializers.CharField()
    difficulty = serializers.CharField()
    platform = serializers.CharField()


class SkillGapReportSerializer(serializers.Serializer):
    weak_categories = serializers.DictField()
    strong_categories = serializers.DictField()
    at_risk = serializers.BooleanField()
    risk_confidence = serializers.FloatField()
    gemini_weak_tags = serializers.ListField(child=serializers.CharField())
    gemini_strong_tags = serializers.ListField(child=serializers.CharField())
    gemini_focus_areas = serializers.ListField(child=serializers.CharField())
    generated_at = serializers.DateTimeField()


class CategoryMetricSerializer(serializers.Serializer):
    category = serializers.CharField()
    score = serializers.FloatField()
    total_answers = serializers.IntegerField()


class PerformanceSummarySerializer(serializers.Serializer):
    overall_avg_score = serializers.FloatField()
    total_interviews = serializers.IntegerField()
    total_answers = serializers.IntegerField()
    strongest_category = serializers.CharField()
    weakest_category = serializers.CharField()
    at_risk = serializers.BooleanField()
    category_scores = serializers.DictField()
    skill_radar = serializers.ListField(child=CategoryMetricSerializer())
    recent_trend = serializers.ListField(child=serializers.DictField())


class StudentSummarySerializer(serializers.Serializer):
    id = serializers.CharField()
    email = serializers.CharField()
    full_name = serializers.CharField()
    target_job = serializers.CharField(allow_null=True, required=False)
    avg_technical = serializers.FloatField()
    avg_behavioral = serializers.FloatField()
    avg_communication = serializers.FloatField()
    overall_avg = serializers.FloatField()
    interview_count = serializers.IntegerField()
    cluster_id = serializers.IntegerField()
    cluster_label = serializers.CharField()
    at_risk = serializers.BooleanField()


class ClusterCohortSerializer(serializers.Serializer):
    cluster_id = serializers.IntegerField()
    cluster_label = serializers.CharField()
    student_count = serializers.IntegerField()
    avg_score = serializers.FloatField()
    students = StudentSummarySerializer(many=True)


class AdminClusterOverviewSerializer(serializers.Serializer):
    total_students = serializers.IntegerField()
    clusters = ClusterCohortSerializer(many=True)


class AnalyticsSnapshotSerializer(serializers.Serializer):
    snapshot_type = serializers.CharField()
    period_label = serializers.CharField()
    metrics = serializers.DictField()
    interview_count = serializers.IntegerField()
    average_score = serializers.FloatField()
    skill_breakdown = serializers.ListField(child=serializers.DictField())
    cluster_label = serializers.CharField(allow_null=True, required=False)
    coding_stats = serializers.DictField(required=False)
    generated_at = serializers.DateTimeField()

