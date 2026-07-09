# PrepNest - Intelligent Mock Interview & Career Assessment Platform

## Frontend
- React.js (Vite)
- React Router, Tailwind CSS, Recharts

## Backend & Core Infrastructure
- Python Django REST Framework (DRF)
- JWT Authentication with SMTP OTP
- MongoDB (via MongoEngine or direct PyMongo collections)

## Hybrid AI & Tabular ML Stack
- **Google GenAI SDK (google-genai):** Handles all LLM logic, structured text extraction, qualitative criteria grading, and direct multi-modal audio processing.
- **Scikit-learn:** For prediction modeling (RandomForestRegressor, LogisticRegression), KNN, and cluster sorting (KMeans).
- **XGBoost:** For high-performance tabular score computation.
- **Pandas & NumPy:** For matrix feature engineering.

## Architecture & Data Topology
Instead of running bulky open-source language engines locally, the system works as a clean, asymmetric processor:
1. **The Generative/Extraction Layer (Gemini):** Processes raw textual or auditory submissions from the frontend, maps context, and yields strict, typed data via JSON schemas.
2. **The Predictive Layer (Tabular ML):** Consumes those metrics to scale scores, flag weaknesses, and output analytical calculations to MongoDB.

## System Modules & Execution Blueprints

### 1. Resume Analyzer
- **File Processing:** User uploads a PDF/DOCX. Django reads the document text.
- **Gemini JSON Engine:** The backend runs a Pydantic-mapped structured call instructing Gemini to parse properties into an exact object layout.
- **ML Analytics Integration:**
  - The count of missing keywords and alignment fields are computed.
  - A local Decision Tree Classifier maps the extracted profile attributes against target role requirements to predict basic ATS Match Categories (e.g., Low Match, Moderate Match, Strong Match).

```python
from google import genai
from google.genai import types
from pydantic import BaseModel, Field
from typing import List

class ParsedResumeSchema(BaseModel):
    name: str
    email: str
    skills: List[str]
    experience_years: float
    missing_skills_for_target: List[str]
    grammar_score_out_of_10: int = Field(description="Grammar/professionalism rating")

client = genai.Client()

def extract_resume_data(file_text: str, target_job: str):
    response = client.models.generate_content(
        model='gemini-2.5-flash',
        contents=f"Target Job: {target_job}\nText: {file_text}",
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=ParsedResumeSchema,
            system_instruction="Extract structured profile variables explicitly from raw data."
        ),
    )
    # The return object is natively parseable as a dict or valid schema JSON
    return response.text
```

### 2. AI Question Generator & Interview Engine
- **Generation:** Generates targeted questions matching a chosen metadata payload (Company, Role, Difficulty, Type).
- **Dynamic Selection:** Past metrics from MongoDB are passed into the prompt, using Gemini to adaptively alter the style and depth of the next question block based on the user's historical performance.

### 3. Multimodal Voice Interview
- **Audio Ingestion:** The React frontend captures user audio via standard WebRTC/MediaStream recording APIs and streams blobs to Django.
- **Direct Processing:** Django pipes the raw audio binary directly into the Gemini API. Gemini transcribes the audio, evaluates linguistic clarity, and provides qualitative feedback in a single network pass.

### 4. AI Answer Evaluation & ML Grading Pipeline
This module combines Gemini's semantic insights with local machine learning models for consistent, data-driven scoring.
1. **Linguistic Evaluation:** Gemini reviews the text/transcript and generates raw feature variables based on predefined criteria.
2. **Local Feature Vector Compilation:** Django takes the numeric values from Gemini's JSON response along with system state data (e.g., duration of speech, complexity of target question) to build an array of structured features.
3. **Tabular Machine Learning Computation:** This feature vector is fed directly into a local XGBoost Regressor or Random Forest Regressor to calculate balanced, objective performance scores.

