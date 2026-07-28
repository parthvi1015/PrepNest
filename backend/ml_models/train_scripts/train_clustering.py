"""
Training script for K-Means Cohort Clustering Model (Phase 6 Admin Portal).
Clusters candidates into K=4 cohorts based on aggregated performance vector:
[avg_technical, avg_behavioral, avg_communication, interview_count, overall_avg]
"""
import os
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler

FEATURE_COLS_CLUSTERING = [
    'avg_technical',
    'avg_behavioral',
    'avg_communication',
    'interview_count',
    'overall_avg'
]

CLUSTER_LABEL_MAP = {
    0: "High Performers (Balanced)",
    1: "Technical Specialist / Low Communication",
    2: "Strong Soft Skills / Technical Growth Needed",
    3: "Needs Overall Improvement"
}

def generate_cohort_dataset(num_candidates=250):
    np.random.seed(42)
    rows = []
    
    # Archetype 1: High Performers
    for _ in range(70):
        t = np.random.normal(85, 5)
        b = np.random.normal(88, 5)
        c = np.random.normal(86, 5)
        ic = np.random.randint(5, 15)
        rows.append({
            'avg_technical': float(np.clip(t, 0, 100)),
            'avg_behavioral': float(np.clip(b, 0, 100)),
            'avg_communication': float(np.clip(c, 0, 100)),
            'interview_count': ic,
            'overall_avg': float(np.clip((t + b + c) / 3.0, 0, 100))
        })
        
    # Archetype 2: Strong Tech, Weak Comm
    for _ in range(60):
        t = np.random.normal(84, 6)
        b = np.random.normal(60, 8)
        c = np.random.normal(55, 8)
        ic = np.random.randint(3, 10)
        rows.append({
            'avg_technical': float(np.clip(t, 0, 100)),
            'avg_behavioral': float(np.clip(b, 0, 100)),
            'avg_communication': float(np.clip(c, 0, 100)),
            'interview_count': ic,
            'overall_avg': float(np.clip((t + b + c) / 3.0, 0, 100))
        })

    # Archetype 3: Strong Soft Skills, Tech Growth Needed
    for _ in range(60):
        t = np.random.normal(58, 7)
        b = np.random.normal(85, 5)
        c = np.random.normal(84, 5)
        ic = np.random.randint(2, 8)
        rows.append({
            'avg_technical': float(np.clip(t, 0, 100)),
            'avg_behavioral': float(np.clip(b, 0, 100)),
            'avg_communication': float(np.clip(c, 0, 100)),
            'interview_count': ic,
            'overall_avg': float(np.clip((t + b + c) / 3.0, 0, 100))
        })

    # Archetype 4: Needs Overall Improvement
    for _ in range(60):
        t = np.random.normal(50, 8)
        b = np.random.normal(52, 8)
        c = np.random.normal(50, 8)
        ic = np.random.randint(1, 5)
        rows.append({
            'avg_technical': float(np.clip(t, 0, 100)),
            'avg_behavioral': float(np.clip(b, 0, 100)),
            'avg_communication': float(np.clip(c, 0, 100)),
            'interview_count': ic,
            'overall_avg': float(np.clip((t + b + c) / 3.0, 0, 100))
        })

    return pd.DataFrame(rows)

def train_and_save_clustering():
    save_dir = os.path.join(os.path.dirname(__file__), '../saved_models')
    os.makedirs(save_dir, exist_ok=True)

    print("Training K-Means Cohort Clustering Model (K=4)...")
    df = generate_cohort_dataset()
    X = df[FEATURE_COLS_CLUSTERING]

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    kmeans = KMeans(n_clusters=4, random_state=42, n_init=10)
    kmeans.fit(X_scaled)

    # Save models and scaler
    joblib.dump(kmeans, os.path.join(save_dir, 'cohort_kmeans.joblib'))
    joblib.dump(scaler, os.path.join(save_dir, 'cohort_scaler.joblib'))

    label_path = os.path.join(save_dir, 'cluster_labels.json')
    with open(label_path, 'w') as f:
        json.dump(CLUSTER_LABEL_MAP, f, indent=2)

    print(f"K-Means model saved to {save_dir}.")

if __name__ == '__main__':
    train_and_save_clustering()
