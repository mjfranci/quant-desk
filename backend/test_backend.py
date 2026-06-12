import os
import unittest
import pandas as pd
import numpy as np
from .database import get_connection, init_db
from .indicators.overlays import sma, ema, bollinger_bands
from .indicators.oscillators import rsi, macd
from .backtester import calculate_broker_fees, apply_slippage, run_single_backtest

class TestBackendComponents(unittest.TestCase):
    
    def setUp(self):
        # Initialize DB
        init_db()
        
    def test_database_initialization(self):
        conn = get_connection()
        cursor = conn.cursor()
        
        # Check if tables exist
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
        tables = [r[0] for r in cursor.fetchall()]
        
        self.assertIn('candles', tables)
        self.assertIn('watchlists', tables)
        self.assertIn('alerts', tables)
        self.assertIn('paper_positions', tables)
        self.assertIn('paper_orders', tables)
        self.assertIn('agent_sessions', tables)
        self.assertIn('agent_messages', tables)
        
        conn.close()

    def test_broker_fees(self):
        # Binance Spot: 0.1%
        fee_binance = calculate_broker_fees("Binance", 100.0, 10.0)
        self.assertAlmostEqual(fee_binance, 1.0)
        
        # Coinbase Spot: 0.6% Taker
        fee_coinbase = calculate_broker_fees("Coinbase", 100.0, 10.0, is_maker=False)
        self.assertAlmostEqual(fee_coinbase, 6.0)

        # IBKR Spot: $0.005 per share, min $1.00
        fee_ibkr = calculate_broker_fees("IBKR", 10.0, 50.0)
        self.assertAlmostEqual(fee_ibkr, 1.00) # (50 * 0.005 = 0.25, falls back to min $1.00)
        
    def test_slippage(self):
        price = 100.0
        buy_slippage = apply_slippage(price, 'buy', 0.01) # 1% slippage
        self.assertAlmostEqual(buy_slippage, 101.0)
        
        sell_slippage = apply_slippage(price, 'sell', 0.01) # 1% slippage
        self.assertAlmostEqual(sell_slippage, 99.0)

    def test_indicators(self):
        series = pd.Series([10.0, 12.0, 14.0, 16.0, 18.0, 20.0])
        res_sma = sma(series, 3)
        
        self.assertTrue(np.isnan(res_sma.iloc[0]))
        self.assertTrue(np.isnan(res_sma.iloc[1]))
        self.assertAlmostEqual(res_sma.iloc[2], 12.0) # (10+12+14)/3
        self.assertAlmostEqual(res_sma.iloc[5], 18.0) # (16+18+20)/3

        # Bollinger Bands
        lower, mid, upper = bollinger_bands(series, 3)
        self.assertAlmostEqual(mid.iloc[5], 18.0)
        
if __name__ == "__main__":
    unittest.main()