```
[User's Answer Response]
           │
           ▼
┌──────────────────────────────────────┐
│        Gemini 2.5 Flash API          │
│   (Performs Qualitative Review)      │
└──────────┬───────────────────────────┘
           │
           ▼  (Yields Structured Feature Set)
   {
     "semantic_accuracy_metric": 8.5,
     "keyword_density_percentage": 68.0,
     "grammatical_errors": 1,
     "completeness_index": 9
   }
           │
           ▼
┌──────────────────────────────────────┐
│     Local XGBoost/Scikit Model       │
│  (Computes Final Balanced Score)     │
└──────────┬───────────────────────────┘
           │
           ▼
    [MongoDB Update & Dashboard Update]
```

### 5. Skill Gap Analyzer & Recommendation Engine
- **Skill Prioritization:** Uses standard algorithms like KNN or a lightweight Logistic Regression classifier on past evaluations to flag critical skill deficiencies.
- **Content Delivery:** Maps performance results to learning suggestions by querying the `LearningResources` collection using specific keyword fields generated by Gemini.
- **Clustering Matrix:** Runs local K-Means Clustering across student test analytics, enabling the Admin Portal to group students automatically into specific skill brackets (e.g., Excellent Coding / Weak HR).

### 6. Security & Sandboxed Code Execution
- **Backend Security:** Standard DRF authentication handling (JWT with Refresh tokens). MongoEngine enforces custom model validations.
- **The Code Runner:** To safely run languages like Python, Java, and JavaScript for the coding interview engine, execution is split into an isolated container. Django uses a secure task process to pass code submissions into a non-networked, resource-constrained ephemeral Docker Engine sandbox, capture the terminal output against sample test cases, and immediately destroy the runtime container.

## Target Database Architecture (MongoDB Collections)
- **Users / Profiles:** Auth details, token metrics, roles (Admin or Student), and target job parameters.
- **Resumes:** Binary paths, parsed schema outputs, custom ATS score metrics.
- **Interviews:** Master document tracing User_ID, Type, Company_Target, and global timestamps.
- **Answers:** Embedded or referenced documents tracking Question_Text, User_Response (text/audio context), Gemini qualitative scores, and final ML model evaluation metrics.
- **CodingSubmissions:** Code payload, language identifier, test case pass matrices, and AI code review annotations.
- **Analytics_Snapshots:** Aggregated calculation objects engineered for fast loading in dashboard charts (Radar, Line, Pie).

## Recommended Project Folder Structure

To support the vertical-slice development model and maintain isolated tests with independent fixtures, the project is structured as follows:

