import sqlite3
import os
import json
from datetime import datetime
from .config import DATABASE_PATH

def get_connection():
    """Get a thread-safe connection to the SQLite database."""
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Initialize SQLite database schemas."""
    conn = get_connection()
    cursor = conn.cursor()
    
    # 1. Candles table (Historical price series)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS candles (
        symbol TEXT,
        timeframe TEXT,
        timestamp TEXT,
        open REAL,
        high REAL,
        low REAL,
        close REAL,
        volume REAL,
        PRIMARY KEY (symbol, timeframe, timestamp)
    )
    """)
    
    # 2. Watchlists table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS watchlists (
        id TEXT PRIMARY KEY,
        name TEXT UNIQUE,
        symbols TEXT -- Comma-separated symbols
    )
    """)
    
    # 3. Alerts table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS alerts (
        id TEXT PRIMARY KEY,
        symbol TEXT,
        timeframe TEXT,
        condition_type TEXT, -- 'price' or 'indicator'
        expression TEXT,     -- e.g., 'price > 72000' or 'RSI(14) > 70'
        is_triggered INTEGER DEFAULT 0,
        created_at TEXT
    )
    """)
    
    # 4. Paper Positions table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS paper_positions (
        symbol TEXT PRIMARY KEY,
        side TEXT,           -- 'buy' or 'sell'
        qty REAL,
        entry_price REAL,
        broker TEXT,
        updated_at TEXT
    )
    """)
    
    # 5. Paper Orders table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS paper_orders (
        order_id TEXT PRIMARY KEY,
        symbol TEXT,
        side TEXT,
        qty REAL,
        price REAL,
        execution_price REAL,
        fee_paid REAL,
        slippage REAL,
        broker TEXT,
        status TEXT,         -- 'pending', 'filled', 'cancelled'
        timestamp TEXT
    )
    """)
    
    # 6. Paper Wallet table (Balance tracker)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS paper_wallet (
        broker TEXT PRIMARY KEY,
        balance REAL,
        currency TEXT DEFAULT 'USD'
    )
    """)
    
    # Initialize defaults for broker balances if not present
    for broker, initial_balance in [('Binance', 100000.0), ('Coinbase', 100000.0), 
                                    ('IBKR', 100000.0), ('Alpaca', 100000.0), ('Custom', 100000.0)]:
        cursor.execute("""
        INSERT OR IGNORE INTO paper_wallet (broker, balance)
        VALUES (?, ?)
        """, (broker, initial_balance))
    
    # 7. Agent Sessions table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS agent_sessions (
        session_id TEXT PRIMARY KEY,
        title TEXT,
        model TEXT,
        created_at TEXT,
        project_id TEXT
    )
    """)
    # Migration: add project_id to existing databases that predate this column
    cursor.execute("PRAGMA table_info(agent_sessions)")
    if 'project_id' not in [row[1] for row in cursor.fetchall()]:
        cursor.execute("ALTER TABLE agent_sessions ADD COLUMN project_id TEXT")
    
    # 8. Agent Messages table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS agent_messages (
        message_id TEXT PRIMARY KEY,
        session_id TEXT,
        role TEXT,           -- 'user' or 'assistant'
        content TEXT,
        timestamp TEXT,
        FOREIGN KEY (session_id) REFERENCES agent_sessions (session_id) ON DELETE CASCADE
    )
    """)
    
    # Create default watchlist if empty
    cursor.execute("SELECT COUNT(*) FROM watchlists")
    if cursor.fetchone()[0] == 0:
        cursor.execute("""
        INSERT INTO watchlists (id, name, symbols)
        VALUES ('default', 'My Watchlist', 'BTCUSDT,ETHUSDT,SOLUSDT,AAPL,TSLA')
        """)
        
    conn.commit()
    conn.close()

# Initialize database on import
init_db()
