"""
API views for the Resume app.
Enforces single-resume replacement and targets analysis against a job description.
"""
import os
from django.conf import settings
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from apps.resume.models import Resume
from apps.resume.serializers import ResumeUploadSerializer, ResumeResponseSerializer
from apps.resume.file_parser import extract_text
from apps.resume.gemini_service import parse_resume_with_gemini
from apps.resume.classifier import compute_ats_score, predict_ats_category


class ResumeUploadView(APIView):
    """
    POST /api/resume/upload/
    Uploads a resume file and job description text, runs parser + model,
    replaces any existing resume for the user, and returns the analysis.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ResumeUploadSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        uploaded_file = serializer.validated_data['file']
        job_description = serializer.validated_data['job_description']
        user = request.user

        # 1. Clean up existing resume and file if present
        try:
            existing_resume = Resume.objects(user_id=user).first()
            if existing_resume:
                # Delete physical file from disk if it exists
                if existing_resume.file_path and os.path.exists(existing_resume.file_path):
                    try:
                        os.remove(existing_resume.file_path)
                    except Exception:
                        pass
                existing_resume.delete()
        except Exception as e:
            # Continue if cleanup fails (e.g. database query error)
            pass

        # 2. Save uploaded file to media directory
        ext = uploaded_file.name.split('.')[-1].lower()
        file_name = f"resume_{user.id}.{ext}"
        
        # Determine path
        user_media_dir = os.path.join(settings.MEDIA_ROOT, 'resumes', str(user.id))
        os.makedirs(user_media_dir, exist_ok=True)
        file_path = os.path.join(user_media_dir, file_name)

        # Write to disk
        try:
            with open(file_path, 'wb+') as destination:
                for chunk in uploaded_file.chunks():
                    destination.write(chunk)
        except Exception as e:
            return Response(
                {"error": f"Failed to save file: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        # 3. Extract text
        try:
            with open(file_path, 'rb') as f:
                raw_text = extract_text(f, ext)
        except Exception as e:
            # Clean up the file if parsing fails
            if os.path.exists(file_path):
                os.remove(file_path)
            return Response(
                {"error": f"Failed to extract text from file: {str(e)}"},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not raw_text.strip():
            if os.path.exists(file_path):
                os.remove(file_path)
            return Response(
                {"error": "The uploaded file is empty or could not be read as text."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # 4. Process with Gemini
        try:
            parsed_data = parse_resume_with_gemini(raw_text, job_description)
        except Exception as e:
            # Clean up file on processing failure
            if os.path.exists(file_path):
                os.remove(file_path)
            return Response(
                {"error": f"AI Parsing failed: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        # 5. ML Scoring & Categorization
        try:
            ats_score = compute_ats_score(parsed_data)
            ats_category = predict_ats_category(parsed_data, ats_score)
        except Exception as e:
            # Clean up file on model error
            if os.path.exists(file_path):
                os.remove(file_path)
            return Response(
                {"error": f"Scoring model failed: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        # 6. Save Resume Document
        try:
            resume_doc = Resume(
                user_id=user,
                file_path=file_path,
                file_name=uploaded_file.name,
                file_type=ext,
                raw_text=raw_text,
                job_description=job_description,
                parsed_data=parsed_data,
                ats_score=ats_score,
                ats_category=ats_category,
                missing_skills=parsed_data.get("missing_skills_for_target", []),
                grammar_score=parsed_data.get("grammar_score_out_of_10", 7)
            )
            resume_doc.save()
        except Exception as e:
            if os.path.exists(file_path):
                os.remove(file_path)
            return Response(
                {"error": f"Failed to save resume analysis to database: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        # 7. Return Response
        response_serializer = ResumeResponseSerializer(resume_doc)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)


class ResumeLatestView(APIView):
    """
    GET /api/resume/latest/
    Returns the user's latest (only) resume analysis.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            resume = Resume.objects(user_id=request.user).first()
            if not resume:
                return Response(
                    {"detail": "No resume has been uploaded yet."},
                    status=status.HTTP_404_NOT_FOUND
                )
            if resume.parsed_data:
                new_score = compute_ats_score(resume.parsed_data)
                new_cat = predict_ats_category(resume.parsed_data, new_score)
                if resume.ats_score != new_score or resume.ats_category != new_cat:
                    resume.ats_score = new_score
                    resume.ats_category = new_cat
                    resume.save()
            serializer = ResumeResponseSerializer(resume)
            return Response(serializer.data)
        except Exception as e:
            return Response(
                {"error": f"Failed to fetch resume: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
