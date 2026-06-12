import pandas as pd
import numpy as np

def rsi(series: pd.Series, period: int = 14) -> pd.Series:
    """
    Calculate Relative Strength Index (RSI).
    Uses Wilder's smoothing (EMA with alpha = 1 / period) to match TradingView.
    """
    delta = series.diff()
    gain = delta.clip(lower=0)
    loss = -delta.clip(upper=0)
    
    # Wilder's smoothing
    avg_gain = gain.ewm(alpha=1.0/period, adjust=False).mean()
    avg_loss = loss.ewm(alpha=1.0/period, adjust=False).mean()
    
    rs = avg_gain / avg_loss
    rsi_series = 100 - (100 / (1 + rs))
    return rsi_series.replace([np.inf, -np.inf], np.nan).fillna(50)

def macd(series: pd.Series, fast_period: int = 12, slow_period: int = 26, signal_period: int = 9):
    """
    Calculate MACD.
    Returns: (macd_line, signal_line, histogram)
    """
    fast_ema = series.ewm(span=fast_period, adjust=False).mean()
    slow_ema = series.ewm(span=slow_period, adjust=False).mean()
    macd_line = fast_ema - slow_ema
    signal_line = macd_line.ewm(span=signal_period, adjust=False).mean()
    histogram = macd_line - signal_line
    return macd_line, signal_line, histogram

def stochastic(high: pd.Series, low: pd.Series, close: pd.Series, k_period: int = 14, d_period: int = 3):
    """
    Calculate Stochastic Oscillator.
    Returns: (percent_k, percent_d)
    """
    lowest_low = low.rolling(window=k_period).min()
    highest_high = high.rolling(window=k_period).max()
    
    # Avoid division by zero if highest_high == lowest_low
    range_series = highest_high - lowest_low
    percent_k = 100 * ((close - lowest_low) / range_series)
    percent_k = percent_k.replace([np.inf, -np.inf], np.nan).fillna(50)
    
    percent_d = percent_k.rolling(window=d_period).mean()
    return percent_k, percent_d
