# quant

Multi-agent trading workspace -- from project intake through live autonomous execution.

## Task Routing

| Task Type | Go To | Description |
|-----------|-------|-------------|
| New project | `stages/01-intake/CONTEXT.md` | Scope the project and create the brief |
| Analysis | `stages/02-intelligence/CONTEXT.md` | Run analyst and researcher roles on demand |
| Build | `stages/03-synthesis/CONTEXT.md` | Produce trade thesis and strategy artifacts |
| Execute | `stages/04-execution/CONTEXT.md` | Deploy, monitor, and trade autonomously |

## Shared Resources

| Resource | Location | Contains |
|----------|----------|----------|
| Agent behavior | `agent-identity/coach-identity.md` | Rules governing all responses |
| Role definitions | `roles/` | One file per agent role |
| Dashboard API | `references/dashboard-integration.md` | Endpoints, SQLite schema, integration rules |
| Active projects | `projects/active/registry.json` | All in-progress projects and their stage |
