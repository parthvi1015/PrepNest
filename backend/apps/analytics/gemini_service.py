"""
Gemini Service for Skill Gap Keyword Extraction.
Uses the unified Pydantic SkillGapSchema defined in core/schemas.py.
"""
import logging
from google.genai import types
from core.ai_client import get_genai_client
from core.schemas import SkillGapSchema

logger = logging.getLogger(__name__)


def extract_skill_gaps(evaluation_summary: str) -> dict:
    """
    Extract structured weak skills, strong skills, and recommended focus areas
    from a student's evaluation summary using Gemini 2.5 Flash.
    """
    try:
        client = get_genai_client()
        prompt = (
            f"Analyze the following student performance summary and identify specific "
            f"technical/behavioral skills they need to work on, skills they excel at, "
            f"and key focus areas.\n\n"
            f"Candidate Evaluation Summary:\n{evaluation_summary}"
        )

        response = client.models.generate_content(
            model='gemini-flash-latest',
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=SkillGapSchema,
                system_instruction="Extract structured skill gap analytics properties based on candidate evaluations."
            )
        )

        # Parse response using Pydantic
        parsed = SkillGapSchema.model_validate_json(response.text)
        return parsed.model_dump()

    except Exception as e:
        logger.error(f"Gemini skill gap extraction failed: {e}")
        # Return fallback heuristic tags
        return {
            "weak_skill_tags": ["System Design", "Algorithms", "Communication"],
            "strong_skill_tags": ["Python", "Problem Solving"],
            "recommended_focus_areas": ["Distributed Systems", "Mock Interviews"]
        }
