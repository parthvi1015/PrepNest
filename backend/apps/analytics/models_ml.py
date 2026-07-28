"""
ML Inference Pipeline for Analytics & Skill Gap Analyzer:
- Skill Gap Classification (KNN)
- Student At-Risk Assessment (Logistic Regression)
- Admin Cohort Clustering (K-Means)
Includes deterministic fallbacks if model binaries are missing.
"""
import os
import logging
import joblib
import json
import numpy as np
import pandas as pd

logger = logging.getLogger(__name__)

SAVED_MODELS_DIR = os.path.join(os.path.dirname(__file__), '../../ml_models/saved_models')
KNN_PATH = os.path.join(SAVED_MODELS_DIR, 'skill_gap_knn.joblib')
LOGISTIC_PATH = os.path.join(SAVED_MODELS_DIR, 'skill_gap_logistic.joblib')
KMEANS_PATH = os.path.join(SAVED_MODELS_DIR, 'cohort_kmeans.joblib')
SCALER_PATH = os.path.join(SAVED_MODELS_DIR, 'cohort_scaler.joblib')
LABEL_MAP_PATH = os.path.join(SAVED_MODELS_DIR, 'cluster_labels.json')

FEATURE_COLS_KNN = [
    'semantic_accuracy_metric',
    'keyword_density_percentage',
    'grammatical_errors',
    'completeness_index',
    'depth_of_explanation',
    'relevance_to_question',
]


def classify_skill_gaps(category_evaluations: dict) -> dict:
    """
    Classify category evaluations into weak vs strong using KNN model.
    category_evaluations input format:
    {
      "technical": [eval_dict_1, eval_dict_2, ...],
      "behavioral": [...],
      ...
    }
    """
    knn_model = None
    if os.path.exists(KNN_PATH):
        try:
            knn_model = joblib.load(KNN_PATH)
        except Exception as e:
            logger.error(f"Failed to load KNN model: {e}")

    results = {
        "weak_categories": {},
        "strong_categories": {}
    }

    for category, evals in category_evaluations.items():
        if not evals:
            continue

        scores = [e.get('ml_final_score', 0) for e in evals if 'ml_final_score' in e]
        avg_score = round(float(np.mean(scores)), 1) if scores else 0.0

        is_weak = False
        if knn_model and len(evals) > 0:
            # Build feature vector from average qualitative features of category
            rows = []
            for ev in evals:
                qual = ev.get('gemini_qualitative_scores', {})
                rows.append({
                    'semantic_accuracy_metric': qual.get('semantic_accuracy_metric', 5.0),
                    'keyword_density_percentage': qual.get('keyword_density_percentage', 50.0),
                    'grammatical_errors': qual.get('grammatical_errors', 2),
                    'completeness_index': qual.get('completeness_index', 5.0),
                    'depth_of_explanation': qual.get('depth_of_explanation', 5.0),
                    'relevance_to_question': qual.get('relevance_to_question', 5.0),
                })
            df = pd.DataFrame(rows)
            preds = knn_model.predict(df[FEATURE_COLS_KNN])
            is_weak = bool(np.mean(preds) > 0.4) or avg_score < 70.0
        else:
            # Fallback threshold
            is_weak = avg_score < 70.0

        cat_payload = {
            "category": category,
            "avg_score": avg_score,
            "count": len(evals),
            "is_weak": is_weak
        }

        if is_weak:
            results["weak_categories"][category] = cat_payload
        else:
            results["strong_categories"][category] = cat_payload

    return results


def predict_risk_status(category_scores: dict) -> dict:
    """
    Predict whether candidate is overall at-risk using Logistic Regression model.
    category_scores: {"avg_technical": float, "avg_behavioral": float, "avg_communication": float, "overall_avg": float}
    """
    tech = category_scores.get('avg_technical', 70.0)
    beh = category_scores.get('avg_behavioral', 70.0)
    comm = category_scores.get('avg_communication', 70.0)
    overall = category_scores.get('overall_avg', (tech + beh + comm) / 3.0)

    if os.path.exists(LOGISTIC_PATH):
        try:
            model = joblib.load(LOGISTIC_PATH)
            df = pd.DataFrame([{
                'avg_technical': tech,
                'avg_behavioral': beh,
                'avg_communication': comm,
                'overall_avg': overall
            }])
            prob = model.predict_proba(df)[0][1]
            is_at_risk = bool(prob >= 0.5)
            return {"at_risk": is_at_risk, "confidence": round(float(prob), 2)}
        except Exception as e:
            logger.error(f"Logistic regression prediction failed: {e}")

    # Fallback rule
    is_at_risk = overall < 68.0 or tech < 60.0
    return {"at_risk": is_at_risk, "confidence": 0.85 if is_at_risk else 0.15}


def cluster_students(student_records: list) -> list:
    """
    Runs K-Means clustering across student aggregate performance vectors.
    student_records: list of dicts with keys:
    [id, email, full_name, avg_technical, avg_behavioral, avg_communication, interview_count, overall_avg]
    """
    if not student_records:
        return []

    label_map = {
        0: "High Performers (Balanced)",
        1: "Technical Specialist / Low Communication",
        2: "Strong Soft Skills / Technical Growth Needed",
        3: "Needs Overall Improvement"
    }

    if os.path.exists(LABEL_MAP_PATH):
        try:
            with open(LABEL_MAP_PATH, 'r') as f:
                loaded_map = json.load(f)
                label_map = {int(k): v for k, v in loaded_map.items()}
        except Exception as e:
            logger.error(f"Error loading label map: {e}")

    kmeans_model = None
    scaler = None

    if os.path.exists(KMEANS_PATH) and os.path.exists(SCALER_PATH):
        try:
            kmeans_model = joblib.load(KMEANS_PATH)
            scaler = joblib.load(SCALER_PATH)
        except Exception as e:
            logger.error(f"Failed to load K-Means model: {e}")

    df = pd.DataFrame(student_records)
    feature_cols = ['avg_technical', 'avg_behavioral', 'avg_communication', 'interview_count', 'overall_avg']

    # Ensure required feature columns exist
    for col in feature_cols:
        if col not in df.columns:
            df[col] = 50.0 if 'avg' in col else 1

    if kmeans_model and scaler:
        try:
            X_scaled = scaler.transform(df[feature_cols])
            cluster_indices = kmeans_model.predict(X_scaled)
        except Exception as e:
            logger.error(f"Clustering predict failed: {e}")
            cluster_indices = _fallback_clustering(df)
    else:
        cluster_indices = _fallback_clustering(df)

    output = []
    for idx, row in enumerate(student_records):
        c_id = int(cluster_indices[idx])
        item = dict(row)
        item['cluster_id'] = c_id
        item['cluster_label'] = label_map.get(c_id, f"Cohort {c_id + 1}")
        output.append(item)

    return output


def _fallback_clustering(df: pd.DataFrame) -> list:
    """Fallback rule-based cohort assignment if model is missing."""
    indices = []
    for _, row in df.iterrows():
        t = row.get('avg_technical', 50.0)
        c = row.get('avg_communication', 50.0)
        o = row.get('overall_avg', 50.0)

        if o >= 80:
            indices.append(0) # High Performers
        elif t >= 75 and c < 65:
            indices.append(1) # Tech Specialist
        elif c >= 75 and t < 65:
            indices.append(2) # Strong Soft Skills
        else:
            indices.append(3) # Needs overall improvement
    return indices
