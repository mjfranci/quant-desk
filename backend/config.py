import os
from dotenv import load_dotenv

# Load env variables from .env if present
load_dotenv()

ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")
DISCORD_WEBHOOK_URL = os.getenv("DISCORD_WEBHOOK_URL", "")
DATABASE_PATH = os.getenv("DATABASE_PATH", "local_dashboard.db")
PORT = int(os.getenv("PORT", 8000))
HOST = os.getenv("HOST", "0.0.0.0")
DASHBOARD_USERNAME = os.getenv("DASHBOARD_USERNAME", "admin")
DASHBOARD_PASSWORD = os.getenv("DASHBOARD_PASSWORD", "admin")


# Workspace root directory path (useful for agent codebase inspection)
WORKSPACE_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

# Quant workspace path -- expects a quant/ folder at the dashboard root
QUANT_WORKSPACE_PATH = os.path.join(WORKSPACE_ROOT, "quant")
