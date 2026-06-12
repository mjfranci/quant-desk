import pandas as pd
import numpy as np
import itertools
from typing import Dict, List, Tuple, Any
from .indicators import sma, ema, rsi, macd, bollinger_bands

def calculate_broker_fees(broker: str, price: float, qty: float, is_maker: bool = True) -> float:
    """Calculates transaction fees based on specific broker rules."""
    value = price * qty
    broker_lower = broker.lower()
    if broker_lower == 'binance':
        return value * 0.001  # 0.1% spot fee
    elif broker_lower == 'coinbase':
        return value * (0.004 if is_maker else 0.006)  # Maker 0.4%, Taker 0.6%
    elif broker_lower == 'ibkr':
        # $0.005 per share, minimum $1.00
        return max(1.00, qty * 0.005)
    elif broker_lower == 'alpaca':
        # Alpaca stocks: commission-free ($0). Crypto: 0.15% maker, 0.25% taker.
        # We check qty * price scale as heuristic, but let's default to commission-free for simplicity,
        # or crypto rate if volume is low. Let's make stocks free ($0)
        return 0.0
    else:  # Custom / default
        return value * 0.0015  # 0.15% default custom fee

def apply_slippage(price: float, side: str, slippage_pct: float) -> float:
    """Applies execution slippage based on side (buy/sell)."""
    if side == 'buy':
        return price * (1 + slippage_pct)
    else:
        return price * (1 - slippage_pct)

def generate_signals(df: pd.DataFrame, strategy: str, params: Dict[str, Any]) -> pd.Series:
    """
    Generate trade signals (-1 = Sell, 0 = Hold, 1 = Buy).
    Signals are generated on the current candle, to be executed on the next candle's open.
    """
    signals = pd.Series(0, index=df.index)
    
    if strategy == 'sma_crossover':
        fast = params.get('fast_period', 10)
        slow = params.get('slow_period', 20)
        
        fast_sma = sma(df['close'], fast)
        slow_sma = sma(df['close'], slow)
        
        # Crosses over: buy (1)
        signals.loc[(fast_sma > slow_sma) & (fast_sma.shift(1) <= slow_sma.shift(1))] = 1
        # Crosses under: sell (-1)
        signals.loc[(fast_sma < slow_sma) & (fast_sma.shift(1) >= slow_sma.shift(1))] = -1
        
    elif strategy == 'rsi_mean_reversion':
        period = params.get('rsi_period', 14)
        oversold = params.get('oversold_threshold', 30)
        overbought = params.get('overbought_threshold', 70)
        
        rsi_series = rsi(df['close'], period)
        
        # Buy when RSI crosses below oversold, Sell when RSI crosses above overbought
        signals.loc[(rsi_series.shift(1) > oversold) & (rsi_series <= oversold)] = 1
        signals.loc[(rsi_series.shift(1) < overbought) & (rsi_series >= overbought)] = -1
        
    elif strategy == 'macd_trend':
        fast = params.get('fast_period', 12)
        slow = params.get('slow_period', 26)
        signal_p = params.get('signal_period', 9)
        
        _, _, hist = macd(df['close'], fast, slow, signal_p)
        
        # Buy on hist crossing above 0, sell on crossing below 0
        signals.loc[(hist > 0) & (hist.shift(1) <= 0)] = 1
        signals.loc[(hist < 0) & (hist.shift(1) >= 0)] = -1
        
    return signals

