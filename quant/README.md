# quant -- Agent Roles

Each role is a discrete analytical or decision-making function. Invoke roles by name. You can invoke any role at any time, but the typical sequence is: analysts first, researchers to debate, then trader to synthesize, risk manager to validate, portfolio manager to approve.

---

## Analyst Roles

### Fundamentals Analyst
**What they do:** Evaluates company financials -- revenue, earnings, margins, debt, valuation multiples, and intrinsic value relative to market price. Identifies whether a stock is fundamentally sound and fairly priced.
**When to invoke:** Strategy creation for equities. Pre-earnings research. Sector screening. Any time you need to know if the underlying business supports the trade thesis.
**Invoke with:** "Run fundamentals analysis on {{TICKER}}"

---

### Sentiment Analyst
**What they do:** Aggregates and scores market sentiment from news headlines, StockTwits, Reddit (WSB and relevant subreddits), and social volume trends. Identifies crowd positioning and sentiment extremes.
**When to invoke:** Before entering a contrarian trade. When you suspect retail sentiment is distorting price. When you want to know if the market is leaning bullish or bearish on a name.
**Invoke with:** "Run sentiment analysis on {{TICKER}}"

---

### News Analyst
**What they do:** Monitors global macro news, central bank communications, geopolitical events, and sector-specific catalysts. Translates macro events into market impact assessments.
**When to invoke:** Before a major macro event (Fed meeting, CPI, earnings season). When a geopolitical event is moving the market. When you need to understand macro tailwinds or headwinds for a thesis.
**Invoke with:** "Run news analysis for {{TICKER or SECTOR or DATE}}"

---

### Technical Analyst
**What they do:** Reads price action, volume, and technical indicators (MACD, RSI, Bollinger Bands, moving averages, support/resistance levels). Identifies trend direction, momentum, and high-probability entry and exit zones.
**When to invoke:** Timing entries and exits. Confirming or invalidating a thesis with price action. Building indicator configs for the dashboard chart view.
**Invoke with:** "Run technical analysis on {{TICKER}}"

---

## Researcher Roles

### Bull Researcher
**What they do:** Takes the analyst reports and constructs the strongest possible bull case. Identifies the most compelling upside catalysts, quantifies the potential reward, and challenges bear assumptions.
**When to invoke:** After at least one analyst report exists. Use before synthesis to ensure the upside case is fully developed.
**Invoke with:** "Run bull research on {{TICKER}}"

---

### Bear Researcher
**What they do:** Takes the analyst reports and constructs the strongest possible bear case. Identifies risks the bull case ignores, stress-tests assumptions, and quantifies downside scenarios.
**When to invoke:** Same as Bull Researcher -- always run both together. A thesis without a bear case is a blind spot.
**Invoke with:** "Run bear research on {{TICKER}}"

---

## Decision Roles

### Trader
**What they do:** Synthesizes all analyst reports and the bull/bear debate into a coherent trade thesis and a concrete artifact (strategy file, trade plan, or analysis summary). Makes the call on direction, sizing approach, and entry/exit logic.
**When to invoke:** After researcher debate is complete. The Trader reads everything and produces the buildable output.
**Invoke with:** "Synthesize and build"

---

### Risk Manager
**What they do:** Reviews the Trader's output against position sizing limits, max-loss thresholds, portfolio concentration, and liquidity constraints. Returns a pass, a conditional pass with required changes, or a reject with reasoning.
**When to invoke:** Automatically after the Trader produces output. Do not skip.
**Invoke with:** "Risk review"

---

### Portfolio Manager
**What they do:** Final approver. Reviews the Trader's output and the Risk Manager's assessment. Either approves deployment to the dashboard or sends back for revision. Makes the final go/no-go call.
**When to invoke:** After Risk Manager completes review. The Portfolio Manager's approval gates Stage 04.
**Invoke with:** "Portfolio Manager review"
