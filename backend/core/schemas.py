"""
Unified Pydantic schemas for all Gemini I/O contracts.
Defined in Phase 1 as immutable contracts — all phases reference these.
"""
from pydantic import BaseModel, Field
from typing import List, Optional


# ---------------------------------------------------------------------------
# Phase 2: Resume Analyzer
# ---------------------------------------------------------------------------

class ParsedResumeSchema(BaseModel):
    """Schema for Gemini-extracted resume data."""
    name: str
    email: str
    phone: Optional[str] = None
    skills: List[str] = Field(
        description="All technical and professional skills extracted from candidate's resume"
    )
    matching_skills_for_target: List[str] = Field(
        default=[],
        description="Skills present in candidate's resume that explicitly match requirements or expectations in the Job Description"
    )
    experience_years: float
    education: List[str]
    certifications: List[str] = []
    missing_skills_for_target: List[str] = Field(
        description="Skills requested or implied by the Job Description but missing from candidate's resume"
    )
    grammar_score_out_of_10: int = Field(
        description="Grammar and professionalism rating, 1-10"
    )
    summary: str = Field(
        description="Professional summary extracted or generated from the resume"
    )


# ---------------------------------------------------------------------------
# Phase 3: Question Generator
# ---------------------------------------------------------------------------

class TestCaseSchema(BaseModel):
    """Schema for coding question test cases."""
    input: str = Field(description="Sample input string provided to standard input")
    expected_output: str = Field(description="Expected output string printed to standard output")


class GeneratedQuestion(BaseModel):
    """A single AI-generated interview question."""
    question_text: str
    category: str = Field(
        description="Type of question: technical, behavioral, situational, hr"
    )
    difficulty: str = Field(description="easy, medium, or hard")
    expected_topics: List[str] = Field(
        description="Key topics a strong answer should cover"
    )
    test_cases: Optional[List[TestCaseSchema]] = Field(
        default=None,
        description="For coding questions, provide 2-3 accurate test cases with input and expected_output"
    )


class QuestionSetSchema(BaseModel):
    """Schema for a set of generated questions."""
    questions: List[GeneratedQuestion]
    reasoning: str = Field(
        description="Why these questions were selected given the candidate context"
    )


# ---------------------------------------------------------------------------
# Phase 4: Text Answer Evaluation
# ---------------------------------------------------------------------------

class AnswerEvaluationFeatures(BaseModel):
    """Raw feature variables extracted by Gemini for ML scoring pipeline."""
    semantic_accuracy_metric: float = Field(ge=0, le=10)
    keyword_density_percentage: float = Field(ge=0, le=100)
    grammatical_errors: int = Field(ge=0)
    completeness_index: float = Field(ge=0, le=10)
    depth_of_explanation: float = Field(ge=0, le=10)
    relevance_to_question: float = Field(ge=0, le=10)
    qualitative_feedback: str = Field(
        description="Qualitative textual feedback for the candidate"
    )


# ---------------------------------------------------------------------------
# Phase 5: Voice Interview
# ---------------------------------------------------------------------------

class VoiceEvaluationSchema(BaseModel):
    """Schema for Gemini audio processing output."""
    transcript: str
    clarity_score: float = Field(ge=0, le=10)
    confidence_score: float = Field(ge=0, le=10)
    filler_word_count: int = Field(ge=0)
    pace_assessment: str = Field(
        description="Pace of speech: too_fast, appropriate, or too_slow"
    )
    content_relevance: float = Field(ge=0, le=10)
    qualitative_feedback: str


# ---------------------------------------------------------------------------
# Phase 6: Skill Gap Analyzer (Gemini keyword extraction for resource mapping)
# ---------------------------------------------------------------------------

class SkillGapSchema(BaseModel):
    """Keywords extracted by Gemini to drive learning resource queries."""
    weak_skill_tags: List[str] = Field(
        description="Skills the candidate needs to improve"
    )
    strong_skill_tags: List[str] = Field(
        description="Skills the candidate already demonstrates well"
    )
    recommended_focus_areas: List[str] = Field(
        description="Priority learning areas based on overall performance"
    )


# ---------------------------------------------------------------------------
# Phase 7: Code Review
# ---------------------------------------------------------------------------

class CodeReviewSchema(BaseModel):
    """Schema for Gemini code review annotation."""
    correctness_assessment: str
    time_complexity: str = Field(description="Big-O time complexity, e.g. O(n log n)")
    space_complexity: str = Field(description="Big-O space complexity, e.g. O(n)")
    code_quality_score: float = Field(ge=0, le=10)
    improvement_suggestions: List[str]
    qualitative_feedback: str
