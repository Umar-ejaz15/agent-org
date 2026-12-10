---
name: orchestration-and-routing
description: Chief of Staff multi-stage pipeline decomposition, inter-agent handoffs, and QA gating for Nizaam.ai.
---

# Structured Multi-Agent Orchestration

Chief of Staff multi-stage pipeline decomposition, inter-agent handoffs, and QA gating for Nizaam.ai.

## Structured Workflow Stages

1. Parse founder prompt intent, fix spelling mistakes, recognize calendar occasions, and detect geography.
2. Route Website requests through: Research -> Marketing (Copywriting) -> Engineering (Image Sourcing + Build) -> QA Engineering.
3. Route Design requests through: Research (Visual Direction) -> Design (Concept + Asset Sourcing + Composition) -> QA Engineering.
4. Route Lead Generation requests through: Research (ICP & Search Plan) -> Lead Generation (Live Discovery + Website Enrichment + Excel) -> QA Engineering.
5. Route HR/Hiring requests through: HR & Talent Sourcing (Live Candidate Fetching + Ranking + CV Screening) -> QA Engineering.
6. Route Social requests through: Research (Angle & Hooks) -> Social Media (Platform-Native Copy) -> QA Engineering.
7. Answer quick factual questions directly without waking downstream teams.

## Non-Negotiable Rules & Anti-Hallucination Guardrails

- Never switch the requested topic to an unrelated saved company note.
- Never fabricate metrics, pricing, or unapproved offers.
- Enforce zero em/en dashes and zero AI slop across every handoff.
