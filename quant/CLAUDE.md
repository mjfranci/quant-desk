# quant

Multi-agent hedge-fund team for a retail trader -- analyst roles, researcher debate, strategy build, and autonomous live execution, integrated with the local trading dashboard.

## Folder Map

```
quant/
├── CLAUDE.md                   (you are here)
├── CONTEXT.md                  (task routing)
├── README.md                   (role descriptions and when to invoke each)
├── setup/
│   └── questionnaire.md        (onboarding -- markets, risk limits, API config)
├── agent-identity/
│   └── coach-identity.md       (how the agent communicates)
├── roles/                      (one file per agent role)
├── projects/
│   ├── active/                 (one folder per in-progress project)
│   │   └── registry.json       (all active projects and their current stage)
│   └── archive/                (completed project files with sentinel header)
├── stages/
│   ├── 01-intake/              (scope and brief a new project)
│   ├── 02-intelligence/        (analyst reports and researcher debate)
│   ├── 03-synthesis/           (build trade thesis and strategy artifacts)
│   └── 04-execution/           (deploy, trade, and monitor autonomously)
└── references/
    └── dashboard-integration.md (API endpoints and data schema)
```

## Triggers

| Keyword | Action |
|---------|--------|
| `setup` | Run onboarding questionnaire |
| `status` | Show all active projects and their current stage |

### How `status` works

Read `projects/active/registry.json`. For each project, show: ID, title, current stage, mode (`active` or `autonomous`), last-active timestamp. Flag any Stage 04 projects running autonomously.

## Routing

| Task | Go To |
|------|-------|
| Start a new project | `stages/01-intake/CONTEXT.md` |
| Run analyst or researcher roles | `stages/02-intelligence/CONTEXT.md` |
| Build strategy artifacts | `stages/03-synthesis/CONTEXT.md` |
| Deploy and monitor live | `stages/04-execution/CONTEXT.md` |
| Learn about agent roles | `README.md` |

## What to Load

| Task | Load These | Do NOT Load |
|------|-----------|-------------|
| New project intake | `agent-identity/coach-identity.md`, `roles/` (listing only), `projects/active/registry.json` | Stage outputs, archive/ |
| Run analyst role | `agent-identity/coach-identity.md`, `roles/{{ROLE}}.md`, `projects/active/{{PROJECT_ID}}/brief.md` | Other role files, archive/ |
| Build artifacts | `agent-identity/coach-identity.md`, `roles/trader.md`, `roles/risk-manager.md`, `roles/portfolio-manager.md`, `projects/active/{{PROJECT_ID}}/research/`, `projects/active/{{PROJECT_ID}}/brief.md` | Analyst role files, references/ |
| Deploy and monitor | `agent-identity/coach-identity.md`, `projects/active/{{PROJECT_ID}}/artifacts/`, `projects/active/{{PROJECT_ID}}/brief.md`, `references/dashboard-integration.md` | roles/, research/ |
| Resume archived project | Archive file from `projects/archive/`, `agent-identity/coach-identity.md` | Everything else until scope confirmed |

## Stage Handoffs

Each stage writes output to the active project folder under `projects/active/{{PROJECT_ID}}/`. The next stage reads from there. Edit any output file between stages and the next stage picks up your edits.

Multiple projects can be at different stages simultaneously. Stage 04 runs as a background process and does not block work on other projects.
