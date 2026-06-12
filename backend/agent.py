import os
import json
import uuid
import anthropic
import pandas as pd
from typing import List, Dict, Any, Optional
from .config import ANTHROPIC_API_KEY, WORKSPACE_ROOT, QUANT_WORKSPACE_PATH
from .database import get_connection
from .backtester import run_single_backtest, run_walk_forward_backtest

_FALLBACK_SYSTEM = (
    "You are an AI Trading Strategy Developer and Financial Analyst. "
    "You run inside a local trading dashboard. "
    "You can list workspace files, read workspace code, and run backtests."
)

class StrategyAgentManager:
    """Manages chat sessions and executes Claude calls with access to workspace tools."""
    def __init__(self):
        self._client = None

    @property
    def client(self):
        if not self._client and ANTHROPIC_API_KEY:
            self._client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY)
        return self._client

    # --- System Prompt ---

    def _read_quant_file(self, relative_path: str) -> str | None:
        """Read a file from the quant workspace. Returns None if missing."""
        safe = relative_path.replace("..", "").strip("/\\")
        full = os.path.join(QUANT_WORKSPACE_PATH, safe)
        if not os.path.isfile(full):
            return None
        with open(full, "r", encoding="utf-8", errors="ignore") as f:
            return f.read()

    def _build_system_prompt(self, project_id: str | None = None) -> str:
        """Build a dynamic system prompt from the quant workspace files."""
        if not os.path.isdir(QUANT_WORKSPACE_PATH):
            return _FALLBACK_SYSTEM

        parts = []

        coach = self._read_quant_file("agent-identity/coach-identity.md")
        if coach:
            parts.append(coach)

        claude_md = self._read_quant_file("CLAUDE.md")
        if claude_md:
            parts.append(claude_md)

        if project_id:
            brief = self._read_quant_file(f"projects/active/{project_id}/brief.md")
            if brief:
                parts.append(f"## Active Project\n\n{brief}")

        roles_dir = os.path.join(QUANT_WORKSPACE_PATH, "roles")
        if os.path.isdir(roles_dir):
            role_names = sorted(f.replace(".md", "") for f in os.listdir(roles_dir) if f.endswith(".md"))
            parts.append(
                "## Available Roles\n\n"
                + ", ".join(role_names)
                + "\n\nTo invoke a role, use the read_quant_workspace_file tool to load its file from roles/ "
                "before responding. The user may invoke a role by name at any time."
            )

        if not parts:
            return _FALLBACK_SYSTEM

        parts.append(
            "## Tools Available\n\n"
            "- `list_workspace_files` / `read_workspace_file` — dashboard source code\n"
            "- `read_quant_workspace_file` — load quant workspace files (roles, stage CONTEXT, project files)\n"
            "- `get_project_registry` — read the active project registry\n"
            "- `run_backtest_engine` — execute a backtest on loaded candle data"
        )

        return "\n\n---\n\n".join(parts)

    # --- Session Management ---

    def create_session(self, title: str, model: str = "claude-3-5-sonnet-latest", project_id: str | None = None) -> str:
        session_id = str(uuid.uuid4())[:8]
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("""
        INSERT INTO agent_sessions (session_id, title, model, created_at, project_id)
        VALUES (?, ?, ?, ?, ?)
        """, (session_id, title, model, pd.Timestamp.now().strftime('%Y-%m-%d %H:%M:%S'), project_id))
        conn.commit()
        conn.close()
        return session_id

    def set_session_project(self, session_id: str, project_id: str | None):
        """Bind a session to a quant project. Pass None to clear the binding."""
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("UPDATE agent_sessions SET project_id = ? WHERE session_id = ?", (project_id, session_id))
        conn.commit()
        conn.close()

    def list_sessions(self) -> list:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT session_id, title, model, created_at, project_id FROM agent_sessions ORDER BY created_at DESC")
        rows = cursor.fetchall()
        conn.close()
        return [dict(r) for r in rows]

    def list_projects(self) -> list:
        registry_path = os.path.join(QUANT_WORKSPACE_PATH, "projects", "active", "registry.json")
        if not os.path.isfile(registry_path):
            return []
        try:
            with open(registry_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data.get("projects", [])
        except Exception:
            return []

    def delete_session(self, session_id: str):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM agent_sessions WHERE session_id = ?", (session_id,))
        cursor.execute("DELETE FROM agent_messages WHERE session_id = ?", (session_id,))
        conn.commit()
        conn.close()

    def get_messages(self, session_id: str) -> list:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT message_id, role, content, timestamp FROM agent_messages WHERE session_id = ? ORDER BY timestamp ASC", (session_id,))
        rows = cursor.fetchall()
        conn.close()
        return [dict(r) for r in rows]

    def save_message(self, session_id: str, role: str, content: str):
        conn = get_connection()
        cursor = conn.cursor()
        message_id = str(uuid.uuid4())[:8]
        cursor.execute("""
        INSERT INTO agent_messages (message_id, session_id, role, content, timestamp)
        VALUES (?, ?, ?, ?, ?)
        """, (message_id, session_id, role, content, pd.Timestamp.now().strftime('%Y-%m-%d %H:%M:%S')))
        conn.commit()
        conn.close()

    # --- Tool Definitions ---

    def _tool_definitions(self) -> list:
        return [
            {
                "name": "list_workspace_files",
                "description": "Lists all source code files in the dashboard backend and frontend directories.",
                "input_schema": {"type": "object", "properties": {}}
            },
            {
                "name": "read_workspace_file",
                "description": "Reads the contents of a dashboard source file (backend or frontend code).",
                "input_schema": {
                    "type": "object",
                    "properties": {
                        "relative_path": {
                            "type": "string",
                            "description": "Path relative to the dashboard root (e.g. 'backend/agent.py')."
                        }
                    },
                    "required": ["relative_path"]
                }
            },
            {
                "name": "read_quant_workspace_file",
                "description": (
                    "Reads a file from the quant workspace (roles, stage CONTEXT files, project briefs, "
                    "research reports, artifacts, references). Use this to load role definitions when the "
                    "user invokes a role, or to load project context files."
                ),
                "input_schema": {
                    "type": "object",
                    "properties": {
                        "relative_path": {
                            "type": "string",
                            "description": (
                                "Path relative to the quant workspace root. "
                                "Examples: 'roles/technical-analyst.md', "
                                "'projects/active/aapl-momentum-2026-06-07/brief.md', "
                                "'stages/02-intelligence/CONTEXT.md'"
                            )
                        }
                    },
                    "required": ["relative_path"]
                }
            },
            {
                "name": "get_project_registry",
                "description": "Returns the current quant project registry: all active projects, their stage, mode (active/autonomous), and config.",
                "input_schema": {"type": "object", "properties": {}}
            },
            {
                "name": "run_backtest_engine",
                "description": "Executes a backtest on loaded candle data for a given strategy and parameter config.",
                "input_schema": {
                    "type": "object",
                    "properties": {
                        "symbol": {"type": "string"},
                        "timeframe": {"type": "string"},
                        "strategy": {"type": "string", "enum": ["sma_crossover", "rsi_mean_reversion", "macd_trend"]},
                        "params": {"type": "object"},
                        "broker": {"type": "string", "default": "Binance"},
                        "slippage_pct": {"type": "number", "default": 0.0005}
                    },
                    "required": ["symbol", "timeframe", "strategy", "params"]
                }
            }
        ]

    # --- Tool Execution ---

    def _execute_tool(self, tool_name: str, tool_input: dict) -> str:
        try:
            if tool_name == "list_workspace_files":
                file_list = []
                for root, dirs, files in os.walk(WORKSPACE_ROOT):
                    dirs[:] = [d for d in dirs if d not in ('node_modules', '.git', '__pycache__', 'dist', 'build', 'quant')]
                    for file in files:
                        rel_path = os.path.relpath(os.path.join(root, file), WORKSPACE_ROOT)
                        file_list.append(rel_path)
                return json.dumps({"files": sorted(file_list)})

            elif tool_name == "read_workspace_file":
                rel_path = tool_input.get("relative_path", "")
                safe = rel_path.replace("..", "").strip("/\\")
                full = os.path.join(WORKSPACE_ROOT, safe)
                if not os.path.isfile(full):
                    return json.dumps({"error": f"{rel_path} does not exist or is a directory."})
                with open(full, 'r', encoding='utf-8', errors='ignore') as f:
                    return json.dumps({"relative_path": rel_path, "content": f.read()})

            elif tool_name == "read_quant_workspace_file":
                rel_path = tool_input.get("relative_path", "")
                content = self._read_quant_file(rel_path)
                if content is None:
                    return json.dumps({"error": f"quant/{rel_path} does not exist."})
                return json.dumps({"relative_path": rel_path, "content": content})

            elif tool_name == "get_project_registry":
                registry_path = os.path.join(QUANT_WORKSPACE_PATH, "projects", "active", "registry.json")
                if not os.path.isfile(registry_path):
                    return json.dumps({"error": "registry.json not found. Has the quant workspace been set up?"})
                with open(registry_path, 'r', encoding='utf-8') as f:
                    return f.read()

            elif tool_name == "run_backtest_engine":
                symbol = tool_input['symbol']
                timeframe = tool_input['timeframe']
                strategy = tool_input['strategy']
                params = tool_input['params']
                broker = tool_input.get('broker', 'Binance')
                slippage = tool_input.get('slippage_pct', 0.0005)
                conn = get_connection()
                df = pd.read_sql_query(
                    "SELECT timestamp, open, high, low, close, volume FROM candles WHERE symbol = ? AND timeframe = ? ORDER BY timestamp ASC",
                    conn, params=(symbol, timeframe)
                )
                conn.close()
                if df.empty:
                    return json.dumps({"error": f"No candle data for {symbol} ({timeframe}). Upload a CSV first."})
                res = run_single_backtest(df, strategy, params, broker=broker, slippage_pct=slippage)
                return json.dumps({
                    "total_return_pct": res["total_return"],
                    "sharpe_ratio": res["sharpe_ratio"],
                    "max_drawdown_pct": res["max_drawdown"],
                    "win_rate_pct": res["win_rate"],
                    "trade_count": len(res["trades"]),
                    "sample_trades": res["trades"][:5]
                })

        except Exception as e:
            return json.dumps({"error": str(e)})
        return json.dumps({"error": f"Unknown tool: {tool_name}"})

    # --- Agent Query Loop ---

    async def query_agent(self, session_id: str, prompt: str) -> str:
        if not ANTHROPIC_API_KEY:
            return "**Anthropic API key not set.** Add ANTHROPIC_API_KEY to backend/.env."

        # Fetch session config and project binding
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT model, project_id FROM agent_sessions WHERE session_id = ?", (session_id,))
        sess = cursor.fetchone()
        conn.close()

        model = sess['model'] if sess else "claude-3-5-sonnet-latest"
        project_id = sess['project_id'] if sess else None

        self.save_message(session_id, "user", prompt)

        history = self.get_messages(session_id)
        claude_messages = [{"role": m["role"], "content": m["content"]} for m in history]

        system_prompt = self._build_system_prompt(project_id)

        response_text = ""
        try:
            response = self.client.messages.create(
                model=model,
                max_tokens=4000,
                system=system_prompt,
                messages=claude_messages,
                tools=self._tool_definitions()
            )

            while response.stop_reason == "tool_use":
                claude_messages.append({"role": "assistant", "content": response.content})
                tool_outputs = []
                for block in response.content:
                    if block.type == "tool_use":
                        output = self._execute_tool(block.name, block.input)
                        tool_outputs.append({
                            "type": "tool_result",
                            "tool_use_id": block.id,
                            "content": output
                        })
                claude_messages.append({"role": "user", "content": tool_outputs})
                response = self.client.messages.create(
                    model=model,
                    max_tokens=4000,
                    system=system_prompt,
                    messages=claude_messages,
                    tools=self._tool_definitions()
                )

            for block in response.content:
                if block.type == "text":
                    response_text += block.text

            if not response_text:
                response_text = "Done."

            self.save_message(session_id, "assistant", response_text)

        except Exception as e:
            response_text = f"Error calling Claude: {str(e)}"
            self.save_message(session_id, "assistant", response_text)

        return response_text


# Global instance
agent_manager = StrategyAgentManager()
