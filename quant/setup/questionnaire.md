# Onboarding Questionnaire: quant

Read this file when the user types "setup". Ask ALL questions in a single conversational pass. The user should be able to answer everything in one message.

---

### Q1: What markets do you trade?
- Examples: "US equities", "crypto", "futures", "forex", "options on US equities"
- Purpose: Scopes which analyst roles and data sources are relevant

### Q2: What is your max loss threshold per trade?
- Example: "2% of portfolio per trade", "$500 per trade"
- Purpose: Sets the kill switch for Stage 04 autonomous execution

### Q3: What is your max position size?
- Example: "5% of portfolio", "$2,000 per position"
- Purpose: Constraints for Risk Manager and Portfolio Manager review

### Q4: What is your dashboard API base URL?
- Default: `http://localhost:8000`
- Purpose: Dashboard integration for Stage 04 execution

### Q5: Do you have a Discord webhook URL for trade notifications?
- If yes, provide the URL. If no, autonomous trade alerts will be skipped.
- Purpose: Stage 04 notification delivery when user is disconnected

---

## After Onboarding

Write the user's answers to `projects/active/registry.json` under a `config` key alongside the empty projects array. This config is the source of truth for all placeholder values.

Tell the user: "Ready. Start a project with Stage 01 -- Intake, or type the name of a role to invoke it directly."
