"""
Serializers for the Interview app.
Handles validation for interview creation and serialization of responses.
"""
from rest_framework import serializers


class InterviewCreateSerializer(serializers.Serializer):
    """Serializer for interview setup configuration."""
    company_target = serializers.CharField(required=False, allow_blank=True, max_length=100, default="General Tech")
    role_target = serializers.CharField(required=True, max_length=100)
    difficulty = serializers.ChoiceField(choices=["easy", "medium", "hard"], default="medium")
    interview_type = serializers.ChoiceField(choices=["text", "voice", "coding"], default="text")
    question_count = serializers.IntegerField(min_value=3, max_value=15, default=5)

    def validate(self, data):
        interview_type = data.get("interview_type")
        role_target = data.get("role_target", "")
        if interview_type == "coding" and "python" not in role_target.lower():
            raise serializers.ValidationError({
                "error": "Non-Python roles are not supported for coding interviews."
            })
        return data



class QuestionSerializer(serializers.Serializer):
    """Serializer for a single question object stored inside the interview."""
    question_text = serializers.CharField()
    category = serializers.CharField()
    difficulty = serializers.CharField()
    expected_topics = serializers.ListField(child=serializers.CharField(), required=False, default=[])


class InterviewResponseSerializer(serializers.Serializer):
    """Detailed serializer for an active/completed interview session."""
    id = serializers.CharField(read_only=True)
    interview_type = serializers.CharField()
    company_target = serializers.CharField(required=False, allow_null=True, allow_blank=True)
    role_target = serializers.CharField()
    difficulty = serializers.CharField()
    status = serializers.CharField()
    questions = QuestionSerializer(many=True)
    reasoning = serializers.CharField(required=False, allow_null=True, allow_blank=True)
    started_at = serializers.DateTimeField()
    completed_at = serializers.DateTimeField(required=False, allow_null=True)


class InterviewListSerializer(serializers.Serializer):
    """Simplified serializer for listing previous interviews."""
    id = serializers.CharField(read_only=True)
    interview_type = serializers.CharField()
    company_target = serializers.CharField(required=False, allow_null=True, allow_blank=True)
    role_target = serializers.CharField()
    difficulty = serializers.CharField()
    status = serializers.CharField()
    question_count = serializers.SerializerMethodField()
    started_at = serializers.DateTimeField()
    completed_at = serializers.DateTimeField(required=False, allow_null=True)

    def get_question_count(self, obj):
        return len(obj.questions) if obj.questions else 0
