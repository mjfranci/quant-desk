import uvicorn
import shutil
import os
import json
import base64
import secrets
import httpx
from datetime import datetime
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, UploadFile, File, Form, Request, Response
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, List, Optional
from .config import PORT, HOST, DASHBOARD_USERNAME, DASHBOARD_PASSWORD
from .database import get_connection
from .data_feed import live_feed_manager, load_csv_to_db, resample_candles
from .paper_trader import paper_trading_engine
from .alerts import alert_evaluator
from .backtester import run_single_backtest, run_walk_forward_backtest
from .agent import agent_manager

app = FastAPI(title="Local TradingView Dashboard API")

# Configure CORS for local frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In local dev, allow any origin
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Authentication middleware for remote/local dashboard access
@app.middleware("http")
async def auth_middleware(request: Request, call_next):
    # Only authenticate endpoints starting with /api/ and skip CORS OPTIONS preflights
    if request.url.path.startswith("/api/") and request.method != "OPTIONS":
        if DASHBOARD_USERNAME and DASHBOARD_PASSWORD:
            auth_header = request.headers.get("Authorization")
            if not auth_header or not auth_header.startswith("Basic "):
                response = JSONResponse(
                    content={"detail": "Unauthorized"},
                    status_code=401,
                    headers={"WWW-Authenticate": "Basic"}
                )
                origin = request.headers.get("Origin")
                if origin:
                    response.headers["Access-Control-Allow-Origin"] = origin
                    response.headers["Access-Control-Allow-Credentials"] = "true"
                    response.headers["Access-Control-Allow-Headers"] = "*"
                    response.headers["Access-Control-Allow-Methods"] = "*"
                return response
            try:
                encoded_credentials = auth_header.split(" ")[1]
                decoded = base64.b64decode(encoded_credentials).decode("utf-8")
                username, password = decoded.split(":", 1)
                
                correct_username = secrets.compare_digest(username, DASHBOARD_USERNAME)
                correct_password = secrets.compare_digest(password, DASHBOARD_PASSWORD)
                if not (correct_username and correct_password):
                      raise Exception()
            except Exception:
                response = JSONResponse(
                    content={"detail": "Unauthorized"},
                    status_code=401,
                    headers={"WWW-Authenticate": "Basic"}
                )
                origin = request.headers.get("Origin")
                if origin:
                    response.headers["Access-Control-Allow-Origin"] = origin
                    response.headers["Access-Control-Allow-Credentials"] = "true"
                    response.headers["Access-Control-Allow-Headers"] = "*"
                    response.headers["Access-Control-Allow-Methods"] = "*"
                return response
    return await call_next(request)

# --- Startup & Shutdown ---
@app.on_event("startup")
async def startup_event():
    # Hook engines to live ticker streams
    live_feed_manager.register_callback(paper_trading_engine.on_tick)
    live_feed_manager.register_callback(alert_evaluator.on_tick)
    
    # Start live feed loop
    await live_feed_manager.start()

@app.on_event("shutdown")
def shutdown_event():
    live_feed_manager.running = False

# --- WebSockets ---
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, auth: Optional[str] = None):
    # Perform query parameter authentication if credentials are configured
    if DASHBOARD_USERNAME and DASHBOARD_PASSWORD:
        authenticated = False
        if auth:
            try:
                decoded = base64.b64decode(auth).decode("utf-8")
                username, password = decoded.split(":", 1)
                correct_username = secrets.compare_digest(username, DASHBOARD_USERNAME)
                correct_password = secrets.compare_digest(password, DASHBOARD_PASSWORD)
                if correct_username and correct_password:
                    authenticated = True
            except Exception:
                pass
        if not authenticated:
            await websocket.accept()
            await websocket.send_json({"type": "error", "message": "Unauthorized WebSocket connection"})
            await websocket.close(code=1008)
            return

    await websocket.accept()
    await live_feed_manager.connect_client(websocket)
    try:
        while True:
            # Keep connection alive, listen for client messages (e.g. watchlist subscriptions)
            data = await websocket.receive_text()
            payload = json.loads(data)
            if payload.get("type") == "subscribe":
                symbol = payload.get("symbol")
                if symbol:
                    await live_feed_manager.subscribe_to_symbol(symbol)
    except WebSocketDisconnect:
        live_feed_manager.disconnect_client(websocket)
    except Exception:
        live_feed_manager.disconnect_client(websocket)

