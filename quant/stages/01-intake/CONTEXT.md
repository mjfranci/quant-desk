# Stage 01: Intake

Scope the project, assign a unique ID, select relevant roles, and write the project brief.

## Inputs

| Source | File/Location | Section/Scope | Why |
|--------|--------------|---------------|-----|
| User | (conversation) | Project type, ticker/market, goal | Defines this project instance |
| Shared | `../../agent-identity/coach-identity.md` | Full file | Governs all responses |
| Shared | `../../roles/` | Directory listing only | Agent selects which roles are needed |
| Shared | `../../projects/active/registry.json` | Full file | Assign PROJECT_ID without collision; surface any Stage 04 projects running autonomously |

## Process

1. Check registry for any Stage 04 projects currently running autonomously -- surface their status before proceeding
2. Extract project type from user's goal: `strategy-creation`, `strategy-testing`, or `market-analysis`
3. Assign PROJECT_ID: `{{TICKER}}-{{SLUG}}-{{DATE}}` (e.g. `aapl-momentum-2026-06-07`)
4. Select which analyst and decision roles are relevant to this project type
5. Confirm scope and selected roles with the user -- one question only
6. Write project brief to `projects/active/{{PROJECT_ID}}/brief.md`
7. Add entry to `projects/active/registry.json`

## Outputs

| Artifact | Location | Format |
|----------|----------|--------|
| Project brief | `../../projects/active/{{PROJECT_ID}}/brief.md` | Project type, goal, ticker/market, selected roles, constraints |
| Registry entry | `../../projects/active/registry.json` | JSON: id, title, type, stage, mode, last-active |
