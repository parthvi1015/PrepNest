"""
API views for Sandbox code execution and submission results.
"""
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from apps.interview.models import Interview
from apps.evaluation.models import CodingSubmission, Answer
from apps.sandbox.serializers import (
    CodeSubmitSerializer,
    CodingSubmissionResponseSerializer
)
from apps.sandbox.runner import execute_code
from apps.sandbox.gemini_service import review_code


class CodeSubmitView(APIView):
    """
    POST /api/sandbox/submit/
    Runs candidate code submission against problem test cases in sandbox,
    calls Gemini AI code review, saves CodingSubmission document, and syncs Answer record.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = CodeSubmitSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        interview_id = serializer.validated_data['interview_id']
        question_index = serializer.validated_data['question_index']
        code_payload = serializer.validated_data['code_payload']
        language = serializer.validated_data['language']
        user = request.user

        # 1. Fetch interview session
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

        # 2. Extract question text and test cases
        questions = interview.questions or []
        if question_index >= len(questions):
            return Response(
                {"error": f"Question index {question_index} out of bounds (0-{len(questions) - 1})."},
                status=status.HTTP_400_BAD_REQUEST
            )

        question = questions[question_index]
        question_text = question.get('question_text', '')
        test_cases = question.get('test_cases', [])

        # Default fallback test cases if none provided in question object
        if not test_cases:
            test_cases = [
                {"input": "5", "expected_output": "10"},
                {"input": "0", "expected_output": "0"}
            ]

        # 3. Execute code in sandbox
        exec_result = execute_code(
            code_payload=code_payload,
            language=language,
            test_cases=test_cases
        )

        # 4. Perform Gemini AI Code Review
        ai_review = review_code(
            code_payload=code_payload,
            language=language,
            question_text=question_text
        )

        # 5. Calculate composite performance score out of 100
        total_passed = exec_result.get('total_passed', 0)
        total_cases = exec_result.get('total_cases', len(test_cases)) or 1
        pass_ratio = total_passed / total_cases
        code_quality = float(ai_review.get('code_quality_score', 7.5)) if ai_review else 7.5
        composite_score = round((pass_ratio * 70.0) + (code_quality * 3.0), 1)
        composite_score = min(100.0, max(0.0, composite_score))

        # 6. Check if submission already exists for this question to update, else create new
        existing = CodingSubmission.objects(
            interview_id=interview,
            user_id=user,
            question_index=question_index
        ).first()

        try:
            if existing:
                existing.code_payload = code_payload
                existing.language = language
                existing.test_case_results = exec_result.get('test_case_results', [])
                existing.total_passed = total_passed
                existing.total_cases = total_cases
                existing.execution_time_ms = exec_result.get('execution_time_ms', 0.0)
                existing.ai_code_review = ai_review
                existing.score = composite_score
                existing.save()
                submission = existing
            else:
                submission = CodingSubmission(
                    interview_id=interview,
                    user_id=user,
                    question_text=question_text,
                    question_index=question_index,
                    code_payload=code_payload,
                    language=language,
                    test_case_results=exec_result.get('test_case_results', []),
                    total_passed=total_passed,
                    total_cases=total_cases,
                    execution_time_ms=exec_result.get('execution_time_ms', 0.0),
                    ai_code_review=ai_review,
                    score=composite_score
                )
                submission.save()

            # 7. Sync with Answer document for unified results & analytics
            qualitative = {
                "test_cases_passed": f"{total_passed}/{total_cases}",
                "code_quality_score": ai_review.get('code_quality_score', 7.5) if ai_review else 7.5,
                "time_complexity": ai_review.get('time_complexity', 'O(N)') if ai_review else 'O(N)',
                "space_complexity": ai_review.get('space_complexity', 'O(1)') if ai_review else 'O(1)',
            }
            feedback_text = (
                f"Test cases passed: {total_passed}/{total_cases}. " +
                (ai_review.get('qualitative_feedback', '') or ai_review.get('correctness_assessment', ''))
            ) if ai_review else f"Test cases passed: {total_passed}/{total_cases}."

            ans_existing = Answer.objects(
                interview_id=interview,
                user_id=user,
                question_index=question_index
            ).first()

            if ans_existing:
                ans_existing.user_response = code_payload
                ans_existing.gemini_qualitative_scores = qualitative
                ans_existing.ml_final_score = composite_score
                ans_existing.feedback = feedback_text
                ans_existing.response_duration_seconds = round(exec_result.get('execution_time_ms', 0.0) / 1000.0, 2)
                ans_existing.save()
            else:
                ans = Answer(
                    interview_id=interview,
                    user_id=user,
                    question_text=question_text,
                    question_index=question_index,
                    user_response=code_payload,
                    gemini_qualitative_scores=qualitative,
                    ml_final_score=composite_score,
                    feedback=feedback_text,
                    response_duration_seconds=round(exec_result.get('execution_time_ms', 0.0) / 1000.0, 2)
                )
                ans.save()

        except Exception as e:
            return Response(
                {"error": f"Failed to save coding submission: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        resp_serializer = CodingSubmissionResponseSerializer(submission)
        return Response(resp_serializer.data, status=status.HTTP_201_CREATED)


class CodeResultsView(APIView):
    """
    GET /api/sandbox/interview/<interview_id>/results/
    Returns all coding submissions for a specific interview session.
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

            submissions = CodingSubmission.objects(
                interview_id=interview,
                user_id=request.user
            ).order_by('question_index')

            serializer = CodingSubmissionResponseSerializer(submissions, many=True)

            total_passed_sum = sum(s.total_passed for s in submissions)
            total_cases_sum = sum(s.total_cases for s in submissions)
            pass_rate = round((total_passed_sum / total_cases_sum * 100), 1) if total_cases_sum > 0 else 0.0

            return Response({
                "interview_id": str(interview.id),
                "total_questions": len(interview.questions) if interview.questions else 0,
                "total_submitted": len(submissions),
                "total_passed": total_passed_sum,
                "total_cases": total_cases_sum,
                "pass_rate_percentage": pass_rate,
                "submissions": serializer.data
            })

        except Exception as e:
            return Response(
                {"error": f"Failed to fetch coding results: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
