# Discord Setup

Stage 04 sends trade notifications and session summaries to a Discord channel via webhook.

## Create a Webhook

1. Open Discord and go to the channel where you want trade alerts
2. Click the gear icon (Edit Channel) > Integrations > Webhooks > New Webhook
3. Name it (e.g. "quant-alerts"), optionally set an avatar
4. Click "Copy Webhook URL"
5. Paste the URL into your quant workspace setup when prompted for `{{DISCORD_WEBHOOK_URL}}`

## Message Format

**Trade event:**
```
[TRADE] AAPL | BUY 10 shares @ $182.45
Strategy: aapl-momentum-2026-06-07
PnL (open): +$23.50 (+1.3%)
Stop: $178.00 | Target: $192.00
```

**Session summary (sent on connection close):**
```
[SESSION CLOSE] aapl-momentum-2026-06-07
Duration: 4h 22m
Trades executed: 3 | Win: 2 | Loss: 1
Session PnL: +$47.20 (+2.6%)
Status: Monitoring continues
```

**Kill condition triggered:**
```
[KILL] aapl-momentum-2026-06-07
Reason: Max loss threshold reached (-5%)
All positions closed. Monitoring stopped.
Final PnL: -$143.00 (-5.0%)
```

## Verify It Works

Before Stage 04 begins, the agent sends a test message:
`[QUANT] {{PROJECT_ID}} monitoring started. Kill threshold: {{MAX_LOSS_THRESHOLD}}.`

If this message does not appear in Discord, do not proceed with autonomous execution.
