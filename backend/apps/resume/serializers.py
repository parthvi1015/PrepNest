"""
Serializers for the Resume app.
Handles validation for upload requests and serialization of the response.
"""
from rest_framework import serializers


class ResumeUploadSerializer(serializers.Serializer):
    """Serializer for resume upload parameters."""
    file = serializers.FileField(required=True)
    job_description = serializers.CharField(required=True, min_length=20)

    def validate_file(self, value):
        # 1. Validate file extension
        ext = value.name.split('.')[-1].lower()
        if ext not in ['pdf', 'docx']:
            raise serializers.ValidationError("Only PDF and DOCX files are supported.")
        
        # 2. Validate file size (10 MB limit)
        max_size = 10 * 1024 * 1024  # 10 MB
        if value.size > max_size:
            raise serializers.ValidationError("File size must not exceed 10 MB.")
            
        return value


class ResumeResponseSerializer(serializers.Serializer):
    """Detailed response serializer for parsed resume metrics."""
    id = serializers.CharField(read_only=True)
    file_name = serializers.CharField()
    file_type = serializers.CharField()
    job_description = serializers.CharField()
    parsed_data = serializers.DictField()
    ats_score = serializers.FloatField()
    ats_category = serializers.CharField()
    missing_skills = serializers.ListField(child=serializers.CharField())
    grammar_score = serializers.IntegerField()
    uploaded_at = serializers.DateTimeField()
