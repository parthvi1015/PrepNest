"""
Training script for the XGBoost Grading Regressor.
Loads seed data from sample_evaluations.json, augments synthetically,
and trains a model that maps Gemini feature vectors → final scores (0-100).
"""
import os
import json
import numpy as np
import pandas as pd
import xgboost as xgb
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score

# Feature columns extracted from gemini_qualitative_scores
FEATURE_COLS = [
    'semantic_accuracy_metric',
    'keyword_density_percentage',
    'grammatical_errors',
    'completeness_index',
    'depth_of_explanation',
    'relevance_to_question',
    'response_duration_seconds',
]

TARGET_COL = 'ml_final_score'


def load_seed_data():
    """Load the 29 evaluation records from the fixtures file."""
    fixture_path = os.path.join(
        os.path.dirname(__file__), '../../fixtures/sample_evaluations.json'
    )
    with open(fixture_path, 'r') as f:
        records = json.load(f)

    rows = []
    for rec in records:
        scores = rec.get('gemini_qualitative_scores', {})
        row = {
            'semantic_accuracy_metric': scores.get('semantic_accuracy_metric', 5.0),
            'keyword_density_percentage': scores.get('keyword_density_percentage', 50.0),
            'grammatical_errors': scores.get('grammatical_errors', 2),
            'completeness_index': scores.get('completeness_index', 5.0),
            'depth_of_explanation': scores.get('depth_of_explanation', 5.0),
            'relevance_to_question': scores.get('relevance_to_question', 5.0),
            'response_duration_seconds': rec.get('response_duration_seconds', 60.0),
            'ml_final_score': rec.get('ml_final_score', 50.0),
        }
        rows.append(row)

    return pd.DataFrame(rows)


def augment_data(df, num_augmented=500):
    """
    Generate synthetic training samples by adding gaussian noise
    to the seed data while keeping labels realistic.
    """
    np.random.seed(42)
    augmented_rows = []

    for _ in range(num_augmented):
        # Pick a random seed row
        seed_row = df.iloc[np.random.randint(0, len(df))].copy()

        # Add noise to features
        seed_row['semantic_accuracy_metric'] = np.clip(
            seed_row['semantic_accuracy_metric'] + np.random.normal(0, 0.8), 0, 10
        )
        seed_row['keyword_density_percentage'] = np.clip(
            seed_row['keyword_density_percentage'] + np.random.normal(0, 8), 0, 100
        )
        seed_row['grammatical_errors'] = max(
            0, int(seed_row['grammatical_errors'] + np.random.normal(0, 1.2))
        )
        seed_row['completeness_index'] = np.clip(
            seed_row['completeness_index'] + np.random.normal(0, 0.8), 0, 10
        )
        seed_row['depth_of_explanation'] = np.clip(
            seed_row['depth_of_explanation'] + np.random.normal(0, 0.8), 0, 10
        )
        seed_row['relevance_to_question'] = np.clip(
            seed_row['relevance_to_question'] + np.random.normal(0, 0.6), 0, 10
        )
        seed_row['response_duration_seconds'] = max(
            5.0, seed_row['response_duration_seconds'] + np.random.normal(0, 15)
        )

        # Recompute a realistic target from perturbed features
        score = (
            seed_row['semantic_accuracy_metric'] * 2.0 +
            seed_row['relevance_to_question'] * 2.0 +
            seed_row['completeness_index'] * 1.5 +
            seed_row['depth_of_explanation'] * 1.5 +
            seed_row['keyword_density_percentage'] * 0.15 +
            (10 - min(seed_row['grammatical_errors'], 10)) * 1.5
        )
        # Add small noise to the target itself
        score = np.clip(score + np.random.normal(0, 3), 0, 100)
        seed_row['ml_final_score'] = round(float(score), 1)

        augmented_rows.append(seed_row.to_dict())

    augmented_df = pd.DataFrame(augmented_rows)
    return pd.concat([df, augmented_df], ignore_index=True)


def train_model():
    print("Loading seed data from sample_evaluations.json...")
    seed_df = load_seed_data()
    print(f"  Seed records: {len(seed_df)}")

    print("Augmenting with synthetic data...")
    df = augment_data(seed_df, num_augmented=500)
    print(f"  Total training records: {len(df)}")

    X = df[FEATURE_COLS]
    y = df[TARGET_COL]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    print("Training XGBoost Regressor...")
    model = xgb.XGBRegressor(
        max_depth=4,
        n_estimators=100,
        learning_rate=0.1,
        random_state=42,
        objective='reg:squarederror',
    )
    model.fit(X_train, y_train)

    # Evaluate
    y_pred = model.predict(X_test)
    r2 = r2_score(y_test, y_pred)
    mae = mean_absolute_error(y_test, y_pred)
    print(f"  R² Score: {r2:.4f}")
    print(f"  MAE: {mae:.2f}")

    # Save model
    save_dir = os.path.join(os.path.dirname(__file__), '../saved_models')
    os.makedirs(save_dir, exist_ok=True)
    model_path = os.path.join(save_dir, 'grading_xgboost.json')
    model.save_model(model_path)
    print(f"Model saved to: {os.path.abspath(model_path)}")


if __name__ == '__main__':
    train_model()
