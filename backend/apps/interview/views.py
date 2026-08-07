"""
API views for the Interview app.
Handles interview creation, listing, detail viewing, and question regeneration.
"""
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from apps.interview.models import Interview
from apps.interview.serializers import (
    InterviewCreateSerializer,
    InterviewResponseSerializer,
    InterviewListSerializer
)
from core.ai_client import GeminiRateLimitError
from apps.interview.helpers import get_past_performance, generate_questions


class InterviewCreateView(APIView):
    """
    POST /api/interview/create/
    Create a new mock interview session with generated questions.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = InterviewCreateSerializer(data=request.data)
        if not serializer.is_valid():
            errors = serializer.errors
            if "error" in errors:
                err_val = errors["error"]
                msg = err_val[0] if isinstance(err_val, list) else str(err_val)
            else:
                first_key = list(errors.keys())[0]
                first_val = errors[first_key]
                msg = first_val[0] if isinstance(first_val, list) else str(first_val)
            return Response({"error": msg}, status=status.HTTP_400_BAD_REQUEST)

        company = serializer.validated_data.get('company_target', '').strip() or 'General Tech'
        role = serializer.validated_data['role_target']
        difficulty = serializer.validated_data['difficulty']
        interview_type = serializer.validated_data['interview_type']
        question_count = serializer.validated_data['question_count']
        user = request.user

        # 1. Fetch past performance for adaptive prompts
        past_perf = get_past_performance(user)

        # 2. Call Gemini question generator
        try:
            generated_payload = generate_questions(
                company=company,
                role=role,
                difficulty=difficulty,
                interview_type=interview_type,
                question_count=question_count,
                past_performance=past_perf
            )
        except GeminiRateLimitError as e:
            return Response(
                {"error": str(e)},
                status=status.HTTP_429_TOO_MANY_REQUESTS
            )
        except Exception as e:
            return Response(
                {"error": f"Failed to generate questions: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        # 3. Create and save Interview document
        try:
            questions = generated_payload.get("questions", [])
            # Validate generated questions count
            if not questions:
                return Response(
                    {"error": "Gemini generated an empty set of questions."},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR
                )

            interview = Interview(
                user_id=user,
                interview_type=interview_type,
                company_target=company,
                role_target=role,
                difficulty=difficulty,
                status="in_progress",
                questions=questions,
                reasoning=generated_payload.get("reasoning", "")
            )
            interview.save()
        except Exception as e:
            return Response(
                {"error": f"Failed to save interview session: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        response_serializer = InterviewResponseSerializer(interview)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)


class InterviewListView(APIView):
    """
    GET /api/interview/list/
    Get all previous interview sessions for the authenticated user.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            interviews = Interview.objects(user_id=request.user).order_by('-started_at')
            serializer = InterviewListSerializer(interviews, many=True)
            return Response(serializer.data)
        except Exception as e:
            return Response(
                {"error": f"Failed to fetch interviews: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class InterviewDetailView(APIView):
    """
    GET /api/interview/<interview_id>/
    Get detailed information about a specific interview session.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, interview_id):
        try:
            interview = Interview.objects(id=interview_id, user_id=request.user).first()
            if not interview:
                return Response(
                    {"detail": "Interview session not found."},
                    status=status.HTTP_404_NOT_FOUND
                )
            serializer = InterviewResponseSerializer(interview)
            return Response(serializer.data)
        except Exception as e:
            return Response(
                {"error": f"Failed to fetch interview details: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class InterviewRegenerateView(APIView):
    """
    POST /api/interview/<interview_id>/regenerate/
    Re-generate questions for an in-progress interview session.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, interview_id):
        try:
            interview = Interview.objects(id=interview_id, user_id=request.user).first()
            if not interview:
                return Response(
                    {"detail": "Interview session not found."},
                    status=status.HTTP_404_NOT_FOUND
                )

            if interview.status != "in_progress":
                return Response(
                    {"error": "Only in-progress interviews can have their questions regenerated."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if interview.interview_type == "coding" and "python" not in interview.role_target.lower():
                return Response(
                    {"error": "Non-Python roles are not supported for coding interviews."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # 1. Fetch past performance for adaptive prompting
            past_perf = get_past_performance(request.user)
            question_count = len(interview.questions) if interview.questions else 5

            # 2. Call Gemini question generator
            try:
                generated_payload = generate_questions(
                    company=interview.company_target,
                    role=interview.role_target,
                    difficulty=interview.difficulty,
                    interview_type=interview.interview_type,
                    question_count=question_count,
                    past_performance=past_perf
                )
            except GeminiRateLimitError as e:
                return Response(
                    {"error": str(e)},
                    status=status.HTTP_429_TOO_MANY_REQUESTS
                )
            except Exception as e:
                return Response(
                    {"error": f"Failed to regenerate questions: {str(e)}"},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR
                )

            # 3. Update questions & reasoning and save
            questions = generated_payload.get("questions", [])
            if not questions:
                return Response(
                    {"error": "Gemini generated an empty set of questions."},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR
                )

            interview.questions = questions
            interview.reasoning = generated_payload.get("reasoning", "")
            interview.save()

            serializer = InterviewResponseSerializer(interview)
            return Response(serializer.data, status=status.HTTP_200_OK)

        except Exception as e:
            return Response(
                {"error": f"Failed to regenerate interview: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class InterviewCompleteView(APIView):
    """
    POST /api/interview/<interview_id>/complete/
    Mark an active interview session as completed.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, interview_id):
        from datetime import datetime
        try:
            interview = Interview.objects(id=interview_id, user_id=request.user).first()
            if not interview:
                return Response(
                    {"detail": "Interview session not found."},
                    status=status.HTTP_404_NOT_FOUND
                )

            if interview.status != "in_progress":
                return Response(
                    {"error": f"Interview is already in status: {interview.status}."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            interview.status = "completed"
            interview.completed_at = datetime.utcnow()
            interview.save()

            serializer = InterviewResponseSerializer(interview)
            return Response(serializer.data, status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {"error": f"Failed to complete interview: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
