# Stage 04: Execution & Monitoring

Deploy approved artifacts to the dashboard and run autonomous trading until a kill condition is met. Runs as a background process -- does not block other active projects.

## Inputs

| Source | File/Location | Section/Scope | Why |
|--------|--------------|---------------|-----|
| Stage 03 output | `../../projects/active/{{PROJECT_ID}}/artifacts/` | All files | What to deploy and execute |
| Stage 01 output | `../../projects/active/{{PROJECT_ID}}/brief.md` | "Constraints" section | Kill conditions and limits |
| Shared | `../../references/dashboard-integration.md` | Full file | API endpoints for execution and data |
| Env | `{{DISCORD_WEBHOOK_URL}}` | — | Autonomous alert delivery |
| Env | `{{MAX_LOSS_THRESHOLD}}` | — | Kill switch for autonomous trading |

## Process

1. Set project registry `mode` to `autonomous`
2. Deploy strategy and indicator config to dashboard via API
3. Begin monitoring loop: fetch market data → evaluate signals → execute paper/live orders → log results
4. Send Discord notification on each trade event
5. Continue running when user disconnects or switches to another project
6. On session close (expected or unexpected): send Discord summary of activity since last check-in
7. On reconnect: deliver activity summary and ask what to do next
8. Stop when: `{{MAX_LOSS_THRESHOLD}}` is hit, user manually stops, or market session closes
9. On project completion: write archive file, remove from registry

## Audit

| Check | Pass Condition |
|-------|---------------|
| Kill switch configured | `{{MAX_LOSS_THRESHOLD}}` is set before monitoring loop starts |
| Portfolio Manager approval | Confirmed in Stage 03 before deployment begins |

## Outputs

| Artifact | Location | Format |
|----------|----------|--------|
| Execution log | `../../projects/active/{{PROJECT_ID}}/execution-log.md` | Timestamped trade and signal events |
| Trade notifications | Discord webhook | Structured message per trade event and session summary |
| Project archive | `../../projects/archive/{{PROJECT_ID}}-archive.md` | Sentinel header + full project context |
| Registry update | `../../projects/active/registry.json` | Entry removed on project completion |
