"""
Training script for Skill Gap Analyzer local ML models:
1. KNN Classifier: Classifies question/category evaluations into weak vs strong performance.
2. Logistic Regression Classifier: Predicts whether a candidate is overall "at-risk" based on category metrics.
"""
import os
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.neighbors import KNeighborsClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score

FEATURE_COLS_KNN = [
    'semantic_accuracy_metric',
    'keyword_density_percentage',
    'grammatical_errors',
    'completeness_index',
    'depth_of_explanation',
    'relevance_to_question',
]

def load_evaluations_seed():
    fixture_path = os.path.join(
        os.path.dirname(__file__), '../../fixtures/sample_evaluations.json'
    )
    with open(fixture_path, 'r') as f:
        records = json.load(f)

    rows = []
    for rec in records:
        scores = rec.get('gemini_qualitative_scores', {})
        score = rec.get('ml_final_score', 50.0)
        rows.append({
            'semantic_accuracy_metric': scores.get('semantic_accuracy_metric', 5.0),
            'keyword_density_percentage': scores.get('keyword_density_percentage', 50.0),
            'grammatical_errors': scores.get('grammatical_errors', 2),
            'completeness_index': scores.get('completeness_index', 5.0),
            'depth_of_explanation': scores.get('depth_of_explanation', 5.0),
            'relevance_to_question': scores.get('relevance_to_question', 5.0),
            'ml_final_score': score,
            'is_weak': 1 if score < 75.0 else 0
        })
    return pd.DataFrame(rows)

def augment_knn_data(df, num_samples=600):
    np.random.seed(42)
    rows = []
    for _ in range(num_samples):
        seed = df.iloc[np.random.randint(0, len(df))].copy()
        seed['semantic_accuracy_metric'] = float(np.clip(seed['semantic_accuracy_metric'] + np.random.normal(0, 0.7), 0, 10))
        seed['keyword_density_percentage'] = float(np.clip(seed['keyword_density_percentage'] + np.random.normal(0, 7), 0, 100))
        seed['grammatical_errors'] = max(0, int(seed['grammatical_errors'] + np.random.normal(0, 1)))
        seed['completeness_index'] = float(np.clip(seed['completeness_index'] + np.random.normal(0, 0.7), 0, 10))
        seed['depth_of_explanation'] = float(np.clip(seed['depth_of_explanation'] + np.random.normal(0, 0.7), 0, 10))
        seed['relevance_to_question'] = float(np.clip(seed['relevance_to_question'] + np.random.normal(0, 0.5), 0, 10))
        
        calc_score = (
            seed['semantic_accuracy_metric'] * 2.5 +
            seed['relevance_to_question'] * 2.5 +
            seed['completeness_index'] * 2.0 +
            seed['depth_of_explanation'] * 1.5 +
            seed['keyword_density_percentage'] * 0.15 -
            seed['grammatical_errors'] * 1.5
        )
        calc_score = float(np.clip(calc_score + np.random.normal(0, 2), 0, 100))
        seed['is_weak'] = 1 if calc_score < 75.0 else 0
        rows.append(seed.to_dict())
    return pd.concat([df, pd.DataFrame(rows)], ignore_index=True)

def generate_risk_dataset(num_users=300):
    np.random.seed(42)
    user_rows = []
    for _ in range(num_users):
        tech = float(np.clip(np.random.normal(70, 15), 30, 100))
        behavioral = float(np.clip(np.random.normal(75, 12), 30, 100))
        comm = float(np.clip(np.random.normal(68, 14), 30, 100))
        avg_score = (tech + behavioral + comm) / 3.0
        is_at_risk = 1 if avg_score < 68.0 or tech < 60.0 else 0
        user_rows.append({
            'avg_technical': tech,
            'avg_behavioral': behavioral,
            'avg_communication': comm,
            'overall_avg': avg_score,
            'at_risk': is_at_risk
        })
    return pd.DataFrame(user_rows)

def train_and_save():
    save_dir = os.path.join(os.path.dirname(__file__), '../saved_models')
    os.makedirs(save_dir, exist_ok=True)

    print("Training KNN Skill Classifier...")
    df_knn_seed = load_evaluations_seed()
    df_knn = augment_knn_data(df_knn_seed)
    
    X_knn = df_knn[FEATURE_COLS_KNN]
    y_knn = df_knn['is_weak']
    
    X_train_k, X_test_k, y_train_k, y_test_k = train_test_split(X_knn, y_knn, test_size=0.2, random_state=42)
    knn_model = KNeighborsClassifier(n_neighbors=5)
    knn_model.fit(X_train_k, y_train_k)
    knn_acc = accuracy_score(y_test_k, knn_model.predict(X_test_k))
    print(f"  KNN Accuracy: {knn_acc:.4f}")
    joblib.dump(knn_model, os.path.join(save_dir, 'skill_gap_knn.joblib'))

    print("Training Logistic Regression Risk Classifier...")
    df_risk = generate_risk_dataset()
    X_risk = df_risk[['avg_technical', 'avg_behavioral', 'avg_communication', 'overall_avg']]
    y_risk = df_risk['at_risk']
    
    X_train_r, X_test_r, y_train_r, y_test_r = train_test_split(X_risk, y_risk, test_size=0.2, random_state=42)
    log_reg = LogisticRegression()
    log_reg.fit(X_train_r, y_train_r)
    risk_acc = accuracy_score(y_test_r, log_reg.predict(X_test_r))
    print(f"  Logistic Regression Accuracy: {risk_acc:.4f}")
    joblib.dump(log_reg, os.path.join(save_dir, 'skill_gap_logistic.joblib'))

    print("Models saved successfully.")

if __name__ == '__main__':
    train_and_save()
