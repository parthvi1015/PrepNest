"""
Gemini service for code submission AI review.
Uses CodeReviewSchema contract defined in core.schemas.
"""
import json
import logging
from google.genai import types
from core.ai_client import call_gemini
from core.schemas import CodeReviewSchema

logger = logging.getLogger(__name__)


def review_code(code_payload: str, language: str, question_text: str) -> dict:
    """
    Evaluates candidate code using Gemini API and returns structured feedback.
    """
    prompt = f"""
Evaluate the following code submission for an interview problem.

Problem Statement:
{question_text}

Language:
{language}

Submitted Code:
```{language}
{code_payload}
```

Instructions:
1. Provide an objective correctness assessment.
2. Determine Big-O time and space complexity.
3. Assign a code quality rating from 0.0 to 10.0 based on readability, structure, and edge case handling.
4. List specific actionable improvement suggestions.
5. Provide constructive qualitative feedback.
"""

    response = call_gemini(
        model='gemini-flash-latest',
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=CodeReviewSchema,
            system_instruction="You are an expert technical interviewer and senior software architect reviewing code submissions."
        ),
    )

    review_dict = json.loads(response.text)
    return review_dict
