"""
Training script for the Decision Tree ATS Match Category Classifier.
Generates synthetic data and trains a model, saving it to saved_models directory.
"""
import os
import joblib
import numpy as np
import pandas as pd
from sklearn.tree import DecisionTreeClassifier
from sklearn.model_selection import train_test_split

# Generate synthetic resume features
# Features:
# 1. skills_count (0 to 20)
# 2. missing_skills_count (0 to 15)
# 3. experience_years (0.0 to 15.0)
# 4. education_count (0 to 5)
# 5. certifications_count (0 to 8)
# 6. grammar_score (1 to 10)

def generate_synthetic_data(num_samples=500):
    np.random.seed(42)
    
    skills_count = np.random.randint(2, 20, size=num_samples)
    missing_skills_count = np.random.randint(0, 10, size=num_samples)
    experience_years = np.random.uniform(0.0, 12.0, size=num_samples)
    education_count = np.random.randint(1, 4, size=num_samples)
    certifications_count = np.random.randint(0, 6, size=num_samples)
    grammar_score = np.random.randint(4, 11, size=num_samples)
    
    data = pd.DataFrame({
        'skills_count': skills_count,
        'missing_skills_count': missing_skills_count,
        'experience_years': experience_years,
        'education_count': education_count,
        'certifications_count': certifications_count,
        'grammar_score': grammar_score
    })
    
    # Calculate score using deterministic logic to assign labels
    # Weights:
    # skill ratio weight: 40% (more skills, fewer missing skills)
    # experience weight: 25% (up to 5 years maps to max)
    # education weight: 10%
    # certifications weight: 10%
    # grammar weight: 15%
    
    skill_ratio = data['skills_count'] / (data['skills_count'] + data['missing_skills_count'] + 1e-5)
    exp_factor = np.minimum(data['experience_years'] / 5.0, 1.0)
    edu_factor = np.minimum(data['education_count'] / 2.0, 1.0)
    cert_factor = np.minimum(data['certifications_count'] / 3.0, 1.0)
    grammar_factor = data['grammar_score'] / 10.0
    
    scores = (
        skill_ratio * 40 +
        exp_factor * 25 +
        edu_factor * 10 +
        cert_factor * 10 +
        grammar_factor * 15
    )
    
    # Labels:
    # Score < 50: Low Match
    # Score 50-74: Moderate Match
    # Score >= 75: Strong Match
    labels = []
    for s in scores:
        if s < 50.0:
            labels.append("Low Match")
        elif s < 75.0:
            labels.append("Moderate Match")
        else:
            labels.append("Strong Match")
            
    data['category'] = labels
    return data

def train_model():
    print("Generating synthetic resume data...")
    df = generate_synthetic_data(1000)
    
    X = df[['skills_count', 'missing_skills_count', 'experience_years', 
            'education_count', 'certifications_count', 'grammar_score']]
    y = df['category']
    
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    
    print("Training Decision Tree Classifier...")
    clf = DecisionTreeClassifier(max_depth=5, random_state=42)
    clf.fit(X_train, y_train)
    
    accuracy = clf.score(X_test, y_test)
    print(f"Model test accuracy: {accuracy:.4f}")
    
    # Ensure directory exists
    save_dir = os.path.join(os.path.dirname(__file__), '../saved_models')
    os.makedirs(save_dir, exist_ok=True)
    
    model_path = os.path.join(save_dir, 'ats_decision_tree.joblib')
    joblib.dump(clf, model_path)
    print(f"Model saved successfully to: {os.path.abspath(model_path)}")

if __name__ == '__main__':
    train_model()