```text
PrepNest/
├── backend/
│   ├── manage.py
│   ├── prepnest/                # Django project config (settings, routing, wsgi/asgi)
│   │   ├── __init__.py
│   │   ├── settings.py
│   │   ├── urls.py
│   │   ├── wsgi.py
│   │   └── asgi.py
│   ├── apps/                    # Core Django applications
│   │   ├── authentication/      # JWT auth, user registrations, SMTP OTP verification
│   │   │   ├── models.py
│   │   │   ├── views.py
│   │   │   ├── urls.py
│   │   │   └── serializers.py
│   │   ├── resume/              # Resume upload & parsing, Decision Tree ATS match category model
│   │   │   ├── models.py
│   │   │   ├── views.py
│   │   │   ├── urls.py
│   │   │   ├── serializers.py
│   │   │   └── classifier.py    # Local Decision Tree classification logic
│   │   ├── interview/           # Question generation, adaptive metadata selection
│   │   │   ├── models.py
│   │   │   ├── views.py
│   │   │   ├── urls.py
│   │   │   └── helpers.py       # Adaptive prompting & Gemini generator utilities
│   │   ├── evaluation/          # Audio stream handling, answer scoring, ML feature vector & XGBoost grading
│   │   │   ├── models.py
│   │   │   ├── views.py
│   │   │   ├── urls.py
│   │   │   ├── ml_pipeline.py   # Code to compile features and run XGBoost/RF regressors
│   │   │   └── audio_handler.py # Audio file validation & parsing for Gemini API
│   │   ├── analytics/           # Skill Gap Analyzer (KNN/Logistic Regression), Admin K-Means clustering, learning recommendations
│   │   │   ├── models.py
│   │   │   ├── views.py
│   │   │   ├── urls.py
│   │   │   └── models_ml.py     # Local KNN, Logistic Regression, and KMeans algorithms
│   │   └── sandbox/             # Code execution engine
│   │       ├── views.py
│   │       ├── urls.py
│   │       └── runner.py        # Runs submissions against test cases and captures output
│   ├── ml_models/               # Serialized model directories and training scripts
│   │   ├── saved_models/        # Saved model binaries (.pkl, .json, .joblib)
│   │   │   ├── ats_decision_tree.joblib
│   │   │   ├── grading_xgboost.json
│   │   │   ├── skill_gap_knn.joblib
│   │   │   └── cohort_kmeans.joblib
│   │   └── train_scripts/       # Scripts to retrain or fine-tune local models
│   │       ├── train_ats.py
│   │       ├── train_grading.py
│   │       └── train_clustering.py
│   ├── fixtures/                # Seed/fixture data for phase-isolated testing (contracts)
│   │   ├── base_users.json
│   │   ├── sample_resumes.json
│   │   ├── interview_questions.json
│   │   ├── sample_evaluations.json
│   │   └── learning_resources.json
│   ├── core/                    # Common infrastructure & AI contracts
│   │   ├── ai_client.py         # Google GenAI SDK configuration
│   │   ├── schemas.py           # Unified Pydantic models for Gemini I/O contracts (Phase 1)
│   │   └── db_connection.py     # MongoEngine connection setup
│   └── requirements.txt         # Python package dependencies
│
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── index.html
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx
│   │   ├── index.css
│   │   ├── components/          # Reusable component assets
│   │   │   ├── common/          # Layout (Navbar, Sidebar, Footer), Button, Input, Modal, Loader
│   │   │   ├── dashboard/       # Charts (Recharts wraps for Radar, Line, Pie), StatCards
│   │   │   ├── interview/       # AudioRecorder (WebRTC), Timer, CodeEditor
│   │   │   └── resume/          # FileUploader, ATSProgressCircle
│   │   ├── pages/               # Main routes / views
│   │   │   ├── Auth/            # Login, SignUp, OTPVerify
│   │   │   ├── Dashboard/       # Dashboard Home
│   │   │   ├── Resume/          # Resume Analyzer Page
│   │   │   ├── Interview/       # Configuration Setup, Active Chat/Voice/Coding Session
│   │   │   ├── Analytics/       # Detail performance analysis and Learning Path Recommendations
│   │   │   └── Admin/           # Cohort clustering & Admin settings panel
│   │   ├── services/            # Axios API integration clients
│   │   │   ├── api.js           # Base axios client (handles JWT attach/refresh interceptors)
│   │   │   ├── authService.js
│   │   │   ├── resumeService.js
│   │   │   ├── interviewService.js
│   │   │   └── analyticsService.js
│   │   ├── context/             # Global contexts (AuthContext, ThemeContext)
│   │   ├── hooks/               # Custom utility hooks (e.g., useAudioRecorder)
│   │   └── utils/               # Formatters, checkers
│   └── public/
│
├── .gitignore
├── README.md
└── development_plan.md          # Development plan & architectural design
```

---

## Revised Development Plan (Vertical-Slice Phases)

The original layer-based plan (Auth → UI → Gemini pipelines → ML layer → Production) grouped work by *tech layer*, which creates hidden coupling — e.g. the ML layer can't be tested until the Gemini layer already exists. The plan below slices *vertically* instead: each phase is one complete, independently testable feature, built end-to-end (DB → backend → AI/ML → frontend).

**Design rules:**
- Phase 1 is the only shared foundation. Every other phase depends only on Phase 1 — never on each other.
- All Mongo collection schemas and all Pydantic (Gemini I/O) schemas are locked in Phase 1 as contracts.
- Every phase ships with its own seed/fixture data, so it can be built and tested even if the phases that would normally feed it real data aren't done yet.
- A final integration pass (optional Phase 8) is where fixtures get swapped for live inter-phase data flow.

