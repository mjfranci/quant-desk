import pandas as pd
import numpy as np
import os
from datetime import datetime, timedelta

def generate_csv():
    # Set seed for reproducible test data
    np.random.seed(42)
    
    # 500 bars of 1-hour data
    end_time = datetime.now()
    start_time = end_time - timedelta(hours=500)
    timestamps = [ (start_time + timedelta(hours=i)).strftime('%Y-%m-%d %H:%M:%S') for i in range(500) ]
    
    price = 65000.0
    opens = []
    highs = []
    lows = []
    closes = []
    volumes = []
    
    for i in range(500):
        change = np.random.normal(0.0005, 0.005) # slight upward drift
        open_val = price
        close_val = price * (1 + change)
        high_val = max(open_val, close_val) * (1 + abs(np.random.normal(0.001, 0.002)))
        low_val = min(open_val, close_val) * (1 - abs(np.random.normal(0.001, 0.002)))
        vol_val = np.random.uniform(50.0, 500.0)
        
        opens.append(round(open_val, 2))
        highs.append(round(high_val, 2))
        lows.append(round(low_val, 2))
        closes.append(round(close_val, 2))
        volumes.append(round(vol_val, 2))
        
        price = close_val
        
    df = pd.DataFrame({
        "timestamp": timestamps,
        "open": opens,
        "high": highs,
        "low": lows,
        "close": closes,
        "volume": volumes
    })
    
    csv_path = os.path.join(os.path.dirname(__file__), "btc_test_data.csv")
    df.to_csv(csv_path, index=False)
    print(f"Generated sample historical CSV at: {os.path.abspath(csv_path)}")

if __name__ == "__main__":
    generate_csv()