# --- API Endpoints ---

# 1. Market Data
class LocalCSVRequest(BaseModel):
    file_path: str
    symbol: str
    timeframe: str

@app.post("/api/market/load_local")
def load_local_csv(req: LocalCSVRequest):
    """Loads a CSV file by absolute local path."""
    if not os.path.exists(req.file_path):
        raise HTTPException(status_code=400, detail="File does not exist on local disk.")
    try:
        rows = load_csv_to_db(req.file_path, req.symbol, req.timeframe)
        return {"status": "success", "inserted_rows": rows, "message": f"Successfully loaded {rows} candles for {req.symbol} ({req.timeframe})"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/market/upload")
async def upload_csv(
    file: UploadFile = File(...),
    symbol: str = Form(...),
    timeframe: str = Form(...)
):
    """Uploads a CSV file via HTTP multipart."""
    # Write temp file
    temp_dir = os.path.join(os.path.dirname(__file__), "temp")
    os.makedirs(temp_dir, exist_ok=True)
    temp_file_path = os.path.join(temp_dir, file.filename)
    
    with open(temp_file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    try:
        rows = load_csv_to_db(temp_file_path, symbol, timeframe)
        os.remove(temp_file_path)
        return {"status": "success", "inserted_rows": rows}
    except Exception as e:
        if os.path.exists(temp_file_path):
            os.remove(temp_file_path)
        raise HTTPException(status_code=500, detail=str(e))

def fetch_candles_from_binance(symbol: str, timeframe: str) -> List[dict]:
    # Map timeframe to Binance intervals
    tf_map = {
        '1m': '1m',
        '5m': '5m',
        '15m': '15m',
        '1h': '1h',
        '4h': '4h',
        '1d': '1d',
        '1D': '1d'
    }
    interval = tf_map.get(timeframe, '1m')
    
    binance_urls = [
        "https://api.binance.com/api/v3/klines",
        "https://api.binance.us/api/v3/klines"
    ]
    
    candles = []
    for base_url in binance_urls:
        try:
            print(f"Attempting to fetch historical candles from: {base_url} for {symbol} ({timeframe})")
            response = httpx.get(
                base_url,
                params={"symbol": symbol.upper(), "interval": interval, "limit": 1000},
                timeout=10.0
            )
            if response.status_code == 200:
                data = response.json()
                for item in data:
                    # Binance open time is item[0] (ms)
                    # Convert to datetime string '%Y-%m-%d %H:%M:%S'
                    dt = datetime.fromtimestamp(item[0] / 1000.0)
                    timestamp_str = dt.strftime('%Y-%m-%d %H:%M:%S')
                    candles.append({
                        "timestamp": timestamp_str,
                        "open": float(item[1]),
                        "high": float(item[2]),
                        "low": float(item[3]),
                        "close": float(item[4]),
                        "volume": float(item[5])
                    })
                print(f"Successfully fetched {len(candles)} candles from {base_url}")
                break
            else:
                print(f"Fetch failed from {base_url} with status {response.status_code}: {response.text}")
        except Exception as e:
            print(f"Failed to fetch candles from {base_url}: {e}")
            
    return candles

def save_candles_to_db(symbol: str, timeframe: str, candles: List[dict]):
    if not candles:
        return
    conn = get_connection()
    cursor = conn.cursor()
    
    candles_data = [
        (symbol.upper(), timeframe, c['timestamp'], c['open'], c['high'], c['low'], c['close'], c['volume'])
        for c in candles
    ]
    
    cursor.executemany("""
    INSERT OR REPLACE INTO candles (symbol, timeframe, timestamp, open, high, low, close, volume)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, candles_data)
    
    conn.commit()
    conn.close()

@app.get("/api/market/candles")
def get_candles(symbol: str, timeframe: str, resample_to: Optional[str] = None):
    """Fetches candles. If DB has no/outdated data, pulls from Binance API and caches them."""
    symbol_upper = symbol.upper()
    
    # 1. Query the database first
    conn = get_connection()
    import pandas as pd
    df = pd.read_sql_query(
        "SELECT timestamp, open, high, low, close, volume FROM candles WHERE symbol = ? AND timeframe = ? ORDER BY timestamp ASC",
        conn, params=(symbol_upper, timeframe)
    )
    conn.close()
    
    # 2. Try to fetch the latest 1000 candles from Binance/Binance.us and store them in DB
    try:
        fetched = fetch_candles_from_binance(symbol_upper, timeframe)
        if fetched:
            save_candles_to_db(symbol_upper, timeframe, fetched)
            # Query the database again to return the full refreshed set
            conn = get_connection()
            df = pd.read_sql_query(
                "SELECT timestamp, open, high, low, close, volume FROM candles WHERE symbol = ? AND timeframe = ? ORDER BY timestamp ASC",
                conn, params=(symbol_upper, timeframe)
            )
            conn.close()
    except Exception as e:
        print(f"Failed to fetch and cache candles from Binance API: {e}")
        
    if df.empty:
        return []
        
    if resample_to and resample_to != timeframe:
        try:
            df = resample_candles(df, resample_to)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Resampling failed: {e}")
            
    return df.to_dict(orient='records')

# 2. Watchlists
class WatchlistUpdateRequest(BaseModel):
    symbols: str

@app.get("/api/watchlist")
def get_watchlist():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, name, symbols FROM watchlists WHERE id = 'default'")
    row = cursor.fetchone()
    conn.close()
    if row:
        return {"id": row['id'], "name": row['name'], "symbols": [s.strip() for s in row['symbols'].split(",") if s.strip()]}
    return {"id": "default", "name": "My Watchlist", "symbols": []}

@app.post("/api/watchlist")
def update_watchlist(req: WatchlistUpdateRequest):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
    INSERT OR REPLACE INTO watchlists (id, name, symbols)
    VALUES ('default', 'My Watchlist', ?)
    """, (req.symbols,))
    conn.commit()
    conn.close()
    
    # Add new symbols to real-time subscription list
    for s in req.symbols.split(","):
        s_clean = s.strip().upper()
        if s_clean:
            live_feed_manager.subscribed_symbols.add(s_clean)
            
    return {"status": "success"}

# 3. Alerts
class AlertCreateRequest(BaseModel):
    symbol: str
    timeframe: str
    condition_type: str
    expression: str

@app.get("/api/alerts")
def get_alerts():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, symbol, timeframe, condition_type, expression, is_triggered, created_at FROM alerts ORDER BY created_at DESC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.post("/api/alerts")
def create_alert(req: AlertCreateRequest):
    # Check alert parameters validation
    res = alert_evaluator.add_alert(req.symbol, req.timeframe, req.condition_type, req.expression)
    live_feed_manager.subscribed_symbols.add(req.symbol.upper())
    return {"status": "success", "alert": res}

@app.delete("/api/alerts/{alert_id}")
def delete_alert(alert_id: str):
    alert_evaluator.delete_alert(alert_id)
    return {"status": "success"}

# 4. Paper Trading
class PaperOrderRequest(BaseModel):
    broker: str
    symbol: str
    side: str # 'buy' or 'sell'
    qty: float
    slippage_pct: Optional[float] = 0.0005

class ResetBrokerRequest(BaseModel):
    broker: str
    balance: Optional[float] = 100000.0

@app.get("/api/paper/portfolio")
def get_paper_portfolio(broker: str):
    return paper_trading_engine.get_portfolio(broker)

@app.post("/api/paper/order")
def execute_paper_order(req: PaperOrderRequest):
    # Ensure symbol is subscribed in live feed
    live_feed_manager.subscribed_symbols.add(req.symbol.upper())
    res = paper_trading_engine.execute_market_order(
        broker=req.broker,
        symbol=req.symbol.upper(),
        side=req.side.lower(),
        qty=req.qty,
        slippage_pct=req.slippage_pct
    )
    if res.get("status") == "error":
        raise HTTPException(status_code=400, detail=res["message"])
    return res

@app.post("/api/paper/reset")
def reset_paper_broker(req: ResetBrokerRequest):
    return paper_trading_engine.reset_broker(req.broker, req.balance)

# 5. Backtesting & Walk-Forward
class BacktestRequest(BaseModel):
    symbol: str
    timeframe: str
    strategy: str
    params: dict
    broker: str
    slippage_pct: float
    initial_balance: float

class WFOBacktestRequest(BaseModel):
    symbol: str
    timeframe: str
    strategy: str
    param_grid: dict
    broker: str
    slippage_pct: float
    initial_balance: float
    num_splits: int
    train_ratio: float
    anchored: bool

@app.post("/api/backtest/run")
def run_backtest(req: BacktestRequest):
    conn = get_connection()
    import pandas as pd
    df = pd.read_sql_query(
        "SELECT timestamp, open, high, low, close, volume FROM candles WHERE symbol = ? AND timeframe = ? ORDER BY timestamp ASC",
        conn, params=(req.symbol, req.timeframe)
    )
    conn.close()
    
    if df.empty:
        raise HTTPException(status_code=400, detail=f"No data for {req.symbol} ({req.timeframe}) in database. Please upload CSV first.")
        
    try:
        return run_single_backtest(
            df=df,
            strategy=req.strategy,
            params=req.params,
            initial_balance=req.initial_balance,
            broker=req.broker,
            slippage_pct=req.slippage_pct
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/backtest/run_wfo")
def run_wfo_backtest(req: WFOBacktestRequest):
    conn = get_connection()
    import pandas as pd
    df = pd.read_sql_query(
        "SELECT timestamp, open, high, low, close, volume FROM candles WHERE symbol = ? AND timeframe = ? ORDER BY timestamp ASC",
        conn, params=(req.symbol, req.timeframe)
    )
    conn.close()
    
    if df.empty:
        raise HTTPException(status_code=400, detail=f"No data for {req.symbol} ({req.timeframe}) in database. Please upload CSV first.")
        
    try:
        return run_walk_forward_backtest(
            df=df,
            strategy=req.strategy,
            param_grid=req.param_grid,
            initial_balance=req.initial_balance,
            broker=req.broker,
            slippage_pct=req.slippage_pct,
            num_splits=req.num_splits,
            train_ratio=req.train_ratio,
            anchored=req.anchored
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# 6. AI Agent Sessions
class AgentSessionCreate(BaseModel):
    title: str
    model: str
    project_id: Optional[str] = None

class AgentQueryRequest(BaseModel):
    prompt: str

class AgentProjectBindRequest(BaseModel):
    project_id: Optional[str] = None

@app.get("/api/agent/sessions")
def list_agent_sessions():
    return agent_manager.list_sessions()

@app.get("/api/agent/projects")
def list_agent_projects():
    return agent_manager.list_projects()


@app.post("/api/agent/sessions")
def create_agent_session(req: AgentSessionCreate):
    sess_id = agent_manager.create_session(req.title, req.model, req.project_id)
    return {"session_id": sess_id, "title": req.title, "project_id": req.project_id}

@app.post("/api/agent/sessions/{session_id}/project")
def set_session_project(session_id: str, req: AgentProjectBindRequest):
    """Bind a session to a quant project. Clears the binding if project_id is null."""
    agent_manager.set_session_project(session_id, req.project_id)
    return {"status": "success", "session_id": session_id, "project_id": req.project_id}

@app.delete("/api/agent/sessions/{session_id}")
def delete_agent_session(session_id: str):
    agent_manager.delete_session(session_id)
    return {"status": "success"}

@app.get("/api/agent/sessions/{session_id}/messages")
def get_agent_messages(session_id: str):
    return agent_manager.get_messages(session_id)

@app.post("/api/agent/sessions/{session_id}/query")
async def query_agent_session(session_id: str, req: AgentQueryRequest):
    response = await agent_manager.query_agent(session_id, req.prompt)
    return {"response": response}


# --- Server Runner ---
def start_server():
    uvicorn.run("backend.main:app", host=HOST, port=PORT, reload=True)

if __name__ == "__main__":
    start_server()
