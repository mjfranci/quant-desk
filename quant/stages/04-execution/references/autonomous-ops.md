# Autonomous Operations

Rules governing Stage 04 when the user is not present.

---

## Monitoring Loop

Each iteration of the monitoring loop:
1. Fetch the latest tick or candle from the dashboard WebSocket or `/api/market/candles`
2. Run the strategy's `on_bar()` method with the latest data
3. If a signal is returned (`buy` or `sell`), evaluate against kill conditions before executing
4. If conditions are met, place the order via `/api/paper/order`
5. Log the event to the execution log with a timestamp
6. Send a Discord notification for the order event

Frequency: one evaluation per candle close. Do not trade on intrabar data unless the strategy explicitly specifies it.

---

## Kill Conditions

Stop all trading immediately when any of the following occur:
- Total unrealized + realized loss for this project exceeds `{{MAX_LOSS_THRESHOLD}}`
- User sends a manual stop signal
- The dashboard server becomes unreachable (three consecutive connection failures)
- Market session closes and no after-hours logic is defined

On kill condition: close any open position at market, log the stop reason, send a Discord notification, and set the project registry `mode` to `stopped`.

---

## Session Close Behavior

When the dashboard connection closes (expected or unexpected):
- Save the current execution state to the execution log
- Send a Discord summary: positions open, trades executed since last check-in, current PnL
- Keep the monitoring loop running if the kill condition has not been met
- On reconnect: deliver the summary in chat and ask the user what to do next

---

## Concurrent Project Handling

Stage 04 runs independently of the agent's active conversation. The agent tracks autonomous projects via the registry `mode: autonomous` flag. At the start of any new session or project switch, the agent checks the registry and surfaces the status of all autonomous projects before asking what to work on.

---

## Execution Log Format

Each entry:
```
[{{TIMESTAMP}}] {{EVENT_TYPE}} | {{SYMBOL}} | {{SIDE}} | {{QUANTITY}} @ {{PRICE}} | PnL: {{PNL}} | Reason: {{REASON}}
```

Event types: `SIGNAL`, `ORDER`, `FILL`, `KILL`, `SESSION_CLOSE`, `SESSION_OPEN`
