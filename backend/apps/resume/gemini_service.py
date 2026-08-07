"""
Gemini Service to parse resume content against a job description.
Uses the Google GenAI SDK client and ParsedResumeSchema.
"""
import json
from google.genai import types
from core.ai_client import call_gemini
from core.schemas import ParsedResumeSchema


def parse_resume_with_gemini(raw_text: str, job_description: str) -> dict:
    """
    Parse a resume using Gemini, comparing it against the provided job description.
    Returns a dict matching ParsedResumeSchema.
    """
    contents = (
        f"JOB DESCRIPTION:\n{job_description}\n\n"
        f"RESUME TEXT:\n{raw_text}"
    )
    
    system_instruction = (
        "You are an expert ATS (Applicant Tracking System) parser and recruiter. "
        "Your task is to extract structured profile information from the candidate's resume "
        "and compare it against the provided Job Description. "
        "Identify all skills present in the resume in 'skills'. "
        "Identify skills present in candidate's resume that explicitly match or are relevant to requirements in the Job Description in 'matching_skills_for_target'. "
        "Identify skills requested or implied by the Job Description but not present in the resume in 'missing_skills_for_target'. "
        "Evaluate grammar, spelling, and professionalism, and output a grammar rating from 1 to 10."
    )
    
    response = call_gemini(
        model='gemini-flash-latest',
        contents=contents,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=ParsedResumeSchema,
            system_instruction=system_instruction,
            temperature=0.1,  # Low temperature for more deterministic/factual extraction
        )
    )
    
    # Parse response text to dict
    try:
        parsed_dict = json.loads(response.text)
        return parsed_dict
    except json.JSONDecodeError as e:
        raise ValueError(f"Failed to parse Gemini JSON response: {response.text}") from e
