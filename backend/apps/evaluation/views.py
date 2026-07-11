"""
API views for the Evaluation app.
Handles answer submission with Gemini + ML scoring, and results retrieval.
"""
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from apps.evaluation.models import Answer
from apps.interview.models import Interview
from apps.evaluation.serializers import (
    AnswerSubmitSerializer,
    AnswerResponseSerializer,
    AnswerListSerializer
)
from apps.evaluation.gemini_service import evaluate_answer_with_gemini
from apps.evaluation.ml_pipeline import compute_final_score


class AnswerSubmitView(APIView):
    """
    POST /api/evaluation/submit/
    Submit a text answer for evaluation. Runs Gemini feature extraction
    followed by XGBoost ML scoring, saves the Answer document.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = AnswerSubmitSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        interview_id = serializer.validated_data['interview_id']
        question_index = serializer.validated_data['question_index']
        user_response = serializer.validated_data['user_response']
        response_duration = serializer.validated_data.get('response_duration_seconds', 0.0)
        user = request.user

        # 1. Verify interview exists and belongs to user
        try:
            interview = Interview.objects(id=interview_id, user_id=user).first()
            if not interview:
                return Response(
                    {"detail": "Interview session not found."},
                    status=status.HTTP_404_NOT_FOUND
                )
        except Exception as e:
            return Response(
                {"error": f"Invalid interview ID: {str(e)}"},
                status=status.HTTP_400_BAD_REQUEST
            )

        # 2. Extract question context from the interview
        questions = interview.questions or []
        if question_index >= len(questions):
            return Response(
                {"error": f"Question index {question_index} out of range (0-{len(questions) - 1})."},
                status=status.HTTP_400_BAD_REQUEST
            )

        question = questions[question_index]
        question_text = question.get('question_text', '')
        expected_topics = question.get('expected_topics', [])

        # 3. Check if this question has already been answered
        existing = Answer.objects(
            interview_id=interview,
            user_id=user,
            question_index=question_index
        ).first()
        if existing:
            # Update existing answer instead of creating duplicate
            pass  # Will update below after scoring

        # 4. Gemini qualitative feature extraction
        try:
            gemini_features = evaluate_answer_with_gemini(
                question_text=question_text,
                expected_topics=expected_topics,
                user_response=user_response
            )
        except Exception as e:
            return Response(
                {"error": f"AI evaluation failed: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        # 5. ML pipeline scoring
        try:
            ml_score = compute_final_score(gemini_features, response_duration)
        except Exception as e:
            return Response(
                {"error": f"Scoring model failed: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        # 6. Save or update Answer document
        feedback = gemini_features.pop('qualitative_feedback', '')

        try:
            if existing:
                existing.user_response = user_response
                existing.gemini_qualitative_scores = gemini_features
                existing.ml_final_score = ml_score
                existing.feedback = feedback
                existing.response_duration_seconds = response_duration
                existing.save()
                answer = existing
            else:
                answer = Answer(
                    interview_id=interview,
                    user_id=user,
                    question_text=question_text,
                    question_index=question_index,
                    user_response=user_response,
                    gemini_qualitative_scores=gemini_features,
                    ml_final_score=ml_score,
                    feedback=feedback,
                    response_duration_seconds=response_duration,
                )
                answer.save()
        except Exception as e:
            return Response(
                {"error": f"Failed to save evaluation result: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        response_serializer = AnswerResponseSerializer(answer)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)


class InterviewResultsView(APIView):
    """
    GET /api/evaluation/interview/<interview_id>/results/
    Get all scored answers for a specific interview, plus aggregate stats.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, interview_id):
        try:
            # Verify interview ownership
            interview = Interview.objects(id=interview_id, user_id=request.user).first()
            if not interview:
                return Response(
                    {"detail": "Interview session not found."},
                    status=status.HTTP_404_NOT_FOUND
                )

            answers = Answer.objects(
                interview_id=interview,
                user_id=request.user
            ).order_by('question_index')

            serializer = AnswerResponseSerializer(answers, many=True)

            # Compute aggregate stats
            scores = [a.ml_final_score for a in answers if a.ml_final_score is not None]
            avg_score = round(sum(scores) / len(scores), 1) if scores else 0
            total_questions = len(interview.questions) if interview.questions else 0

            return Response({
                "interview_id": str(interview.id),
                "company_target": interview.company_target,
                "role_target": interview.role_target,
                "difficulty": interview.difficulty,
                "total_questions": total_questions,
                "total_answered": len(answers),
                "average_score": avg_score,
                "answers": serializer.data,
            })
        except Exception as e:
            return Response(
                {"error": f"Failed to fetch results: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class AnswerDetailView(APIView):
    """
    GET /api/evaluation/answer/<answer_id>/
    Get detailed information about a single scored answer.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, answer_id):
        try:
            answer = Answer.objects(id=answer_id, user_id=request.user).first()
            if not answer:
                return Response(
                    {"detail": "Answer not found."},
                    status=status.HTTP_404_NOT_FOUND
                )
            serializer = AnswerResponseSerializer(answer)
            return Response(serializer.data)
        except Exception as e:
            return Response(
                {"error": f"Failed to fetch answer detail: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
