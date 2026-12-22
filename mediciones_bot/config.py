"""Central configuration for the Mediciones Telegram Bot."""

import logging
import os
from pathlib import Path
from typing import Set
from dotenv import load_dotenv

BASE_DIR: Path = Path(__file__).resolve().parent
ROOT_DIR: Path = BASE_DIR.parent

load_dotenv(BASE_DIR / ".env")
load_dotenv(ROOT_DIR / ".env")

BOT_TOKEN: str = os.getenv("TELEGRAM_MEDICIONES_BOT_TOKEN", "").strip()
GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL: str = os.getenv("MEDICIONES_GEMINI_MODEL", "gemini-2.5-flash").strip()

# Optional 2-step Whisper + DeepSeek pipeline
WHISPER_API_KEY: str = os.getenv("WHISPER_API_KEY", "").strip() or os.getenv("GROQ_API_KEY", "").strip() or os.getenv("OPENAI_API_KEY", "").strip()
WHISPER_API_URL: str = os.getenv("WHISPER_API_URL", "https://api.groq.com/openai/v1/audio/transcriptions").strip()
WHISPER_MODEL: str = os.getenv("WHISPER_MODEL", "whisper-large-v3-turbo").strip()
DEEPSEEK_API_KEY: str = os.getenv("DEEPSEEK_API_KEY", "").strip()
DEEPSEEK_API_URL: str = os.getenv("DEEPSEEK_API_URL", "https://api.deepseek.com/v1/chat/completions").strip()
DEEPSEEK_MODEL: str = os.getenv("DEEPSEEK_MODEL", "deepseek-chat").strip()
VOICE_PROVIDER: str = os.getenv("MEDICIONES_VOICE_PROVIDER", "auto").strip().lower()

DATA_DIR: Path = BASE_DIR / "data"
AUDIO_DIR: Path = DATA_DIR / "audio"
EXPORTS_DIR: Path = DATA_DIR / "exports"
UPLOADS_DIR: Path = DATA_DIR / "uploads"
TEMPLATES_DIR: Path = BASE_DIR / "templates"
DB_PATH: Path = DATA_DIR / "mediciones.db"
BASE_TEMPLATE_PATH: Path = TEMPLATES_DIR / "plantilla_oficial_valuacion_mediciones.xlsx"

for _folder in (DATA_DIR, AUDIO_DIR, EXPORTS_DIR, UPLOADS_DIR, TEMPLATES_DIR):
    _folder.mkdir(parents=True, exist_ok=True)


def _parse_authorized_users(raw: str) -> Set[int]:
    ids: Set[int] = set()
    for part in (raw or "").split(","):
        tok = part.strip()
        if tok.isdigit():
            ids.add(int(tok))
    return ids


AUTHORIZED_USER_IDS: Set[int] = _parse_authorized_users(os.getenv("MEDICIONES_AUTHORIZED_USER_IDS", ""))
ADMIN_USER_IDS: Set[int] = _parse_authorized_users(os.getenv("MEDICIONES_ADMIN_USER_IDS", ""))

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-7s | %(name)s:%(lineno)d - %(message)s",
)
logger = logging.getLogger("mediciones_bot")
