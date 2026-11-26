"""Vercel FastAPI entrypoint for the DropGuard app and built Vite frontend."""

from pathlib import Path
import sys

PROJECT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = PROJECT_DIR / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.main import app

# This is only used by Vercel. Local development continues to serve Vite on
# port 5173 and proxies /api to the separate FastAPI dev process on port 8000.
app.frontend(
    "/",
    directory=str(PROJECT_DIR / "frontend" / "dist"),
    fallback="index.html",
)
