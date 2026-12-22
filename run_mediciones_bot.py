"""Launcher for the voice-narrated Mediciones Telegram Bot."""

from pathlib import Path
import sys

BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from mediciones_bot.bot import main

if __name__ == "__main__":
    main()
