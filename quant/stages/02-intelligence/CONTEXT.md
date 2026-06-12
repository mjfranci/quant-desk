# Stage 02: Intelligence

Run analyst and researcher roles on demand to build the evidence base for a project.

## Inputs

| Source | File/Location | Section/Scope | Why |
|--------|--------------|---------------|-----|
| Stage 01 output | `../../projects/active/{{PROJECT_ID}}/brief.md` | Full file | Scope and constraints for this project |
| Shared | `../../roles/{{ROLE}}.md` | Full file | Role definition for whichever role the user invokes |
| Shared | `../../references/dashboard-integration.md` | "Endpoints" section | Fetch live market data from dashboard API |
| Shared | `../../agent-identity/coach-identity.md` | Full file | Governs all responses |

## Process

1. User invokes a role by name (e.g. "run technical analysis on AAPL")
2. Load the matching role file and the project brief
3. Execute the role's analytical framework against the project scope
4. Write the report to the project's research folder
5. After the report is written, ask: is there another role to run, or is intelligence gathering complete?
6. If the user invokes Bull or Bear Researcher, both must be run before moving to Stage 03
7. User decides when intelligence gathering is complete

## Checkpoints

| After Step | Agent Presents | Human Decides |
|------------|---------------|---------------|
| 4 | Completed analyst report | Whether to run another role or proceed to synthesis |

## Outputs

| Artifact | Location | Format |
|----------|----------|--------|
| Analyst report | `../../projects/active/{{PROJECT_ID}}/research/{{ROLE}}-report.md` | Structured findings per role definition |
