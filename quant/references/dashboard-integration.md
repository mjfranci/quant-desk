# Dashboard Integration

The dashboard runs at `{{DASHBOARD_API_BASE}}` (default: `http://localhost:8000`). All market data, paper trading, and backtest operations go through this API.

## Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/market/load-csv` | Load historical OHLCV data from CSV file |
| GET | `/api/market/candles` | Fetch candles from the SQLite candles table |
| POST | `/api/backtest/run` | Run a single backtest against loaded data |
| POST | `/api/backtest/run_wfo` | Run a walk-forward optimization backtest |
| GET | `/api/paper/positions` | Get all open paper trading positions |
| POST | `/api/paper/order` | Place a paper trade order |
| GET | `/api/paper/wallet` | Get paper wallet balances |
| GET | `/api/watchlist` | Get current watchlist symbols |
| POST | `/api/alerts` | Create a price or indicator alert |
| DELETE | `/api/alerts/{id}` | Delete an alert |
| WS | `/ws` | WebSocket -- live price tick stream |

## SQLite Schema (relevant tables)

**candles:** `(id, symbol, timestamp, open, high, low, close, volume)`
**paper_positions:** `(id, symbol, side, quantity, entry_price, current_price, pnl)`
**paper_orders:** `(id, symbol, side, quantity, price, status, created_at)`
**paper_wallet:** `(id, broker, balance, updated_at)`
**alerts:** `(id, symbol, condition, threshold, webhook_url, triggered_at)`

## Integration Rules

- Always check that the dashboard server is running before Stage 04 begins. Health check: `GET {{DASHBOARD_API_BASE}}/api/watchlist` -- a 200 response confirms the server is up.
- Paper trading is the default for all Stage 04 execution. Do not switch to live trading without explicit user instruction.
- Indicator configs from Stage 03 are JSON objects with `name` and `params` fields matching the dashboard's supported indicator list.
- The WebSocket at `/ws` streams live ticks for all symbols in the watchlist. Subscribe by adding the symbol to the watchlist via `POST /api/watchlist`.
