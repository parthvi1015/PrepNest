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
    Computes a fair, realistic, and weighted ATS score (0-100) from extracted features.
    Uses matching_skills_for_target (skills matching the job description)
    vs missing_skills_for_target (skills required by job description missing in resume).
    
    Weights:
    - Skill match ratio (matched target skills vs missing target skills): 55%
    - Experience factor: 20%
    - Education factor: 12%
    - Certifications factor: 5%
    - Grammar/Professionalism: 8%
    """
    all_skills = parsed_data.get("skills", [])
    missing_skills = parsed_data.get("missing_skills_for_target", [])
    
    if "matching_skills_for_target" in parsed_data:
        matched_skills = parsed_data.get("matching_skills_for_target", [])
    else:
        # Fallback for legacy parsed structures where matching_skills_for_target was missing
        matched_skills = [s for s in all_skills if s not in missing_skills]

    exp_years = float(parsed_data.get("experience_years", 0.0))
    education = parsed_data.get("education", [])
    certifications = parsed_data.get("certifications", [])
    grammar_score = int(parsed_data.get("grammar_score_out_of_10", 7))
    
    # 1. Skill ratio (55% weight)
    matched_count = len(matched_skills)
    missing_count = len(missing_skills)
    total_target_skills = matched_count + missing_count
    
    if total_target_skills == 0:
        skill_ratio = 0.5 if len(all_skills) > 0 else 0.0
    else:
        skill_ratio = matched_count / total_target_skills
        
    skill_score = skill_ratio * 55.0
    
    # 2. Experience factor (20% weight)
    if skill_ratio >= 0.75:
        exp_factor = min(0.70 + (exp_years / 3.0) * 0.30, 1.0)
    elif skill_ratio >= 0.35:
        exp_factor = min(0.35 + (exp_years / 3.0) * 0.65, 1.0) if exp_years > 0 else 0.35
    else:
        exp_factor = (min(exp_years, 5.0) / 5.0) * 0.3 if exp_years > 0 else 0.0
        
    exp_score = exp_factor * 20.0
    
    # 3. Education factor (12% weight)
    edu_count = len(education)
    edu_factor = 1.0 if edu_count >= 1 else 0.5
    edu_score = edu_factor * 12.0
    
    # 4. Certification factor (5% weight)
    cert_count = len(certifications)
    cert_factor = min(0.6 + cert_count * 0.2, 1.0) if cert_count > 0 else 0.0
    cert_score = cert_factor * 5.0
    
    # 5. Grammar factor (8% weight)
    grammar_factor = min(max(grammar_score, 1), 10) / 10.0
    grammar_score_pts = grammar_factor * 8.0
    
    # Total weighted score calculation
    raw_score = skill_score + exp_score + edu_score + cert_score + grammar_score_pts
    final_score = min(max(raw_score, 0.0), 100.0)
    
    return float(round(final_score, 1))


def predict_ats_category(parsed_data: dict, ats_score: float) -> str:
    """
    Predicts the match category ('Low Match', 'Moderate Match', 'Strong Match')
    consistently based on the ATS score thresholds and Decision Tree model.
    """
    # Attempt model inference if available and valid
    if os.path.exists(MODEL_PATH):
        try:
            if "matching_skills_for_target" in parsed_data:
                matched_count = len(parsed_data.get("matching_skills_for_target", []))
            else:
                all_skills = parsed_data.get("skills", [])
                missing_skills = parsed_data.get("missing_skills_for_target", [])
                matched_count = len([s for s in all_skills if s not in missing_skills])

            skills_count = matched_count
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
            
            clf = joblib.load(MODEL_PATH)
            prediction = clf.predict(feature_vector)[0]
            
            # Ensure model prediction aligns with threshold range
            if ats_score >= 75.0 and prediction == "Strong Match":
                return "Strong Match"
            elif ats_score >= 50.0 and ats_score < 75.0 and prediction in ["Moderate Match", "Strong Match"]:
                return prediction
            elif ats_score < 50.0 and prediction == "Low Match":
                return "Low Match"
        except Exception:
            pass  # Fall back to rule-based category matching

    # Deterministic rule-based category matching tied to ats_score
    if ats_score >= 75.0:
        return "Strong Match"
    elif ats_score >= 50.0:
        return "Moderate Match"
    else:
        return "Low Match"
