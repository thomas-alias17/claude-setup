---
name: linear-ticket-orchestrator
description: Orchestrate end-to-end software engineering execution from a Linear issue, including linked Sentry incidents, Figma nodes/files, and Notion specs. Use when asked to pick up, triage, implement, test, or close a Linear ticket (for example "work on Ticket-123", "implement this Linear issue", or "close this task with Sentry/Figma/Notion context"). Coordinate cross-MCP context collection, implementation planning, code changes, validation, and handoff notes. MCP usage in this skill is read-only. Cost: medium (one session, no subagents).
---

## Goal
Execute a Linear issue as the primary delivery workflow for the current repository.

## Inputs to collect first
- Linear issue identifier or URL.
- Target outcome (bug fix, feature delivery, frontend implementation, investigation).
- Whether a manual update summary is needed for Linear comments.

## Phase 1: Intake and normalize task context
1. Fetch issue details with the Linear MCP `get_issue` tool.
2. Pull discussion context with the Linear MCP `list_comments` tool.
3. Extract acceptance criteria, constraints, and non-goals from issue text and comments.
4. Parse links and classify them using `references/link-routing.md`.
5. Resolve contradictions before coding; if unresolved, capture a clarification question for manual posting.

## Phase 2: Pull linked MCP context
1. For Sentry links, gather issue/event evidence first, then apply `sentry-issue-fix` for deep RCA and fix planning.
2. For Figma links, gather design context/screenshots first, then apply `figma-ui-implementation` for UI delivery.
3. For Notion links, fetch specifications and discussions first, then apply `notion-spec-delivery` for requirement extraction.
4. Merge all inputs into one implementation checklist:
- must-have criteria
- optional polish items
- blockers and open questions

## Phase 3: Execute in the repository
1. Follow the repo's `CLAUDE.md` and `.claude/rules/`.
2. Make minimal scoped edits; avoid unrelated refactors.
3. Add or update automated tests for behavior changes.
4. Run targeted validation first.

## Guardrails
- Do not mutate external systems from this workflow.
- Do not claim completion without test evidence, or an explicit explanation for skipped tests.
- Use absolute dates when documenting incidents, releases, or timeline-sensitive findings.
- Treat Linear, Sentry, Figma, and Notion calls as read-only in this workflow.
