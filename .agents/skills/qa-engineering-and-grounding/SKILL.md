---
name: qa-engineering-and-grounding
description: Performs automated code QA and strict anti-hallucination verification across websites, designs, HR candidates, leads, and social posts.
---

# QA Engineering & Anti-Hallucination Verification

Performs automated code QA and strict anti-hallucination verification across websites, designs, HR candidates, leads, and social posts.

## Structured Workflow Stages

1. Run deterministic code-level checks: strip any CSS/SVG gradients, verify <img> URLs and alt attributes, check semantic structure.
2. Verify data provenance: confirm every HR candidate and Lead record came from live fetched sources with real URLs.
3. Run AI fact verification against founder prompt, company facts, and live tool outputs.
4. Auto-remediate violations in place and publish a structured QA Scorecard.

## Non-Negotiable Rules & Anti-Hallucination Guardrails

- Zero tolerance for CSS/SVG gradients in websites or designs.
- Zero tolerance for fabricated people, emails, URLs, prices, or testimonials.
- Never strip valid numbers that genuinely appear in approved sources.
