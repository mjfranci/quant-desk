# Quant Hedge Fund Dashboard 📈

WORK IN PROGRESS - LOTS OF BUGS - NOT READY FOR USE YET - COPY IF YOU WANT
A local, premium TradingView clone and quantitative research workbench. It integrates real-time interactive charting, walk-forward parameter sweeps backtesting, simulated paper trading, background indicator alerts, and an autonomous **Claude AI Strategy Agent** bound to quant workspaces.

---

## Folder Map

```
dashboard/
├── backend/            # Python FastAPI backend server
│   ├── indicators/     # Core technical overlays & oscillator math
│   ├── main.py         # REST & WebSockets router entrypoint
│   └── agent.py        # Claude strategy multi-agent execution framework
├── frontend/           # Vite / React / TypeScript web client
│   ├── src/components/ # Dashboard modules (Chart, Watchlist, Backtest, Paper, Agent)
│   └── src/App.tsx     # Application layout entrypoint
└── quant/              # Quant Hedge Fund team project directories
    ├── projects/       # Active project briefs and historical registry logs
    └── roles/          # Individual agent personas (Fundamental, Technical, Risk, etc.)
```

---

## ⚡ Quick Start Setup

Follow these steps to set up the project locally on your machine.

### Prerequisites
- **Python 3.8+**
- **Node.js 18+** & **npm**

---

### Step 1: Set Up the Backend API

Run all commands from the **project root directory** (the `dashboard/` folder):

1. Create and activate a Python virtual environment:
   * **Windows (PowerShell)**:
     ```powershell
     python -m venv backend/.venv
     backend/.venv\Scripts\Activate.ps1
     ```
   * **macOS/Linux**:
     ```bash
     python -m venv backend/.venv
     source backend/.venv/bin/activate
     ```
2. Install dependencies:
   ```bash
   pip install -r backend/requirements.txt
   ```
3. Copy the environment template and configure your settings:
   ```bash
   copy backend\.env.template backend\.env
   # Or on macOS/Linux: cp backend/.env.template backend/.env
   ```
   Open `backend/.env` and configure:
   * `ANTHROPIC_API_KEY="your-key-here"` (for Strategy AI Agent)
   * `DASHBOARD_USERNAME="admin"` (custom admin username, defaults to "admin")
   * `DASHBOARD_PASSWORD="your-secure-password"` (custom admin password, defaults to "admin")
4. Generate sample historical test data:
   ```bash
   python backend/generate_test_data.py
   ```
   This creates `btc_test_data.csv` inside your `backend/` folder.
5. Start the FastAPI server:
   ```bash
   uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
   ```

---

### Step 2: Set Up the Frontend Client

1. Open a new terminal window and navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Run the development web client:
   ```bash
   npm run dev
   ```
4. Open the link displayed in your terminal (typically [http://localhost:5173](http://localhost:5173)) in your web browser.

---

## 🚀 How to Use the Dashboard (First-Time Guide)

Once you load the app, here is how to navigate and use its features:

### 1. Load Historical Candle Data
* In the top-right header, click the **Import CSV** button.
* In the **Absolute File Path** input, paste the absolute path to the generated `btc_test_data.csv` (e.g. `C:/Users/yourname/.../dashboard/backend/btc_test_data.csv`).
* Set **Assign Symbol** to `BTCUSDT` and select **CSV Base Frequency** as `1 hour` (`1h`).
* Click **Load & Cache**. The chart will immediately render the generated historical candle bars!

### 2. Live Paper Trading Simulation
* Go to the **Live Paper Trading** tab in the bottom pane.
* Select a broker profile (e.g., Binance, Coinbase, Alpaca) to apply different commission/slippage profiles.
* Type a quantity and click **Market BUY** or **Market SELL**. Real-time execution logs and portfolio stats (Cash, Equity, Unrealized PNL) will update automatically.

### 3. Walk-Forward Parameter Optimization
* Go to the **Walk-Forward Optimization Backtester** tab in the bottom pane.
* Choose a strategy (e.g., SMA Crossover, RSI Mean Reversion) and specify a parameter grid (e.g., fast periods `5, 10, 15` and slow periods `20, 30, 40`).
* Adjust splits, train ratio, and anchor settings. Click **Run Backtest**.
* The screen will update showing Out-of-Sample metrics, Sharpe ratio, an interactive equity curve chart, train optimizer logs, and complete transaction lists.

### 4. Interactive Strategy AI Agent
* Click the **Claude AI Agent** tab in the right sidebar.
* Create a session using the creator form.
* Click one of the **Quant Projects** pills (e.g. *ETH RSI Mean Reversion*) underneath the sessions to bind the session. Bounding a project injects the project's design brief directly into Claude's system context.
* Query the agent in natural language, for example:
  * `"List files in my workspace"`
  * `"Evaluate a SMA Crossover on BTCUSDT 1h using fast=10 and slow=30"`
  * `"Based on my active project brief, what indicators should I chart?"`

---

## 🌐 Connecting Over Local Intranet

To connect to the dashboard from another machine on your local network:

1. **Find the Host IP Address**:
   On the host machine running the servers:
   * **Windows**: Open terminal and run `ipconfig` to find your local IPv4 address (e.g., `192.168.1.50`).
   * **macOS/Linux**: Open terminal and run `ifconfig` or `ip a`.
2. **Run Backend (Intranet-enabled)**:
   The backend automatically binds to `0.0.0.0` by default, listening to port `8000` on all local network interfaces.
3. **Run Frontend with `--host`**:
   Start the frontend client with the `--host` flag:
   ```bash
   npm run dev -- --host
   ```
4. **Access from Client Device**:
   On your other intranet-connected device, open a browser and go to `http://<host-ip-address>:5173`.
5. **Adjust Backend Connection IP**:
   Once loaded in the browser, verify or update the **Backend IP** text box in the header toolbar to point to the host IP: `http://<host-ip-address>:8000`. The client will automatically refresh and route Websockets/API traffic through the local network.

---

## 🔒 Server Security & Authentication

All API endpoints and WebSocket live feeds are secured by HTTP Basic Authentication to prevent unauthorized access when hosting the dashboard on a local intranet or remote server.

### 1. Default Credentials
By default, the backend uses:
* **Username**: `admin`
* **Password**: `admin`

If no custom credentials are set in `.env`, these defaults are automatically active.

### 2. Customizing Credentials
To set your own secure credentials, open your `backend/.env` file and configure:
```env
DASHBOARD_USERNAME=your_username
DASHBOARD_PASSWORD=your_secure_password
```
Restart your FastAPI backend server after updating these variables to apply the changes.

### 3. Authenticating in the UI
* Upon loading the page for the first time, the web client will automatically display a **Server Access Credentials** modal when it encounters a `401 Unauthorized` response.
* Enter your configured username and password and click **Authenticate & Save**.
* The client will save your credentials to `localStorage` (base64-encoded) and refresh the page to authenticate all active REST API requests and WebSocket subscriptions.
* You can review or edit credentials at any time by clicking the **Credentials** lock icon in the top header toolbar. The lock icon turns green when authentication is successfully established.

