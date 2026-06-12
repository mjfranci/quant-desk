# Artifact Types

Reference for what each artifact must contain and how to produce it.

---

## thesis.md

A trade thesis is a falsifiable written argument for a specific position.

Required sections:
- **Direction:** Long or Short -- one word, one sentence of reasoning
- **Thesis:** Two to three sentences. Specific price drivers. Not "the stock looks good."
- **Entry zone:** Specific price range
- **Stop loss:** Specific price and reasoning
- **Targets:** One or two price targets with conditions
- **Invalidation:** One specific condition that proves the thesis wrong
- **Time horizon:** Expected holding period

---

## strategy.py

A Python strategy class compatible with the dashboard backtest engine.

Required structure:
```python
class Strategy:
    def __init__(self, params: dict):
        # Store parameters
        pass

    def on_bar(self, bar: dict, portfolio: dict) -> str | None:
        # Return 'buy', 'sell', or None
        pass
```

- `bar` contains: `open`, `high`, `low`, `close`, `volume`, `timestamp`
- `portfolio` contains: `cash`, `position`, `entry_price`
- Must include a docstring describing the strategy logic and parameters

---

## backtest-report.md

Required sections:
- **Parameters:** Strategy parameters used in the run
- **Date range:** Start and end date of the backtest
- **Results table:** Total return, Sharpe ratio, max drawdown, win rate, number of trades
- **Equity curve:** ASCII representation or description
- **Interpretation:** Two to three sentences on what the results mean
- **Recommendations:** Suggested parameter adjustments or next steps

---

## indicator-config.json

JSON array of indicator objects for the dashboard chart view.

```json
[
  {
    "name": "EMA",
    "params": { "period": 20 },
    "color": "#2196F3",
    "overlay": true
  },
  {
    "name": "RSI",
    "params": { "period": 14 },
    "color": "#FF5722",
    "overlay": false
  }
]
```

- `overlay: true` -- draws on the price chart
- `overlay: false` -- draws in a separate pane below

---

## analysis-report.md

Required sections:
- **Summary:** One sentence conclusion
- **Market environment:** Macro and sector context
- **Key findings:** Two to four bullet points from analyst reports
- **Actionable interpretation:** What this means for the user's current or planned positions
- **Watch list:** One or two upcoming events or levels to monitor
