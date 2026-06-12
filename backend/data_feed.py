import pandas as pd
import asyncio
import json
import websockets
import random
from datetime import datetime
from typing import Dict, List, Set, Callable
from .database import get_connection

def resample_candles(df: pd.DataFrame, timeframe: str) -> pd.DataFrame:
    """
    Resample high-frequency candles to a target timeframe.
    timeframe: e.g. '5m', '15m', '1h', '1D'
    """
    # Map friendly timeframe names to pandas frequencies
    tf_map = {
        '1m': '1min',
        '5m': '5min',
        '15m': '15min',
        '1h': '1h',
        '4h': '4h',
        '1d': '1D',
        '1D': '1D'
    }
    freq = tf_map.get(timeframe.lower(), '1min')
    
    # Ensure index is datetime
    df = df.copy()
    if not isinstance(df.index, pd.DatetimeIndex):
        df['datetime'] = pd.to_datetime(df['timestamp'])
        df.set_index('datetime', inplace=True)
    
    # Sort index
    df.sort_index(inplace=True)
    
    # Resample
    resampled = df.resample(freq).agg({
        'open': 'first',
        'high': 'max',
        'low': 'min',
        'close': 'last',
        'volume': 'sum'
    }).dropna()
    
    resampled.reset_index(inplace=True)
    # Convert index back to timestamp strings
    resampled['timestamp'] = resampled['datetime'].dt.strftime('%Y-%m-%d %H:%M:%S')
    resampled.drop(columns=['datetime'], inplace=True)
    return resampled