def run_single_backtest(df: pd.DataFrame, strategy: str, params: Dict[str, Any],
                        initial_balance: float = 100000.0, broker: str = 'Binance',
                        slippage_pct: float = 0.0005) -> Dict[str, Any]:
    """Run a single backtest on a static dataset."""
    if df.empty:
        return {"total_return": 0.0, "sharpe_ratio": 0.0, "trades": [], "equity_curve": []}
        
    df = df.copy().reset_index(drop=True)
    signals = generate_signals(df, strategy, params)
    
    cash = initial_balance
    position = 0.0
    equity = []
    trades = []
    
    current_trade = None
    
    for i in range(len(df)):
        price = df.loc[i, 'close']
        timestamp = df.loc[i, 'timestamp']
        
        # Execute signals generated on the PREVIOUS candle (execute on CURRENT open or close)
        # To avoid lookahead bias, we trade using the open price of the current candle,
        # or close of the current candle if signal is evaluated at close.
        # Let's execute on current candle's open.
        exec_price = df.loc[i, 'open']
        
        signal = signals.iloc[i-1] if i > 0 else 0
        
        if signal == 1 and position == 0:  # Buy
            trade_price = apply_slippage(exec_price, 'buy', slippage_pct)
            # Allocate all cash to buy
            qty = cash / trade_price
            fee = calculate_broker_fees(broker, trade_price, qty, is_maker=False)
            qty = (cash - fee) / trade_price # Re-adjust qty after fee deduction
            fee = calculate_broker_fees(broker, trade_price, qty, is_maker=False) # exact fee
            
            position = qty
            cash -= (qty * trade_price + fee)
            
            current_trade = {
                "type": "buy",
                "entry_time": timestamp,
                "entry_price": trade_price,
                "qty": qty,
                "fee_in": fee,
                "slippage_in": exec_price * slippage_pct
            }
            
        elif signal == -1 and position > 0:  # Sell
            trade_price = apply_slippage(exec_price, 'sell', slippage_pct)
            fee = calculate_broker_fees(broker, trade_price, position, is_maker=False)
            revenue = (position * trade_price) - fee
            
            cash += revenue
            pnl = revenue - (position * current_trade['entry_price'] + current_trade['fee_in'])
            pnl_pct = (pnl / (position * current_trade['entry_price'] + current_trade['fee_in'])) * 100
            
            trades.append({
                "symbol": "ASSET",
                "side": "long",
                "entry_time": current_trade['entry_time'],
                "exit_time": timestamp,
                "entry_price": current_trade['entry_price'],
                "exit_price": trade_price,
                "qty": position,
                "fee": current_trade['fee_in'] + fee,
                "pnl": pnl,
                "pnl_pct": pnl_pct
            })
            
            position = 0.0
            current_trade = None
            
        current_equity = cash + (position * price)
        equity.append({"timestamp": timestamp, "equity": current_equity})
        
    # Summarize metrics
    equity_df = pd.DataFrame(equity)
    equity_returns = equity_df['equity'].pct_change().dropna()
    
    total_return = ((equity_df['equity'].iloc[-1] - initial_balance) / initial_balance) * 100
    
    # Sharpe ratio (assume risk free rate = 0, annualized based on length of returns)
    std_returns = equity_returns.std()
    mean_returns = equity_returns.mean()
    sharpe = (mean_returns / std_returns) * np.sqrt(252) if std_returns > 0 else 0.0
    
    # Max Drawdown
    peak = equity_df['equity'].cummax()
    drawdown = (equity_df['equity'] - peak) / peak * 100
    max_dd = drawdown.min()
    
    win_rate = 0.0
    if trades:
        wins = sum(1 for t in trades if t['pnl'] > 0)
        win_rate = (wins / len(trades)) * 100
        
    return {
        "total_return": round(total_return, 2),
        "sharpe_ratio": round(sharpe, 2),
        "max_drawdown": round(max_dd, 2),
        "win_rate": round(win_rate, 2),
        "trades": trades,
        "equity_curve": equity
    }

def generate_param_combinations(param_grid: Dict[str, List[Any]]) -> List[Dict[str, Any]]:
    """Generates all combinations of parameters from a grid dictionary."""
    keys = param_grid.keys()
    values = param_grid.values()
    combinations = list(itertools.product(*values))
    return [dict(zip(keys, combo)) for combo in combinations]

