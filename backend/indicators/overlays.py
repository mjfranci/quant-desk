import pandas as pd
import numpy as np

def sma(series: pd.Series, period: int) -> pd.Series:
    """Calculate Simple Moving Average (SMA)."""
    return series.rolling(window=period).mean()

def ema(series: pd.Series, period: int) -> pd.Series:
    """Calculate Exponential Moving Average (EMA)."""
    return series.ewm(span=period, adjust=False).mean()

def vwap(df: pd.DataFrame) -> pd.Series:
    """
    Calculate Volume Weighted Average Price (VWAP).
    Expects df with columns: 'high', 'low', 'close', 'volume'.
    Assumes cumulative calculation over the loaded dataset.
    """
    typical_price = (df['high'] + df['low'] + df['close']) / 3.0
    tp_v = typical_price * df['volume']
    cumulative_tp_v = tp_v.cumsum()
    cumulative_volume = df['volume'].cumsum()
    
    # Avoid division by zero
    vwap_series = cumulative_tp_v / cumulative_volume
    return vwap_series.replace([np.inf, -np.inf], np.nan).fillna(method='ffill')

def bollinger_bands(series: pd.Series, period: int = 20, std_dev: float = 2.0):
    """
    Calculate Bollinger Bands.
    Returns: (lower_band, middle_band, upper_band)
    """
    middle = series.rolling(window=period).mean()
    std = series.rolling(window=period).std()
    upper = middle + (std_dev * std)
    lower = middle - (std_dev * std)
    return lower, middle, upper
