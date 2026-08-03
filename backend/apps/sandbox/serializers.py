"""
Serializers for Sandbox app code submission and results endpoints.
"""
from rest_framework import serializers


class CodeSubmitSerializer(serializers.Serializer):
    interview_id = serializers.CharField(required=True)
    question_index = serializers.IntegerField(required=True, min_value=0)
    code_payload = serializers.CharField(required=True, allow_blank=False)
    language = serializers.ChoiceField(choices=["python"], default="python")


class TestCaseResultSerializer(serializers.Serializer):
    input = serializers.CharField(allow_blank=True)
    expected_output = serializers.CharField(allow_blank=True)
    actual_output = serializers.CharField(allow_blank=True)
    passed = serializers.BooleanField()


class CodingSubmissionResponseSerializer(serializers.Serializer):
    id = serializers.CharField(read_only=True)
    interview_id = serializers.CharField(source="interview_id.id", read_only=True)
    question_text = serializers.CharField()
    question_index = serializers.IntegerField()
    code_payload = serializers.CharField()
    language = serializers.CharField()
    test_case_results = TestCaseResultSerializer(many=True)
    total_passed = serializers.IntegerField()
    total_cases = serializers.IntegerField()
    execution_time_ms = serializers.FloatField()
    ai_code_review = serializers.DictField()
    score = serializers.FloatField(required=False)
    submitted_at = serializers.DateTimeField()
