"""
Serializers for the Evaluation app.
Handles validation for answer submission and serialization of results.
"""
from rest_framework import serializers


class AnswerSubmitSerializer(serializers.Serializer):
    """Serializer for submitting a text answer for evaluation."""
    interview_id = serializers.CharField(required=True)
    question_index = serializers.IntegerField(required=True, min_value=0)
    user_response = serializers.CharField(required=True, min_length=10)
    response_duration_seconds = serializers.FloatField(required=False, default=0.0)


class SingleBatchAnswerSerializer(serializers.Serializer):
    """Serializer for an individual answer inside a batch submission."""
    question_index = serializers.IntegerField(required=True, min_value=0)
    user_response = serializers.CharField(required=True, min_length=10)
    response_duration_seconds = serializers.FloatField(required=False, default=0.0)


class BatchAnswerSubmitSerializer(serializers.Serializer):
    """Serializer for batch submitting multiple text answers."""
    interview_id = serializers.CharField(required=True)
    answers = serializers.ListField(
        child=SingleBatchAnswerSerializer(),
        allow_empty=False
    )


class VoiceAnswerSubmitSerializer(serializers.Serializer):
    """Serializer for submitting a voice recording for evaluation."""
    interview_id = serializers.CharField(required=True)
    question_index = serializers.IntegerField(required=True, min_value=0)
    audio_file = serializers.FileField(required=True)
    response_duration_seconds = serializers.FloatField(required=False, default=0.0)


class AnswerResponseSerializer(serializers.Serializer):
    """Full response serializer for a scored answer."""
    id = serializers.CharField(read_only=True)
    interview_id = serializers.CharField()
    question_text = serializers.CharField()
    question_index = serializers.IntegerField()
    user_response = serializers.CharField()
    audio_file_path = serializers.CharField(required=False, allow_null=True)
    gemini_qualitative_scores = serializers.DictField()
    ml_final_score = serializers.FloatField()
    feedback = serializers.CharField()
    response_duration_seconds = serializers.FloatField()
    submitted_at = serializers.DateTimeField()


class AnswerListSerializer(serializers.Serializer):
    """Compact serializer for listing answers within an interview."""
    id = serializers.CharField(read_only=True)
    question_text = serializers.CharField()
    question_index = serializers.IntegerField()
    ml_final_score = serializers.FloatField()
    feedback = serializers.CharField()
    submitted_at = serializers.DateTimeField()
