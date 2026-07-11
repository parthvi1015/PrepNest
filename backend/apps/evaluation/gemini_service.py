"""
Gemini Service for evaluating text answers.
Extracts structured qualitative features using AnswerEvaluationFeatures schema.
"""
import json
from google.genai import types
from core.ai_client import get_genai_client
from core.schemas import AnswerEvaluationFeatures


def evaluate_answer_with_gemini(
    question_text: str,
    expected_topics: list,
    user_response: str
) -> dict:
    """
    Evaluate a candidate's text answer using Gemini.
    Returns a dict matching AnswerEvaluationFeatures.
    """
    client = get_genai_client()

    topics_str = ", ".join(expected_topics) if expected_topics else "general knowledge"

    contents = (
        f"INTERVIEW QUESTION:\n{question_text}\n\n"
        f"EXPECTED TOPICS TO COVER:\n{topics_str}\n\n"
        f"CANDIDATE'S ANSWER:\n{user_response}"
    )

    system_instruction = (
        "You are a senior technical interviewer performing a rigorous evaluation of a candidate's answer. "
        "Analyze the candidate's response against the interview question and the expected topics. "
        "Rate each criterion on the specified scale with honest, calibrated scores. "
        "For semantic_accuracy_metric: rate how factually correct and semantically accurate the answer is (0-10). "
        "For keyword_density_percentage: estimate what percentage of the expected keywords/topics are covered (0-100). "
        "For grammatical_errors: count the number of grammar, spelling, or language errors (0+). "
        "For completeness_index: rate how complete and thorough the answer is (0-10). "
        "For depth_of_explanation: rate the depth of reasoning and explanation quality (0-10). "
        "For relevance_to_question: rate how directly the answer addresses the question (0-10). "
        "For qualitative_feedback: provide 1-2 sentences of constructive, actionable feedback for the candidate."
    )

    response = client.models.generate_content(
        model='gemini-3.5-flash',
        contents=contents,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=AnswerEvaluationFeatures,
            system_instruction=system_instruction,
            temperature=0.2,
        )
    )

    try:
        parsed_dict = json.loads(response.text)
        return parsed_dict
    except json.JSONDecodeError as e:
        raise ValueError(f"Failed to parse Gemini JSON response: {response.text}") from e
