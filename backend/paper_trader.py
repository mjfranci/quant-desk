import uuid
from datetime import datetime
from typing import Dict
from .database import get_connection
from .backtester import calculate_broker_fees, apply_slippage

class PaperTradingEngine:
    """Simulates broker execution in real-time on live tick data."""
    def __init__(self):
        # Cache of current prices to update unrealized PNL
        self.current_prices: Dict[str, float] = {}

    def on_tick(self, tick: dict):
        """Called when a new tick is broadcast from the live data feed."""
        symbol = tick['symbol']
        price = tick['price']
        self.current_prices[symbol] = price
        
        # In a real environment, we'd also process pending limit orders here.
        # For our local MVP, we can support immediate market order execution
        # triggered via API, and tick updates to calculate active positions valuation.

    def get_balances(self) -> dict:
        """Fetch cash balances for all supported brokers."""
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT broker, balance, currency FROM paper_wallet")
        rows = cursor.fetchall()
        conn.close()
        return {r['broker']: {"balance": r['balance'], "currency": r['currency']} for r in rows}

    def reset_broker(self, broker: str, balance: float = 100000.0):
        """Resets the balance and deletes active positions/orders for a broker."""
        conn = get_connection()
        cursor = conn.cursor()
        
        # Reset wallet balance
        cursor.execute("""
        INSERT OR REPLACE INTO paper_wallet (broker, balance)
        VALUES (?, ?)
        """, (broker, balance))
        
        # Delete positions
        cursor.execute("DELETE FROM paper_positions WHERE broker = ?", (broker,))
        # Mark orders as cancelled
        cursor.execute("DELETE FROM paper_orders WHERE broker = ?", (broker,))
        
        conn.commit()
        conn.close()
        return {"status": "success", "message": f"Broker {broker} reset to {balance}"}

    def get_portfolio(self, broker: str) -> dict:
        """Calculate and return full portfolio valuations including cash, positions, and unrealized PnL."""
        conn = get_connection()
        cursor = conn.cursor()
        
        # 1. Fetch cash balance
        cursor.execute("SELECT balance, currency FROM paper_wallet WHERE broker = ?", (broker,))
        wallet = cursor.fetchone()
        cash = wallet['balance'] if wallet else 0.0
        currency = wallet['currency'] if wallet else 'USD'
        
        # 2. Fetch positions
        cursor.execute("SELECT symbol, side, qty, entry_price FROM paper_positions WHERE broker = ?", (broker,))
        positions_rows = cursor.fetchall()
        
        positions = []
        unrealized_pnl = 0.0
        positions_value = 0.0
        
        for pos in positions_rows:
            symbol = pos['symbol']
            qty = pos['qty']
            entry = pos['entry_price']
            side = pos['side']
            
            curr_price = self.current_prices.get(symbol, entry)
            
            # PnL math
            if side == 'buy':
                u_pnl = (curr_price - entry) * qty
                value = curr_price * qty
            else:  # short position
                u_pnl = (entry - curr_price) * qty
                value = (entry + (entry - curr_price)) * qty # rough short valuation
                
            unrealized_pnl += u_pnl
            positions_value += value
            
            positions.append({
                "symbol": symbol,
                "side": side,
                "qty": qty,
                "entry_price": entry,
                "current_price": curr_price,
                "unrealized_pnl": round(u_pnl, 2),
                "value": round(value, 2)
            })
            
        total_equity = cash + positions_value
        
        # 3. Fetch past orders
        cursor.execute("""
        SELECT order_id, symbol, side, qty, price, execution_price, fee_paid, slippage, status, timestamp
        FROM paper_orders 
        WHERE broker = ?
        ORDER BY timestamp DESC
        LIMIT 50
        """, (broker,))
        orders_rows = cursor.fetchall()
        
        orders = [dict(row) for row in orders_rows]
        conn.close()
        
        return {
            "broker": broker,
            "cash": round(cash, 2),
            "currency": currency,
            "unrealized_pnl": round(unrealized_pnl, 2),
            "equity": round(total_equity, 2),
            "positions": positions,
            "orders": orders
        }

    def execute_market_order(self, broker: str, symbol: str, side: str, qty: float, slippage_pct: float = 0.0005) -> dict:
        """Executes an immediate market buy/sell order with exact fee and slippage math."""
        conn = get_connection()
        cursor = conn.cursor()
        
        # 1. Check current price
        curr_price = self.current_prices.get(symbol, None)
        if not curr_price:
            conn.close()
            return {"status": "error", "message": f"No live feed data for {symbol} yet. Cannot execute trade."}
            
        # 2. Check balance
        cursor.execute("SELECT balance FROM paper_wallet WHERE broker = ?", (broker,))
        wallet = cursor.fetchone()
        cash = wallet['balance'] if wallet else 0.0
        
        # Apply slippage
        exec_price = apply_slippage(curr_price, side, slippage_pct)
        slippage_cost = abs(exec_price - curr_price) * qty
        fee = calculate_broker_fees(broker, exec_price, qty, is_maker=False)
        total_cost = exec_price * qty + fee
        
        if side == 'buy':
            if cash < total_cost:
                conn.close()
                return {"status": "error", "message": f"Insufficient funds. Required: {total_cost:.2f}, Available: {cash:.2f}"}
                
            # Deduct cash
            new_cash = cash - total_cost
            cursor.execute("UPDATE paper_wallet SET balance = ? WHERE broker = ?", (new_cash, broker))
            
            # Check existing positions
            cursor.execute("SELECT qty, entry_price FROM paper_positions WHERE broker = ? AND symbol = ?", (broker, symbol))
            existing = cursor.fetchone()
            
            if existing:
                # Average entry price
                new_qty = existing['qty'] + qty
                new_entry = ((existing['entry_price'] * existing['qty']) + (exec_price * qty)) / new_qty
                cursor.execute("""
                UPDATE paper_positions 
                SET qty = ?, entry_price = ?, updated_at = ?
                WHERE broker = ? AND symbol = ?
                """, (new_qty, new_entry, datetime.now().strftime('%Y-%m-%d %H:%M:%S'), broker, symbol))
            else:
                cursor.execute("""
                INSERT INTO paper_positions (symbol, side, qty, entry_price, broker, updated_at)
                VALUES (?, 'buy', ?, ?, ?, ?)
                """, (symbol, qty, exec_price, broker, datetime.now().strftime('%Y-%m-%d %H:%M:%S')))
                
        elif side == 'sell':
            # Check existing position
            cursor.execute("SELECT qty, entry_price FROM paper_positions WHERE broker = ? AND symbol = ?", (broker, symbol))
            existing = cursor.fetchone()
            
            if not existing or existing['qty'] < qty:
                conn.close()
                return {"status": "error", "message": f"Insufficient position. Trying to sell {qty} but only hold {existing['qty'] if existing else 0.0}"}
                
            # Calculate realized revenue
            revenue = exec_price * qty - fee
            new_cash = cash + revenue
            cursor.execute("UPDATE paper_wallet SET balance = ? WHERE broker = ?", (new_cash, broker))
            
            new_qty = existing['qty'] - qty
            if new_qty <= 0.00001:
                cursor.execute("DELETE FROM paper_positions WHERE broker = ? AND symbol = ?", (broker, symbol))
            else:
                cursor.execute("""
                UPDATE paper_positions 
                SET qty = ?, updated_at = ?
                WHERE broker = ? AND symbol = ?
                """, (new_qty, datetime.now().strftime('%Y-%m-%d %H:%M:%S'), broker, symbol))
                
        # Record order log
        order_id = str(uuid.uuid4())[:8]
        cursor.execute("""
        INSERT INTO paper_orders (order_id, symbol, side, qty, price, execution_price, fee_paid, slippage, broker, status, timestamp)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'filled', ?)
        """, (order_id, symbol, side, qty, curr_price, exec_price, fee, slippage_cost, broker, datetime.now().strftime('%Y-%m-%d %H:%M:%S')))
        
        conn.commit()
        conn.close()
        
        return {
            "status": "success",
            "order_id": order_id,
            "execution_price": exec_price,
            "fee_paid": fee,
            "slippage": slippage_cost,
            "message": f"Market {side.upper()} order for {qty} {symbol} filled at {exec_price:.2f}"
        }

# Global Instance
paper_trading_engine = PaperTradingEngine()
