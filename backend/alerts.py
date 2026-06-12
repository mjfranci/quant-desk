import httpx
import re
import pandas as pd
from typing import Dict, List
from datetime import datetime
from .database import get_connection
from .config import DISCORD_WEBHOOK_URL
from .indicators import rsi, ema, sma, macd

class AlertEvaluator:
    """Manages active price/indicator alert logic and fires Discord notifications."""
    def __init__(self):
        # Local buffer of 1m candles to calculate indicators for alerts on the fly
        # Structure: { symbol: list of candles [ {timestamp, open, high, low, close, volume} ] }
        self.candle_history: Dict[str, List[dict]] = {}
        self.max_history = 100

    def add_alert(self, symbol: str, timeframe: str, condition_type: str, expression: str) -> dict:
        """Create a new alert in SQLite."""
        import uuid
        alert_id = str(uuid.uuid4())[:8]
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("""
        INSERT INTO alerts (id, symbol, timeframe, condition_type, expression, is_triggered, created_at)
        VALUES (?, ?, ?, ?, ?, 0, ?)
        """, (alert_id, symbol, timeframe, condition_type, expression, datetime.now().strftime('%Y-%m-%d %H:%M:%S')))
        conn.commit()
        conn.close()
        return {"id": alert_id, "symbol": symbol, "expression": expression}

    def delete_alert(self, alert_id: str):
        """Remove an alert by ID."""
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM alerts WHERE id = ?", (alert_id,))
        conn.commit()
        conn.close()

    def get_active_alerts(self) -> list:
        """Fetch untriggered alerts."""
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT id, symbol, timeframe, condition_type, expression FROM alerts WHERE is_triggered = 0")
        rows = cursor.fetchall()
        conn.close()
        return [dict(r) for r in rows]

    def trigger_alert(self, alert_id: str, current_val: float, expression: str, symbol: str):
        """Flag alert as triggered and dispatch a Discord Webhook notification."""
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("UPDATE alerts SET is_triggered = 1 WHERE id = ?", (alert_id,))
        conn.commit()
        conn.close()
        
        # Fire webhook in a non-blocking background task
        message = f"🚨 **TradingView Alert Triggered!** 🚨\n**Symbol**: {symbol}\n**Condition**: {expression}\n**Trigger Value**: {current_val:.2f}\n**Time**: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}"
        import asyncio
        asyncio.create_task(self._send_discord_message(message))

    async def _send_discord_message(self, content: str):
        """Send message payload to Discord Webhook."""
        if not DISCORD_WEBHOOK_URL or "webhook_url" in DISCORD_WEBHOOK_URL:
            print(f"Skipping Discord Webhook dispatch (not configured). Message: {content}")
            return
            
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(DISCORD_WEBHOOK_URL, json={"content": content}, timeout=5.0)
                if response.status_code != 204:
                    print(f"Failed to post to Discord: Status {response.status_code}, {response.text}")
        except Exception as e:
            print(f"Error executing Discord webhook: {e}")

    def on_tick(self, tick: dict):
        """Processes new tick, updates candle history buffers, and evaluates active alerts."""
        symbol = tick['symbol']
        price = tick['price']
        timestamp = tick['timestamp']
        
        # Update our in-memory candle buffer (simplifying to 1-minute close prices)
        if symbol not in self.candle_history:
            self.candle_history[symbol] = []
            
        history = self.candle_history[symbol]
        
        # Simple tick-to-candle converter:
        # Check if we should append or update
        # If timestamp date string represents same minute as last candle, update close/high/low/volume
        # Else, append a new candle
        dt_tick = datetime.strptime(timestamp, '%Y-%m-%d %H:%M:%S')
        is_new_candle = True
        
        if history:
            last_candle = history[-1]
            dt_last = datetime.strptime(last_candle['timestamp'], '%Y-%m-%d %H:%M:%S')
            
            if dt_tick.minute == dt_last.minute and dt_tick.hour == dt_last.hour and dt_tick.day == dt_last.day:
                is_new_candle = False
                last_candle['close'] = price
                last_candle['high'] = max(last_candle['high'], price)
                last_candle['low'] = min(last_candle['low'], price)
                last_candle['volume'] += tick.get('volume', 0.0)
                
        if is_new_candle:
            history.append({
                "timestamp": timestamp,
                "open": tick.get('open', price),
                "high": tick.get('high', price),
                "low": tick.get('low', price),
                "close": price,
                "volume": tick.get('volume', 1.0)
            })
            if len(history) > self.max_history:
                history.pop(0)
                
        # Evaluate active alerts
        active_alerts = self.get_active_alerts()
        if not active_alerts:
            return
            
        for alert in active_alerts:
            if alert['symbol'] != symbol:
                continue
                
            expr = alert['expression']
            try:
                triggered, val = self._evaluate_expression(symbol, price, expr, history)
                if triggered:
                    self.trigger_alert(alert['id'], val, expr, symbol)
            except Exception as e:
                print(f"Error evaluating alert expression '{expr}': {e}")

    def _evaluate_expression(self, symbol: str, current_price: float, expression: str, history: List[dict]) -> tuple:
        """
        Parses and evaluates alert rule logic.
        Returns (is_triggered: bool, actual_value: float)
        Supported syntaxes:
        - 'price > 65000' or 'price < 65000'
        - 'rsi(14) > 70' or 'rsi(14) < 30'
        - 'close > ema(20)' or 'close < ema(20)'
        - 'macd_hist > 0' or 'macd_hist < 0'
        """
        # Clean whitespace and lowercase
        expr = expression.strip().lower()
        
        # 1. Price alert (e.g. price > 65000)
        match = re.match(r'^price\s*(>|<)\s*([\d\.]+)$', expr)
        if match:
            op, val_str = match.groups()
            target_val = float(val_str)
            if op == '>':
                return current_price > target_val, current_price
            elif op == '<':
                return current_price < target_val, current_price
                
        # We need historical candles for indicators
        if len(history) < 30:
            return False, 0.0
            
        # Create a temp DataFrame to compute indicator values
        df = pd.DataFrame(history)
        
        # 2. RSI Alerts (e.g. rsi(14) > 70)
        match = re.match(r'^rsi\((\d+)\)\s*(>|<)\s*([\d\.]+)$', expr)
        if match:
            period = int(match.group(1))
            op = match.group(2)
            target_val = float(match.group(3))
            
            rsi_series = rsi(df['close'], period)
            latest_rsi = rsi_series.iloc[-1]
            
            if op == '>':
                return latest_rsi > target_val, latest_rsi
            elif op == '<':
                return latest_rsi < target_val, latest_rsi
                
        # 3. EMA Crossover alerts (e.g. close > ema(20))
        match = re.match(r'^close\s*(>|<)\s*ema\((\d+)\)$', expr)
        if match:
            op = match.group(1)
            period = int(match.group(2))
            
            ema_series = ema(df['close'], period)
            latest_ema = ema_series.iloc[-1]
            
            if op == '>':
                return current_price > latest_ema, latest_ema
            elif op == '<':
                return current_price < latest_ema, latest_ema
                
        # 4. MACD Histogram alerts (e.g. macd_hist > 0)
        match = re.match(r'^macd_hist\s*(>|<)\s*([\-\d\.]+)$', expr)
        if match:
            op = match.group(1)
            target_val = float(match.group(2))
            
            _, _, hist_series = macd(df['close'], 12, 26, 9)
            latest_hist = hist_series.iloc[-1]
            
            if op == '>':
                return latest_hist > target_val, latest_hist
            elif op == '<':
                return latest_hist < target_val, latest_hist
                
        return False, 0.0

# Global Instance
alert_evaluator = AlertEvaluator()