```
┌──────────────────────────────────────────────────────────────────┐
│  Phase 1: Foundation & Contracts                                 │
│  Django + MongoEngine setup · JWT auth w/ SMTP OTP ·              │
│  All Mongo collection schemas · All Pydantic Gemini schemas ·     │
│  Seed/fixture data for every collection · React shell + routing  │
│  ✅ Test: signup, login, token refresh, protected routes          │
│     — no AI, no ML involved                                       │
└─────────────────────────────┬──────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┬─────────────────────┐
        ▼                     ▼                     ▼                     ▼
┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
│ Phase 2:         │  │ Phase 3:         │  │ Phase 4:         │  │ Phase 5:         │
│ Resume Analyzer  │  │ Question         │  │ Text Answer      │  │ Voice Interview  │
│                  │  │ Generator        │  │ Evaluation & ML  │  │                  │
│ Upload → Gemini  │  │ Metadata-driven  │  │ Text answer →    │  │ WebRTC capture → │
│ extraction →     │  │ generation,      │  │ Gemini feature   │  │ direct Gemini    │
│ Decision Tree    │  │ adaptive         │  │ extraction →     │  │ audio processing │
│ ATS classifier → │  │ selection using  │  │ XGBoost/RF       │  │ → transcript +   │
│ save → display   │  │ seeded history   │  │ scoring → save   │  │ qualitative      │
│                  │  │                  │  │                  │  │ feedback         │
│ ✅ Test: upload  │  │ ✅ Test: pick     │  │ ✅ Test: submit     │ ✅ Test: record  │
│ resume, see      │  │ company/role/    │  │ text answer,     │  │ audio, get       │
│ parsed data +    │  │ difficulty, get  │  │ get numeric      │  │ transcript +     │
│ ATS category     │  │ sensible         │  │ score vs         │  │ feedback — no    │
│                  │  │ questions        │  │ feature values   │  │ ML needed here   │
└──────────────────┘  └──────────────────┘  └──────────────────┘  └──────────────────┘
        │                     │                     │                     │
        └─────────────────────┴─────────────────────┴─────────────────────┘
                              │
        ┌─────────────────────┴─────────────────────┐
        ▼                                           ▼
┌──────────────────────────────┐        ┌──────────────────────────────┐
│ Phase 6:                     │        │ Phase 7:                     │
│ Skill Gap Analyzer &         │        │ Code Sandbox & Dashboards    │
│ Admin Clustering             │        │                              │
│                              │        │ Docker-isolated code         │
│ KNN / Logistic Regression on │        │ execution engine +           │
│ seeded evaluation history,   │        │ Analytics_Snapshots          │
│ KMeans clustering, learning  │        │ aggregation for Recharts     │
│ resource recommendations     │        │ dashboards (using seed data  │
│                              │        │ across all collections)      │
│ ✅ Test: seed 20-30 fake     │        │ ✅ Test: submit code, get     │
│ evaluation records, confirm  │        │ sandboxed output vs test     │
│ clustering & recommendations │        │ cases; load dashboard        │
│ look reasonable — no real    │        │ against seed data            │
│ users needed                 │        │                              │
└──────────────────────────────┘        └──────────────────────────────┘

              (Optional) Phase 8: Integration
   Swap fixtures for live inter-phase data flow (e.g. Phase 3's real
   questions feeding Phase 4, Phase 4's real scores feeding Phase 6)
   once all 7 phases are individually verified.
```

### Notes for building this in an agentic IDE (e.g. Antigravity)
- Store the Phase 1 schemas/contracts as a project Rule so every later phase references the same field names instead of inventing slightly different ones.
- Give each phase its own seed-data fixture file up front — this is what makes "no two phases interdependent" actually hold in practice.
- Only wire real data flow between phases in the final integration pass, after all 7 are individually built and tested.
