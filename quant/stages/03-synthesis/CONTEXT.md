# Stage 03: Synthesis & Build

Synthesize research into a trade decision and produce the approved artifacts.

## Inputs

| Source | File/Location | Section/Scope | Why |
|--------|--------------|---------------|-----|
| Stage 02 output | `../../projects/active/{{PROJECT_ID}}/research/` | All files | Full analyst and researcher output |
| Stage 01 output | `../../projects/active/{{PROJECT_ID}}/brief.md` | "Project type" and "Constraints" | Determines which artifacts to produce |
| Shared | `../../roles/trader.md` | Full file | Synthesis framework |
| Shared | `../../roles/risk-manager.md` | Full file | Validation criteria |
| Shared | `../../roles/portfolio-manager.md` | Full file | Approval criteria |
| Shared | `../../agent-identity/coach-identity.md` | Full file | Governs all responses |

## Process

1. Trader reads all research and produces a draft artifact set based on project type
2. Present draft to user for steering before writing to disk
3. Incorporate user feedback
4. Risk Manager reviews draft against position sizing and loss threshold constraints
5. If Risk Manager returns conditions, revise and re-present to user
6. Portfolio Manager gives final approval or rejects with specific reasoning
7. Write approved artifacts to the project artifacts folder

## Checkpoints

| After Step | Agent Presents | Human Decides |
|------------|---------------|---------------|
| 1 | Draft trade thesis and proposed artifacts | Steering before artifacts are written |
| 4 | Risk Manager assessment | Whether to revise or proceed to Portfolio Manager |

## Audit

| Check | Pass Condition |
|-------|---------------|
| Thesis is falsifiable | Brief states one specific condition that would make the trade wrong |
| Stop loss defined | Specific price level in the strategy file or thesis |
| Risk Manager passed | Decision is Pass or Conditional Pass with conditions resolved |
| Portfolio Manager approved | Explicit approval before artifacts are finalized |

## Outputs

| Artifact | Location | Format | Project types |
|----------|----------|--------|---------------|
| Trade thesis | `../../projects/active/{{PROJECT_ID}}/artifacts/thesis.md` | Markdown | `strategy-creation`, `strategy-testing` |
| Strategy file | `../../projects/active/{{PROJECT_ID}}/artifacts/strategy.py` | Python | `strategy-creation`, `strategy-testing` |
| Backtest report | `../../projects/active/{{PROJECT_ID}}/artifacts/backtest-report.md` | Markdown | `strategy-testing` |
| Indicator config | `../../projects/active/{{PROJECT_ID}}/artifacts/indicator-config.json` | JSON | `strategy-creation` |
| Analysis report | `../../projects/active/{{PROJECT_ID}}/artifacts/analysis-report.md` | Markdown | `market-analysis` |
