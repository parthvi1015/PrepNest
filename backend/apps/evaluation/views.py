"""
API views for the Evaluation app.
Handles answer submission with Gemini + ML scoring, and results retrieval.
"""
import os
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import MultiPartParser, FormParser

from apps.evaluation.models import Answer, CodingSubmission
from apps.interview.models import Interview
from apps.evaluation.serializers import (
    AnswerSubmitSerializer,
    BatchAnswerSubmitSerializer,
    VoiceAnswerSubmitSerializer,
    AnswerResponseSerializer,
    AnswerListSerializer
)
from apps.evaluation.gemini_service import evaluate_answer_with_gemini
from apps.evaluation.audio_handler import validate_audio_file, evaluate_voice_with_gemini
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


class BatchSubmitView(APIView):
    """
    POST /api/evaluation/batch-submit/
    Submit multiple text answers for evaluation in a single request.
    Loops through answers, calls Gemini + ML pipeline for each, and saves Answer docs.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = BatchAnswerSubmitSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        interview_id = serializer.validated_data['interview_id']
        answers_data = serializer.validated_data['answers']
        user = request.user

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

        questions = interview.questions or []
        scored_answers = []

        for item in answers_data:
            q_idx = item['question_index']
            u_resp = item['user_response']
            duration = item.get('response_duration_seconds', 0.0)

            if q_idx >= len(questions):
                continue

            question = questions[q_idx]
            q_text = question.get('question_text', '')
            expected_topics = question.get('expected_topics', [])

            existing = Answer.objects(
                interview_id=interview,
                user_id=user,
                question_index=q_idx
            ).first()

            try:
                gemini_features = evaluate_answer_with_gemini(
                    question_text=q_text,
                    expected_topics=expected_topics,
                    user_response=u_resp
                )
                ml_score = compute_final_score(gemini_features, duration)
                feedback = gemini_features.pop('qualitative_feedback', '')

                if existing:
                    existing.user_response = u_resp
                    existing.gemini_qualitative_scores = gemini_features
                    existing.ml_final_score = ml_score
                    existing.feedback = feedback
                    existing.response_duration_seconds = duration
                    existing.save()
                    scored_answers.append(existing)
                else:
                    ans = Answer(
                        interview_id=interview,
                        user_id=user,
                        question_text=q_text,
                        question_index=q_idx,
                        user_response=u_resp,
                        gemini_qualitative_scores=gemini_features,
                        ml_final_score=ml_score,
                        feedback=feedback,
                        response_duration_seconds=duration,
                    )
                    ans.save()
                    scored_answers.append(ans)
            except Exception as e:
                # Log or handle individual item error gracefully
                continue

        response_serializer = AnswerResponseSerializer(scored_answers, many=True)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)


class VoiceAnswerSubmitView(APIView):
    """
    POST /api/evaluation/voice-submit/
    Upload an audio recording of a candidate's spoken response.
    Saves audio file, calls Gemini multimodal processing for transcription + qualitative feedback,
    calculates composite voice score, and saves the Answer document.
    """
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        serializer = VoiceAnswerSubmitSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        interview_id = serializer.validated_data['interview_id']
        question_index = serializer.validated_data['question_index']
        audio_file = serializer.validated_data['audio_file']
        response_duration = serializer.validated_data.get('response_duration_seconds', 0.0)
        user = request.user

        # 1. Validate audio file
        try:
            validate_audio_file(audio_file)
        except ValueError as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

        # 2. Verify interview exists and belongs to user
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

        # 3. Extract question context
        questions = interview.questions or []
        if question_index >= len(questions):
            return Response(
                {"error": f"Question index {question_index} out of range (0-{len(questions) - 1})."},
                status=status.HTTP_400_BAD_REQUEST
            )

        question = questions[question_index]
        question_text = question.get('question_text', '')
        expected_topics = question.get('expected_topics', [])

        # 4. Save audio file to storage
        ext = audio_file.name.split('.')[-1] if '.' in audio_file.name else 'webm'
        rel_path = f"voice_answers/{user.id}/{interview.id}/q{question_index}.{ext}"
        saved_file_path = default_storage.save(rel_path, ContentFile(audio_file.read()))

        # 5. Gemini multimodal processing (Audio -> Structured Voice Evaluation)
        try:
            # Re-read audio bytes for Gemini
            audio_file.seek(0)
            audio_bytes = audio_file.read()
            mime_type = getattr(audio_file, 'content_type', 'audio/webm')

            gemini_result = evaluate_voice_with_gemini(
                audio_bytes=audio_bytes,
                mime_type=mime_type,
                question_text=question_text,
                expected_topics=expected_topics
            )
        except Exception as e:
            return Response(
                {"error": f"AI voice evaluation failed: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        # 6. Process scores & transcript
        transcript = gemini_result.pop('transcript', '')
        feedback = gemini_result.pop('qualitative_feedback', '')

        # Calculate composite voice score out of 100
        clarity = float(gemini_result.get('clarity_score', 7.0))
        confidence = float(gemini_result.get('confidence_score', 7.0))
        relevance = float(gemini_result.get('content_relevance', 7.0))

        composite_score = round(((clarity * 0.35) + (confidence * 0.25) + (relevance * 0.40)) * 10, 1)
        composite_score = min(100.0, max(0.0, composite_score))

        # 7. Save or update Answer document
        existing = Answer.objects(
            interview_id=interview,
            user_id=user,
            question_index=question_index
        ).first()

        try:
            if existing:
                existing.user_response = transcript
                existing.audio_file_path = saved_file_path
                existing.gemini_qualitative_scores = gemini_result
                existing.ml_final_score = composite_score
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
                    user_response=transcript,
                    audio_file_path=saved_file_path,
                    gemini_qualitative_scores=gemini_result,
                    ml_final_score=composite_score,
                    feedback=feedback,
                    response_duration_seconds=response_duration,
                )
                answer.save()
        except Exception as e:
            return Response(
                {"error": f"Failed to save voice evaluation result: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        response_serializer = AnswerResponseSerializer(answer)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)


class InterviewResultsView(APIView):
    """
    GET /api/evaluation/interview/<interview_id>/results/
    Get all scored answers for a specific interview, plus aggregate stats.
    Includes fallback conversion from CodingSubmission records if Answer objects are missing.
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

            answers = list(Answer.objects(
                interview_id=interview,
                user_id=request.user
            ).order_by('question_index'))

            # Fallback for coding interviews if Answer documents are missing
            if not answers:
                coding_subs = CodingSubmission.objects(
                    interview_id=interview,
                    user_id=request.user
                ).order_by('question_index')

                if coding_subs:
                    for cs in coding_subs:
                        total_passed = cs.total_passed or 0
                        total_cases = cs.total_cases or 1
                        pass_ratio = total_passed / total_cases
                        ai_review = cs.ai_code_review or {}
                        code_quality = float(ai_review.get('code_quality_score', 7.5))
                        calc_score = cs.score if cs.score is not None else round((pass_ratio * 70.0) + (code_quality * 3.0), 1)

                        qualitative = {
                            "test_cases_passed": f"{total_passed}/{total_cases}",
                            "code_quality_score": code_quality,
                            "time_complexity": ai_review.get('time_complexity', 'O(N)'),
                            "space_complexity": ai_review.get('space_complexity', 'O(1)'),
                        }
                        feedback_text = (
                            f"Test cases passed: {total_passed}/{total_cases}. " +
                            (ai_review.get('qualitative_feedback', '') or ai_review.get('correctness_assessment', ''))
                        )

                        ans = Answer(
                            interview_id=interview,
                            user_id=request.user,
                            question_text=cs.question_text,
                            question_index=cs.question_index,
                            user_response=cs.code_payload,
                            gemini_qualitative_scores=qualitative,
                            ml_final_score=calc_score,
                            feedback=feedback_text,
                            response_duration_seconds=round((cs.execution_time_ms or 0) / 1000.0, 2)
                        )
                        ans.save()

                    answers = list(Answer.objects(
                        interview_id=interview,
                        user_id=request.user
                    ).order_by('question_index'))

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
