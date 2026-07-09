"""
Google GenAI SDK client singleton.
Configured here; used from Phase 2 onward.
"""
import os
from google import genai

_client = None


def get_genai_client() -> genai.Client:
    """Return a singleton Google GenAI client."""
    global _client
    if _client is None:
        api_key = os.getenv('GOOGLE_API_KEY')
        if not api_key:
            raise RuntimeError(
                "GOOGLE_API_KEY is not set. Add it to your .env file."
            )
        _client = genai.Client(api_key=api_key)
    return _client
