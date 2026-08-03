"""
Evaluation app MongoDB collection schemas.
Collections: answers, coding_submissions
"""
from datetime import datetime
import mongoengine as me
from apps.authentication.models import User
from apps.interview.models import Interview


class Answer(me.Document):
    """
    Stores a single question-response evaluation record.
    Covers both text and voice interview types.
    """
    interview_id = me.ReferenceField(Interview, required=True)
    user_id = me.ReferenceField(User, required=True)
    question_text = me.StringField(required=True)
    question_index = me.IntField()             # Position in interview.questions

    # Response payload
    user_response = me.StringField()           # Raw text or voice transcript
    audio_file_path = me.StringField()         # Path for voice answers

    # Gemini qualitative feature extraction (AnswerEvaluationFeatures / VoiceEvaluationSchema)
    gemini_qualitative_scores = me.DictField()

    # ML pipeline output (XGBoost/RF final score)
    ml_final_score = me.FloatField()           # 0-100

    # Human-readable feedback text from Gemini
    feedback = me.StringField()

    # Metadata
    response_duration_seconds = me.FloatField()
    submitted_at = me.DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "answers",
        "indexes": ["interview_id", "user_id"],
    }


class CodingSubmission(me.Document):
    """
    Stores a coding interview submission with sandbox execution results
    and AI code review.
    """
    interview_id = me.ReferenceField(Interview, required=True)
    user_id = me.ReferenceField(User, required=True)
    question_text = me.StringField(required=True)
    question_index = me.IntField()

    # Submission
    code_payload = me.StringField(required=True)
    language = me.StringField(
        choices=["python", "java", "javascript"], required=True
    )

    # Sandbox execution results
    # Each item: {input, expected_output, actual_output, passed: bool}
    test_case_results = me.ListField(me.DictField())
    total_passed = me.IntField(default=0)
    total_cases = me.IntField(default=0)
    execution_time_ms = me.FloatField()

    # Gemini code review (CodeReviewSchema)
    ai_code_review = me.DictField()

    # Calculated composite 0-100 performance score
    score = me.FloatField()

    submitted_at = me.DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "coding_submissions",
        "indexes": ["interview_id", "user_id"],
    }
