"""
Google GenAI SDK client setup with multi-key rotation fallback.
Supports GOOGLE_API_KEYS (comma-separated list) or single GOOGLE_API_KEY.
Automatically rotates keys on HTTP 429 / Rate Limit errors.
"""
import os
import logging
from typing import List, Any
from dotenv import load_dotenv
from google import genai
from pathlib import Path

logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent.parent

# Module-level variable to store current key rotation index
_key_index = 0


class GeminiRateLimitError(Exception):
    """Raised when all Gemini API keys are rate limited or exhausted."""
    pass


def _load_api_keys() -> List[str]:
    """
    Reload environment and fetch all available Google Gemini API keys.
    Supports GOOGLE_API_KEYS (comma-separated) or fallback GOOGLE_API_KEY.
    """
    load_dotenv(BASE_DIR / '.env', override=True)
    raw_keys = os.getenv('GOOGLE_API_KEYS') or os.getenv('GOOGLE_API_KEY') or ''
    keys = [k.strip() for k in raw_keys.split(',') if k.strip()]
    if not keys:
        raise RuntimeError(
            "GOOGLE_API_KEYS is not set. Add comma-separated keys to your .env file."
        )
    return keys


def get_genai_client() -> genai.Client:
    """Return a Google GenAI client initialized with the current environment key."""
    keys = _load_api_keys()
    global _key_index
    current_key = keys[_key_index % len(keys)]
    return genai.Client(api_key=current_key)


def _is_rate_limit_error(e: Exception) -> bool:
    """Check if an exception indicates a rate limit / 429 status."""
    err_str = str(e).lower()
    return (
        '429' in err_str or
        'resource_exhausted' in err_str or
        'resource exhausted' in err_str or
        'rate' in err_str or
        'quota' in err_str
    )


def call_gemini(model: str, contents: Any, config: Any = None) -> Any:
    """
    Call Gemini generate_content with automatic key rotation on 429 errors.
    Cycles through all configured keys once. If all keys fail, raises GeminiRateLimitError.
    """
    keys = _load_api_keys()
    num_keys = len(keys)
    global _key_index

    start_index = _key_index

    for attempt in range(num_keys):
        current_idx = (start_index + attempt) % num_keys
        api_key = keys[current_idx]
        client = genai.Client(api_key=api_key)

        try:
            response = client.models.generate_content(
                model=model,
                contents=contents,
                config=config
            )
            # Update global index to the key that succeeded
            _key_index = current_idx
            return response
        except Exception as e:
            if _is_rate_limit_error(e):
                logger.warning(
                    f"Gemini API Key #{current_idx + 1} rate limited ({e}). "
                    f"Attempting next key ({attempt + 1}/{num_keys})."
                )
                continue
            # Raise non-rate-limit errors immediately
            raise

    # All keys in full cycle were exhausted
    _key_index = (start_index + 1) % num_keys
    logger.error("All configured Gemini API keys have been rate limited.")
    raise GeminiRateLimitError(
        "All Gemini API keys are rate limited. Please try again later."
    )
