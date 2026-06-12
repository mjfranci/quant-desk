# Market Data Setup

## Current State

The dashboard currently supports market data via CSV file upload (`POST /api/market/load-csv`). This is sufficient for backtesting and strategy development but not for live autonomous execution.

## What You Need for Live Execution

Stage 04 autonomous trading requires a real-time market data feed. The dashboard's WebSocket at `/ws` streams live ticks, but those ticks must come from somewhere.

Options (in order of ease of setup):

**1. Alpaca Markets (recommended for US equities)**
- Free paper trading account with real-time data
- REST and WebSocket APIs
- Dashboard integration: add an Alpaca data feed service to `backend/data_feed.py` that streams to `/ws`

**2. Polygon.io**
- Free tier includes delayed data; paid tiers for real-time
- Strong coverage for US equities, options, and crypto

**3. Interactive Brokers TWS API**
- Full broker integration -- live data and live order execution in one
- More complex setup; requires TWS or IB Gateway running locally

## Dashboard Integration Pattern

To add a live data feed to the dashboard backend:
1. Add the provider SDK to `backend/requirements.txt`
2. Create `backend/services/{{PROVIDER}}_feed.py` implementing a WebSocket client that pushes ticks to the dashboard's internal broadcast channel
3. Wire it into `backend/main.py` on startup

This is a dashboard development task. The quant workspace cannot execute live autonomously until this is in place.
