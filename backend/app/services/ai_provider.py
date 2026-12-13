from typing import Optional
from google import genai

from app.core.config import settings


def is_gemini_configured() -> bool:
    """Return True if a non-empty GEMINI_API_KEY is configured."""
    return bool(settings.GEMINI_API_KEY and settings.GEMINI_API_KEY.strip())


def generate_llm_response(system_instruction: str, prompt: str) -> Optional[str]:
    """
    Call Gemini API using the official google-genai SDK if GEMINI_API_KEY is set.
    Returns None if no API key is configured or if the call fails, allowing graceful fallback.
    """
    if not is_gemini_configured():
        return None
    try:
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=f"{system_instruction}\n\nUser Request:\n{prompt}",
        )
        return response.text
    except Exception:
        return None
