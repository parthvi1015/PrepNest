"""
Google GenAI SDK client setup.
Re-reads GOOGLE_API_KEY dynamically so .env updates take immediate effect.
"""
import os
from dotenv import load_dotenv
from google import genai
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def get_genai_client() -> genai.Client:
    """Return a Google GenAI client initialized with the current environment key."""
    # Force reload .env to catch updated keys immediately
    load_dotenv(BASE_DIR / '.env', override=True)
    api_key = os.getenv('GOOGLE_API_KEY')
    if not api_key:
        raise RuntimeError(
            "GOOGLE_API_KEY is not set. Add it to your .env file."
        )
    return genai.Client(api_key=api_key)