def run_walk_forward_backtest(df: pd.DataFrame, strategy: str, param_grid: Dict[str, List[Any]],
                              initial_balance: float = 100000.0, broker: str = 'Binance',
                              slippage_pct: float = 0.0005, num_splits: int = 4,
                              train_ratio: float = 0.7, anchored: bool = False) -> Dict[str, Any]:
    """
    Executes Walk-Forward Optimization (WFO) backtest.
    Splits the dataset into rolling windows, trains parameters on in-sample and executes on out-of-sample.
    """
    if df.empty or len(df) < 50:
        return {"error": "Insufficient data to run Walk-Forward backtest."}
        
    df = df.copy().reset_index(drop=True)
    n = len(df)
    
    # Calculate window sizes
    # Split size: size of each WFO segment (train + test)
    # If anchored: train starts at 0, grows. If rolling: train slides forward.
    segment_size = n // num_splits
    
    oos_trades = []
    oos_equity_curve = []
    current_cash = initial_balance
    current_position = 0.0
    active_params_history = []
    
    # Sweep configurations
    param_combos = generate_param_combinations(param_grid)
    
    for split in range(num_splits):
        start_idx = 0 if anchored else (split * (segment_size // 2))
        split_end = min(n, (split + 1) * segment_size)
        
        split_df = df.iloc[start_idx:split_end].reset_index(drop=True)
        split_len = len(split_df)
        
        train_len = int(split_len * train_ratio)
        if train_len < 10 or train_len >= split_len:
            continue
            
        train_df = split_df.iloc[:train_len].reset_index(drop=True)
        test_df = split_df.iloc[train_len:].reset_index(drop=True)
        
        # 1. OPTIMIZE PARAMETERS (In-Sample Training)
        best_return = -9999999.0
        best_params = param_combos[0] if param_combos else {}
        
        for params in param_combos:
            train_results = run_single_backtest(train_df, strategy, params, initial_balance=100000.0, broker=broker, slippage_pct=slippage_pct)
            if train_results['total_return'] > best_return:
                best_return = train_results['total_return']
                best_params = params
                
        active_params_history.append({
            "split": split + 1,
            "train_start": train_df['timestamp'].iloc[0],
            "train_end": train_df['timestamp'].iloc[-1],
            "test_start": test_df['timestamp'].iloc[0],
            "test_end": test_df['timestamp'].iloc[-1],
            "optimized_params": best_params,
            "train_return": best_return
        })
        
        # 2. EVALUATE ON TEST DATA (Out-of-Sample Testing)
        # We run the optimized parameters on the test segment, carrying forward our account balances.
        signals = generate_signals(test_df, strategy, best_params)
        current_trade = None
        
        for i in range(len(test_df)):
            price = test_df.loc[i, 'close']
            timestamp = test_df.loc[i, 'timestamp']
            exec_price = test_df.loc[i, 'open']
            
            signal = signals.iloc[i-1] if i > 0 else 0
            
            if signal == 1 and current_position == 0:  # Buy
                trade_price = apply_slippage(exec_price, 'buy', slippage_pct)
                qty = current_cash / trade_price
                fee = calculate_broker_fees(broker, trade_price, qty, is_maker=False)
                qty = (current_cash - fee) / trade_price
                fee = calculate_broker_fees(broker, trade_price, qty, is_maker=False)
                
                current_position = qty
                current_cash -= (qty * trade_price + fee)
                
                current_trade = {
                    "type": "buy",
                    "entry_time": timestamp,
                    "entry_price": trade_price,
                    "qty": qty,
                    "fee_in": fee
                }
                
            elif signal == -1 and current_position > 0:  # Sell
                trade_price = apply_slippage(exec_price, 'sell', slippage_pct)
                fee = calculate_broker_fees(broker, trade_price, current_position, is_maker=False)
                revenue = (current_position * trade_price) - fee
                
                current_cash += revenue
                pnl = revenue - (current_position * current_trade['entry_price'] + current_trade['fee_in'])
                pnl_pct = (pnl / (current_position * current_trade['entry_price'] + current_trade['fee_in'])) * 100
                
                oos_trades.append({
                    "symbol": "ASSET",
                    "side": "long",
                    "entry_time": current_trade['entry_time'],
                    "exit_time": timestamp,
                    "entry_price": current_trade['entry_price'],
                    "exit_price": trade_price,
                    "qty": current_position,
                    "fee": current_trade['fee_in'] + fee,
                    "pnl": pnl,
                    "pnl_pct": pnl_pct,
                    "params_used": best_params
                })
                
                current_position = 0.0
                current_trade = None
                
            oos_equity_curve.append({
                "timestamp": timestamp,
                "equity": current_cash + (current_position * price)
            })
            
    # Calculate overall stats
    if not oos_equity_curve:
        return {"error": "Out of sample simulation produced no results."}
        
    oos_eq_df = pd.DataFrame(oos_equity_curve)
    total_return = ((oos_eq_df['equity'].iloc[-1] - initial_balance) / initial_balance) * 100
    
    returns = oos_eq_df['equity'].pct_change().dropna()
    std_ret = returns.std()
    sharpe = (returns.mean() / std_ret) * np.sqrt(252) if std_ret > 0 else 0.0
    
    peak = oos_eq_df['equity'].cummax()
    drawdown = (oos_eq_df['equity'] - peak) / peak * 100
    max_dd = drawdown.min()
    
    win_rate = 0.0
    if oos_trades:
        wins = sum(1 for t in oos_trades if t['pnl'] > 0)
        win_rate = (wins / len(oos_trades)) * 100
        
    return {
        "total_return": round(total_return, 2),
        "sharpe_ratio": round(sharpe, 2),
        "max_drawdown": round(max_dd, 2),
        "win_rate": round(win_rate, 2),
        "trades": oos_trades,
        "equity_curve": oos_equity_curve,
        "splits_history": active_params_history
    }
