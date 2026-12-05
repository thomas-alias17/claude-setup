---
name: sentry-issue-fix
description: Investigate and fix production issues from Sentry, then map findings to concrete code changes and optional handoff notes for Linear. Use when requests include a Sentry issue URL/ID, ask for root cause analysis, ask to fix a production incident, or ask to connect Sentry findings with a Linear engineering task. MCP usage in this skill is read-only. Cost: medium (one session, no subagents).
---

## Goal
Convert a Sentry incident into a verified repository fix with concise RCA evidence.

## Workflow
1. Intake incident context.
   - Prefer full Sentry issue URLs.
   - Capture impacted environment, release, and recency expectations.
2. Gather evidence.
   - Use the Sentry MCP `get_issue_details` tool for stacktrace and issue metadata.
   - Use the Sentry MCP `search_issue_events` tool to constrain to relevant windows and environments.
   - Use the Sentry MCP `get_issue_tag_values` tool for impact dimensions (`environment`, `release`, `url`, `browser`, `os` as needed).
   - If root cause is unclear or user explicitly requests AI RCA, run the Sentry MCP `analyze_issue_with_seer` tool.
3. Form root-cause statement.
   - State failing behavior.
   - State triggering condition.
   - State exact code-level cause linked to local files.
4. Implement and validate fix.
   - Apply the smallest safe code change first.
   - Add/update regression tests.
   - Run targeted test commands before broader checks.

## Guardrails
- Do not infer impact scope from a single event when aggregate tag data is available.
- Do not close an incident path without at least one reproducible or test-backed validation path.
- Call out uncertainty explicitly when logs are incomplete.
- Treat Sentry and Linear calls as read-only in this workflow.

## Reference
Use `references/rca-template.md` for structured incident summaries.
