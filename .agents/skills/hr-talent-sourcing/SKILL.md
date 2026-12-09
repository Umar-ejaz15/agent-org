---
name: hr-talent-sourcing
description: Fetches real public candidates live from GitHub, LinkedIn/web search, and developer/design communities and renders full interactive candidate profiles directly in the app.
---

# Live Talent Sourcing, Candidate Display & CV Screening

Fetches real public candidates live from GitHub, LinkedIn/web search, and developer/design communities and renders full interactive candidate profiles directly in the app.

## Structured Workflow Stages

1. Parse target role, required skills, seniority, and cities.
2. Execute live multi-source candidate search (GitHub Users API + live Serper/web profile search + Dev.to/StackOverflow).
3. Hydrate real profiles (name, avatar, bio, company, location, repos, public contact, profile URL).
4. Rank candidates against role scorecard, screen any attached CVs, and render interactive Candidate Cards + Excel export directly in the website.

## Non-Negotiable Rules & Anti-Hallucination Guardrails

- NEVER fabricate a candidate name, profile URL, or employer.
- Display ALL real fetched people directly in the app UI — never just raw links.
- Clearly label salary ranges as market estimates.
