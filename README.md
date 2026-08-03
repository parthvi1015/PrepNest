# 🪺 PrepNest - AI-Powered Mock Interview & Career Assessment Platform
**PrepNest** is an intelligent, end-to-end placement and interview preparation web application designed to help job seekers, students, and software engineers prepare for technical and behavioral interviews. 
By combining **Google Gemini AI (LLM)** with **custom Machine Learning models (Scikit-Learn & XGBoost)**, PrepNest delivers real-time AI-driven interview practice, resume ATS parsing, instant feedback, interactive code execution, and dynamic performance analytics.
---
## ✨ Features
- 🎯 **AI Mock Interviews**: Practice interviews in **Text**, **Audio/Speech**, or **Coding Sandbox** formats tailored to specific target job roles and companies.
- 💻 **Interactive Coding Sandbox**: Integrated code editor with live syntax support, custom test cases, and AI-assisted code evaluation.
- 📄 **Resume ATS Analyzer**: Upload PDF/DOCX resumes to receive an instant ATS score breakdown, missing keywords analysis, and actionable improvement recommendations.
- 📊 **Hybrid AI + Tabular ML Grading**: Qualitatively evaluates candidate responses with Google Gemini AI and scores technical metrics using ML algorithms (Random Forest, XGBoost).
- 📈 **Performance Dashboard**: Track progress over time, view skill breakdown charts, and access personalized learning resources.
- 🔒 **Secure User Authentication**: Complete JWT-based auth with OTP email verification support.
---
## 🛠️ Tech Stack
### Frontend
- **Framework**: React (Vite)
- **Styling**: Tailwind CSS (v4)
- **State & Routing**: React Router v7
- **Charts & Data Viz**: Recharts
- **HTTP Client**: Axios
### Backend & AI/ML Layer
- **Framework**: Python 3.10+, Django 5 REST Framework (DRF)
- **Database**: MongoDB (via MongoEngine)
- **Generative AI**: Google GenAI SDK (`google-genai` / Gemini 2.5)
- **Machine Learning**: Scikit-Learn, XGBoost, Pandas, NumPy
- **Document Extractors**: PyPDF2, python-docx
- **Authentication**: PyJWT (JSON Web Tokens) with OTP validation
---
## 🔑 How to Get a Google Gemini API Key from Google AI Studio
PrepNest relies on Google Gemini AI for qualitative answer evaluation, resume parsing, and interview question generation. Follow these steps to generate a free API key:
### Step-by-Step Guide:
1. **Navigate to Google AI Studio**
   - Go to [aistudio.google.com](https://aistudio.google.com/).
2. **Sign In**
   - Sign in using your Google account.
3. **Open the API Key Section**
   - Click on the **"Get API key"** button in the top left navigation menu or header banner.
4. **Create a New Key**
   - Click **"Create API key"**.
   - Select **"Create API key in new project"** (or choose an existing Google Cloud project if you have one).
5. **Copy Your Key**
   - Copy the generated API Key string (starts with `AIzaSy...`).
6. **Add to Project Configuration**
   - Paste this key into your `backend/.env` file:
     ```env
     GOOGLE_API_KEY=your_copied_api_key_here
     ```
> ⚠️ **Note**: Keep your API key private! Do not commit your `.env` file to public version control repositories.
---
## 🚀 Setup & Installation Guide
### Prerequisites
Before you start, ensure you have installed:
- **Node.js** (v18.0 or later) & **npm**
- **Python** (v3.10 or later) & **pip**
- **MongoDB** running locally on default port `27017` (or a MongoDB Atlas connection string)
---
### 1. Clone the Repository
```bash
git clone https://github.com/PiyushJT/PrepNest.git
cd PrepNest
```
---
### 2. Backend Setup (Django & MongoDB)
1. **Navigate to the backend directory**:
   ```bash
   cd backend
   ```
2. **Create and activate a Python virtual environment**:
   - **macOS/Linux**:
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```
   - **Windows**:
     ```cmd
     python -m venv .venv
     .venv\Scripts\activate
     ```
3. **Install backend dependencies**:
   ```bash
   pip install -r requirements.txt
   ```
4. **Configure Environment Variables**:
   - Copy `.env.example` to create `.env`:
     ```bash
     cp .env.example .env
     ```
   - Open `.env` and fill in your details:
     ```env
     SECRET_KEY=your-super-secret-django-key-here
     DEBUG=True
     # MongoDB Configuration
     MONGO_URI=mongodb://localhost:27017
     MONGO_DB_NAME=prepnest
     # Google Gemini API
     GOOGLE_API_KEY=your-gemini-api-key-here
     # Email / SMTP Configuration (Optional for OTP verification)
     EMAIL_HOST=smtp.gmail.com
     EMAIL_PORT=587
     EMAIL_HOST_USER=your-email@gmail.com
     EMAIL_HOST_PASSWORD=your-app-password
     DEFAULT_FROM_EMAIL=PrepNest <your-email@gmail.com>
     # CORS
     FRONTEND_URL=http://localhost:5173
     ```
5. **Seed the Database with Sample Data**:
   Populate MongoDB with default users, mock questions, sample resumes, and learning resources:
   ```bash
   python manage.py seed_db
   ```
   *(Optional)* To reset and clear existing collections before seeding:
   ```bash
   python manage.py seed_db --clear
   ```
6. **Start the Django Development Server**:
   ```bash
   python manage.py runserver
   ```
   The backend API will run at: `http://127.0.0.1:8000`
---
### 3. Frontend Setup (React & Vite)
1. **Open a new terminal and navigate to the frontend directory**:
   ```bash
   cd frontend
   ```
2. **Install frontend dependencies**:
   ```bash
   npm install
   ```
3. **Start the Vite Development Server**:
   ```bash
   npm run dev
   ```
   The application UI will run at: `http://localhost:5173`
---
## 👥 Demo / Seed Credentials
After running `python manage.py seed_db`, you can log in using any of the following pre-configured test accounts:
| Role | Email | Default Password | Target Role |
| :--- | :--- | :--- | :--- |
| **Student** | `alice@example.com` | `Password@123` | Software Engineer (Google) |
| **Student** | `bob@example.com` | `Password@123` | Data Scientist (Amazon) |
| **Student** | `carol@example.com` | `Password@123` | Frontend Developer (Meta) |
| **Admin** | `admin@prepnest.com` | `Admin@SecurePass1` | System Admin |
---
## 📁 Repository Directory Structure
```text
PrepNest/
├── backend/
│   ├── apps/
│   │   ├── analytics/       # Performance metrics & learning resources
│   │   ├── authentication/  # User models, JWT auth & OTP verification
│   │   ├── evaluation/      # Gemini AI qualitative & ML quantitative scoring
│   │   ├── interview/       # Question generation & interview session management
│   │   ├── resume/          # Resume upload, parsing & ATS evaluation
│   │   └── sandbox/         # Code execution & test-case runner
│   ├── core/                # Core settings, database connectors & seed commands
│   ├── fixtures/            # Seed data JSON files
│   ├── prepnest/            # Main Django project settings & root URLs
│   ├── .env.example         # Template for environment variables
│   ├── manage.py            # Django CLI script
│   └── requirements.txt     # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── assets/          # Static assets and images
│   │   ├── components/      # Shared React UI components
│   │   ├── pages/           # Application views (Dashboard, Interview, Resume, etc.)
│   │   ├── services/        # Axios API integration services
│   │   └── App.jsx          # Main App entry & Routing
│   ├── package.json         # Node dependencies & scripts
│   └── vite.config.js       # Vite build configuration
├── development_plan.md      # Architecture & system design document
└── README.md                # Project documentation & setup guide
```
---
## 🧪 Troubleshooting & Tips
- **MongoDB Connection Error**: Ensure MongoDB service is started (`mongod` or via Docker / MongoDB Compass).
- **Gemini API Key Errors**: Verify that your key is valid and pasted correctly without extra quotes or spaces in `backend/.env`.
- **CORS Errors**: Check `FRONTEND_URL` in `backend/.env` matches the port where your frontend Vite server is running (`http://localhost:5173`).
---
## 📜 License
This project is created for academic and educational purposes.
