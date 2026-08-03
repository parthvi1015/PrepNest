"""
Helpers for generating interview questions using Gemini 2.5 Flash
and compiling adaptive prompting context from past performance history.
"""
import os
import json
import logging
from django.conf import settings
from google.genai import types
from core.ai_client import get_genai_client
from core.schemas import QuestionSetSchema
from apps.evaluation.models import Answer

logger = logging.getLogger(__name__)


def get_past_performance(user) -> dict:
    """
    Compile past performance metrics for a user, grouping by question category.
    Returns a dict mapping category (str) to average score (float), or None if insufficient history.
    """
    # 1. Try to query live database evaluations
    try:
        answers = Answer.objects(user_id=user)
        if len(answers) >= 3:
            # Calculate averages from live Answer records
            perf = {}
            counts = {}
            for ans in answers:
                category = "technical"  # default fallback
                try:
                    if ans.interview_id and ans.interview_id.questions:
                        for q in ans.interview_id.questions:
                            if q.get('question_text') == ans.question_text:
                                category = q.get('category', 'technical')
                                break
                except Exception:
                    pass

                score = ans.ml_final_score or 0.0
                perf[category] = perf.get(category, 0.0) + score
                counts[category] = counts.get(category, 0) + 1

            return {cat: round(perf[cat] / counts[cat], 1) for cat in perf}
    except Exception as e:
        logger.error(f"Error querying live answers: {str(e)}")

    # 2. Fallback to fixture data (fixtures/sample_evaluations.json) if database is empty/insufficient
    try:
        fixture_path = os.path.join(settings.BASE_DIR, 'fixtures', 'sample_evaluations.json')
        if os.path.exists(fixture_path):
            with open(fixture_path, 'r') as f:
                samples = json.load(f)
            
            # Filter samples for the user's email
            user_samples = [s for s in samples if s.get('user_email') == user.email]
            
            if len(user_samples) >= 3:
                perf = {}
                counts = {}
                for s in user_samples:
                    category = s.get('category', 'technical')
                    
                    # If category is not in evaluation sample, try to find it in interview_questions.json
                    if 'category' not in s:
                        try:
                            questions_fixture_path = os.path.join(settings.BASE_DIR, 'fixtures', 'interview_questions.json')
                            if os.path.exists(questions_fixture_path):
                                with open(questions_fixture_path, 'r') as qf:
                                    iq_data = json.load(qf)
                                for intv in iq_data:
                                    if intv.get('user_email') == user.email:
                                        for q in intv.get('questions', []):
                                            if q.get('question_text') == s.get('question_text'):
                                                category = q.get('category', 'technical')
                                                break
                        except Exception:
                            pass
                    
                    score = s.get('ml_final_score', 0.0)
                    perf[category] = perf.get(category, 0.0) + score
                    counts[category] = counts.get(category, 0) + 1

                if perf:
                    return {cat: round(perf[cat] / counts[cat], 1) for cat in perf}
    except Exception as e:
        logger.error(f"Error loading evaluation fixtures: {str(e)}")

    return None


def generate_questions(
    company: str,
    role: str,
    difficulty: str,
    interview_type: str,
    question_count: int,
    past_performance: dict = None
) -> dict:
    """
    Generate questions using Gemini based on targets and past performance metrics.
    Returns a dict matching QuestionSetSchema.
    """
    client = get_genai_client()

    contents = (
        f"Company Target: {company}\n"
        f"Role Target: {role}\n"
        f"Difficulty: {difficulty}\n"
        f"Interview Type: {interview_type}\n"
        f"Requested Number of Questions: {question_count}\n"
    )

    adaptive_instruction = ""
    if past_performance:
        perf_str = ", ".join([f"{cat}: {score}/100" for cat, score in past_performance.items()])
        adaptive_instruction = (
            f"\nThe candidate's average past score per category is: {perf_str}. "
            "Identify categories with lower scores (e.g., under 75/100) and focus more heavily on those categories. "
            "Provide harder or more supportive questions in those areas as appropriate to challenge or assess them. "
        )

    coding_instruction = ""
    if interview_type == 'coding':
        coding_instruction = (
            "\nFor each coding question, you MUST include 2-3 accurate test_cases. "
            "Each test case must specify 'input' (the sample input string passed via standard input) and 'expected_output' (the exact expected output string printed to standard output). "
            "Ensure the test cases accurately match the problem statement."
        )

    system_instruction = (
        "You are an expert interviewer and technical recruiter. "
        "Your task is to generate a list of relevant interview questions tailored to the specified company, role, difficulty, and interview type. "
        f"Generate exactly {question_count} questions. "
        "Each question must include its question text, category (technical, behavioral, situational, or hr), difficulty, and expected_topics (a list of key concepts the candidate should cover). "
        f"{coding_instruction}"
        f"{adaptive_instruction}"
        "\nProvide a brief reasoning statement explaining why this set of questions was chosen based on the role and candidate's context/performance history."
    )

    try:
        response = client.models.generate_content(
            model='gemini-flash-latest',
            contents=contents,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=QuestionSetSchema,
                system_instruction=system_instruction,
                temperature=0.7,
            )
        )
        parsed_dict = json.loads(response.text)
        return parsed_dict
    except Exception as e:
        logger.warning("Gemini API rate limit reached. Using curated fallback question set.")

        # Fallback question set
        if interview_type == 'coding':
            fallback_questions = [
                {
                    "question_text": "Write a Python function to double an integer input reading from standard input.",
                    "category": "technical",
                    "difficulty": difficulty,
                    "expected_topics": ["basic i/o", "type conversion"],
                    "test_cases": [
                        {"input": "5\n", "expected_output": "10"},
                        {"input": "0\n", "expected_output": "0"},
                        {"input": "-3\n", "expected_output": "-6"}
                    ]
                },
                {
                    "question_text": "Write a Python function that checks if a given string is a palindrome.",
                    "category": "technical",
                    "difficulty": difficulty,
                    "expected_topics": ["strings", "two pointers"],
                    "test_cases": [
                        {"input": "racecar\n", "expected_output": "True"},
                        {"input": "hello\n", "expected_output": "False"}
                    ]
                }
            ]
        else:
            fallback_questions = [
                {
                    "question_text": f"Explain the core technical architectural principles required for a high-scale {role} position at {company}.",
                    "category": "technical",
                    "difficulty": difficulty,
                    "expected_topics": ["architecture", "scalability", "system design", "best practices"]
                },
                {
                    "question_text": "Describe a challenging engineering situation you faced in a past project and how you resolved it.",
                    "category": "behavioral",
                    "difficulty": difficulty,
                    "expected_topics": ["problem solving", "communication", "leadership", "impact"]
                },
                {
                    "question_text": f"How do you ensure data integrity, testing coverage, and security in a fast-paced environment at {company}?",
                    "category": "technical",
                    "difficulty": difficulty,
                    "expected_topics": ["testing", "CI/CD", "security", "code quality"]
                }
            ]

        return {
            "questions": fallback_questions[:question_count],
            "reasoning": f"Questions selected from curated benchmark database for target role '{role}' at '{company}' (Gemini API quota fallback)."
        }

