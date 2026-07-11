"""
Local ML pipeline for computing final balanced answer scores.
Loads serialized XGBoost model and compiles feature vectors from Gemini output.
"""
import os
import logging
import numpy as np
import pandas as pd
import xgboost as xgb

logger = logging.getLogger(__name__)

# Path to the serialized XGBoost grading model
MODEL_PATH = os.path.join(
    os.path.dirname(__file__),
    '../../ml_models/saved_models/grading_xgboost.json'
)

# Feature column order must match the training script exactly
FEATURE_COLS = [
    'semantic_accuracy_metric',
    'keyword_density_percentage',
    'grammatical_errors',
    'completeness_index',
    'depth_of_explanation',
    'relevance_to_question',
    'response_duration_seconds',
]


def compute_final_score(gemini_features: dict, response_duration_seconds: float) -> float:
    """
    Compute the final balanced score (0-100) from Gemini features + system metadata.
    Uses the XGBoost model if available, otherwise falls back to a deterministic formula.
    """
    # Build feature vector
    feature_vector = pd.DataFrame([{
        'semantic_accuracy_metric': gemini_features.get('semantic_accuracy_metric', 5.0),
        'keyword_density_percentage': gemini_features.get('keyword_density_percentage', 50.0),
        'grammatical_errors': gemini_features.get('grammatical_errors', 2),
        'completeness_index': gemini_features.get('completeness_index', 5.0),
        'depth_of_explanation': gemini_features.get('depth_of_explanation', 5.0),
        'relevance_to_question': gemini_features.get('relevance_to_question', 5.0),
        'response_duration_seconds': response_duration_seconds,
    }])

    # Attempt XGBoost model inference
    if os.path.exists(MODEL_PATH):
        try:
            model = xgb.XGBRegressor()
            model.load_model(MODEL_PATH)
            prediction = model.predict(feature_vector[FEATURE_COLS])[0]
            score = float(np.clip(prediction, 0, 100))
            return round(score, 1)
        except Exception as e:
            logger.error(f"XGBoost model inference failed: {str(e)}")

    # Fallback: deterministic weighted average formula
    return _fallback_score(gemini_features)


def _fallback_score(features: dict) -> float:
    """Deterministic weighted-average formula as fallback when model is unavailable."""
    semantic = features.get('semantic_accuracy_metric', 5.0)
    relevance = features.get('relevance_to_question', 5.0)
    completeness = features.get('completeness_index', 5.0)
    depth = features.get('depth_of_explanation', 5.0)
    keyword_pct = features.get('keyword_density_percentage', 50.0)
    grammar_errors = features.get('grammatical_errors', 2)

    score = (
        semantic * 2.0 +
        relevance * 2.0 +
        completeness * 1.5 +
        depth * 1.5 +
        keyword_pct * 0.15 +
        (10 - min(grammar_errors, 10)) * 1.5
    )
    return round(float(np.clip(score, 0, 100)), 1)
