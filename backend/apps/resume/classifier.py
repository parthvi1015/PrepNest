"""
Local ML logic for ATS scoring and category classification.
Loads and runs a trained Decision Tree Classifier, with deterministic fallbacks.
"""
import os
import joblib
import numpy as np

# Path to the serialized Decision Tree model
MODEL_PATH = os.path.join(
    os.path.dirname(__file__),
    '../../ml_models/saved_models/ats_decision_tree.joblib'
)


def compute_ats_score(parsed_data: dict) -> float:
    """
    Computes a deterministic, weighted ATS score (0-100) from extracted features.
    
    Weights:
    - Skill match ratio (skills vs missing skills): 40%
    - Experience factor (up to 5 years): 25%
    - Education factor (up to 2 degrees): 10%
    - Certifications factor (up to 3 certs): 10%
    - Grammar/Professionalism: 15%
    """
    skills = parsed_data.get("skills", [])
    missing_skills = parsed_data.get("missing_skills_for_target", [])
    exp_years = float(parsed_data.get("experience_years", 0.0))
    education = parsed_data.get("education", [])
    certifications = parsed_data.get("certifications", [])
    grammar_score = int(parsed_data.get("grammar_score_out_of_10", 7))
    
    # 1. Skill ratio
    skills_count = len(skills)
    missing_count = len(missing_skills)
    total_skills = skills_count + missing_count
    skill_ratio = skills_count / total_skills if total_skills > 0 else 0.5
    
    # 2. Experience factor (max score at 5 years)
    exp_factor = min(exp_years / 5.0, 1.0)
    
    # 3. Education factor (max score at 2 entries)
    edu_factor = min(len(education) / 2.0, 1.0)
    
    # 4. Certification factor (max score at 3 entries)
    cert_factor = min(len(certifications) / 3.0, 1.0)
    
    # 5. Grammar factor (normalized from 1-10)
    grammar_factor = min(max(grammar_score, 1), 10) / 10.0
    
    # Weighted score calculation
    raw_score = (
        skill_ratio * 40.0 +
        exp_factor * 25.0 +
        edu_factor * 10.0 +
        cert_factor * 10.0 +
        grammar_factor * 15.0
    )
    
    return float(round(raw_score, 1))


def predict_ats_category(parsed_data: dict, ats_score: float) -> str:
    """
    Predicts the match category ('Low Match', 'Moderate Match', 'Strong Match')
    using the local Decision Tree model if available, falling back to rule-based.
    """
    # 1. Build the feature vector
    skills_count = len(parsed_data.get("skills", []))
    missing_skills_count = len(parsed_data.get("missing_skills_for_target", []))
    experience_years = float(parsed_data.get("experience_years", 0.0))
    education_count = len(parsed_data.get("education", []))
    certifications_count = len(parsed_data.get("certifications", []))
    grammar_score = int(parsed_data.get("grammar_score_out_of_10", 7))
    
    import pandas as pd
    feature_vector = pd.DataFrame([{
        'skills_count': skills_count,
        'missing_skills_count': missing_skills_count,
        'experience_years': experience_years,
        'education_count': education_count,
        'certifications_count': certifications_count,
        'grammar_score': grammar_score
    }])
    
    # 2. Attempt model inference
    if os.path.exists(MODEL_PATH):
        try:
            clf = joblib.load(MODEL_PATH)
            prediction = clf.predict(feature_vector)[0]
            # Validate prediction type and return
            if prediction in ["Low Match", "Moderate Match", "Strong Match"]:
                return prediction
        except Exception:
            pass  # Fall back if loading or prediction fails
            
    # 3. Fallback deterministic rule-based category matching
    if ats_score < 50.0:
        return "Low Match"
    elif ats_score < 75.0:
        return "Moderate Match"
    else:
        return "Strong Match"