def load_csv_to_db(file_path: str, symbol: str, timeframe: str) -> int:
    """
    Load local CSV data into the candles database.
    Expects CSV header with variations of (timestamp/date, open, high, low, close, volume).
    """
    df = pd.read_csv(file_path)
    
    # Normalize headers
    col_map = {}
    for col in df.columns:
        c_low = col.lower()
        if 'time' in c_low or 'date' in c_low:
            col_map[col] = 'timestamp'
        elif 'open' in c_low:
            col_map[col] = 'open'
        elif 'high' in c_low:
            col_map[col] = 'high'
        elif 'low' in c_low:
            col_map[col] = 'low'
        elif 'close' in c_low:
            col_map[col] = 'close'
        elif 'vol' in c_low:
            col_map[col] = 'volume'
            
    df.rename(columns=col_map, inplace=True)
    
    # Fallbacks for missing columns
    if 'timestamp' not in df.columns:
        raise ValueError("CSV must contain a timestamp or date column.")
    for col in ['open', 'high', 'low', 'close']:
        if col not in df.columns:
            raise ValueError(f"CSV is missing the '{col}' price column.")
    if 'volume' not in df.columns:
        df['volume'] = 0.0
        
    # Standardize timestamp formats
    df['timestamp'] = pd.to_datetime(df['timestamp']).dt.strftime('%Y-%m-%d %H:%M:%S')
    
    # Ensure values are float
    for col in ['open', 'high', 'low', 'close', 'volume']:
        df[col] = df[col].astype(float)
        
    # Clean duplicates
    df = df.drop_duplicates(subset=['timestamp'])
    
    # Write to SQLite
    conn = get_connection()
    cursor = conn.cursor()
    
    rows_inserted = 0
    # Batch insertion for speed
    candles_data = [
        (symbol, timeframe, row['timestamp'], row['open'], row['high'], row['low'], row['close'], row['volume'])
        for _, row in df.iterrows()
    ]
    
    cursor.executemany("""
    INSERT OR REPLACE INTO candles (symbol, timeframe, timestamp, open, high, low, close, volume)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, candles_data)
    
    rows_inserted = len(candles_data)
    conn.commit()
    conn.close()
    return rows_inserted

class LiveFeedManager:
    """Manages real-time data streaming and client websockets."""
    def __init__(self):
        self.active_clients: Set = set()
        self.subscribed_symbols: Set[str] = {"BTCUSDT", "ETHUSDT", "SOLUSDT"}
        self.callbacks: List[Callable[[dict], None]] = []
        self.running = False
        self.binance_ws = None
        self.simulated_prices: Dict[str, float] = {
            "BTCUSDT": 68000.0,
            "ETHUSDT": 3500.0,
            "SOLUSDT": 150.0,
            "AAPL": 175.0,
            "TSLA": 180.0
        }

    def register_callback(self, callback: Callable[[dict], None]):
        """Register engines (PaperTrader, Alerts) to receive ticker ticks."""
        self.callbacks.append(callback)

    async def connect_client(self, websocket):
        """Add frontend websocket client."""
        self.active_clients.add(websocket)

    def disconnect_client(self, websocket):
        """Remove frontend websocket client."""
        self.active_clients.discard(websocket)

    async def subscribe_to_symbol(self, symbol: str):
        """Dynamic subscription to a symbol's ticks."""
        symbol_upper = symbol.upper()
        
        # Seed simulated prices if not present
        if symbol_upper not in self.simulated_prices:
            self.simulated_prices[symbol_upper] = 100.0
            
        if symbol_upper not in self.subscribed_symbols:
            self.subscribed_symbols.add(symbol_upper)
            print(f"Added {symbol_upper} to subscribed symbols.")
            
            # Send dynamic SUBSCRIBE payload if the Binance WebSocket connection is live
            if self.binance_ws and "USDT" in symbol_upper:
                try:
                    payload = {
                        "method": "SUBSCRIBE",
                        "params": [f"{symbol_upper.lower()}@ticker"],
                        "id": len(self.subscribed_symbols)
                    }
                    await self.binance_ws.send(json.dumps(payload))
                    print(f"Sent dynamic Binance WS subscription request for {symbol_upper}")
                except Exception as e:
                    print(f"Failed to send dynamic subscription over Binance WS: {e}")

    async def broadcast_tick(self, tick: dict):
        """Send tick to database, engines, and connected frontend websockets."""
        # 1. Fire callbacks (Alerts, PaperTrader)
        for callback in self.callbacks:
            try:
                callback(tick)
            except Exception as e:
                print(f"Error in live feed callback: {e}")
                
        # 2. Update local cached ticker table or notify frontend clients
        payload = json.dumps({"type": "tick", "data": tick})
        dead_clients = set()
        for client in self.active_clients:
            try:
                await client.send_text(payload)
            except Exception:
                dead_clients.add(client)
        for dc in dead_clients:
            self.active_clients.discard(dc)

    async def start(self):
        """Start streaming ticks in background."""
        if self.running:
            return
        self.running = True
        asyncio.create_task(self._run_feed_loop())

    async def _run_feed_loop(self):
        """Attempts to stream Binance live ticks; falls back to Binance.us or simulated feed if offline."""
        binance_urls = [
            "wss://stream.binance.com:9443/ws",
            "wss://stream.binance.us:9443/ws"
        ]
        
        while self.running:
            connected = False
            for base_url in binance_urls:
                if not self.running:
                    break
                try:
                    symbols_stream_path = "/".join([f"{s.lower()}@ticker" for s in self.subscribed_symbols if "USDT" in s])
                    url = f"{base_url}/{symbols_stream_path}"
                    print(f"Attempting to connect to Binance WebSocket: {url}")
                    
                    async with websockets.connect(url, ping_interval=20, ping_timeout=10) as ws:
                        print(f"Successfully connected to Binance WebSocket: {url}")
                        connected = True
                        self.binance_ws = ws
                        try:
                            while self.running:
                                msg = await ws.recv()
                                data = json.loads(msg)
                                
                                # Normalize Binance payload
                                symbol = data.get('s')
                                close_price = float(data.get('c', 0.0))
                                high_price = float(data.get('h', 0.0))
                                low_price = float(data.get('l', 0.0))
                                open_price = float(data.get('o', 0.0))
                                volume = float(data.get('v', 0.0))
                                timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                                
                                tick = {
                                    "symbol": symbol,
                                    "price": close_price,
                                    "open": open_price,
                                    "high": high_price,
                                    "low": low_price,
                                    "volume": volume,
                                    "timestamp": timestamp
                                }
                                
                                # Also track the simulated feed for non-crypto symbols (like stocks: AAPL, TSLA)
                                await self.broadcast_tick(tick)
                                await self._generate_simulated_ticks(only_stocks=True)
                                await asyncio.sleep(0.5) # Throttle broadcast to be browser-friendly
                        finally:
                            self.binance_ws = None
                except Exception as e:
                    print(f"Binance connection to {base_url} failed/disconnected: {e}")
                    # Continue to try next URL
            
            # If we couldn't connect to any live feed, run simulated feed for 10 seconds and retry
            if not connected and self.running:
                print("All Binance connections failed. Running simulated feeds for 10 seconds before retrying...")
                for _ in range(10):
                    if not self.running:
                        break
                    await self._generate_simulated_ticks(only_stocks=False)
                    await asyncio.sleep(1.0)

    async def _generate_simulated_ticks(self, only_stocks=False):
        """Generates random walk ticks to simulate continuous price movement."""
        timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        for symbol, price in self.simulated_prices.items():
            # If only_stocks is True, skip USDT cryptos (handled by Binance)
            if only_stocks and "USDT" in symbol:
                continue
                
            # Random walk: -0.15% to +0.15%
            pct_change = random.uniform(-0.0015, 0.0015)
            new_price = round(price * (1 + pct_change), 2)
            self.simulated_prices[symbol] = new_price
            
            tick = {
                "symbol": symbol,
                "price": new_price,
                "open": price,
                "high": max(price, new_price) * 1.0001,
                "low": min(price, new_price) * 0.9999,
                "volume": round(random.uniform(1, 20), 4),
                "timestamp": timestamp
            }
            await self.broadcast_tick(tick)

# Global Instance
live_feed_manager = LiveFeedManager()
