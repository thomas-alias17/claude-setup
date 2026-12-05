---
name: notion-spec-delivery
description: Convert Notion requirements into actionable implementation and testable acceptance criteria in any repository, including handoff notes for Linear and related Sentry/Figma context when present. Use when requests include Notion links, ask to implement a spec, ask to clarify acceptance criteria, or ask to reconcile documentation with code behavior. MCP usage in this skill is read-only. Cost: medium (one session, no subagents).
---

## Goal
Turn Notion documentation into concrete code changes and verifiable acceptance outcomes.

## Workflow
1. Fetch and parse source material.
   - Use the Notion MCP `notion-fetch` tool on each relevant page/database URL.
   - Include discussions when interpretation risk is high.
   - Extract requirements, constraints, and explicit non-goals.
2. Normalize requirements.
   - Separate must-haves from optional guidance.
   - Detect conflicts between Notion text, existing behavior, and linked Linear ticket context.
   - Resolve ambiguous items before coding whenever possible.
3. Implement in repository.
   - Map each accepted requirement to concrete code changes.
   - Add or update tests for each behavior change.
   - Keep architecture aligned with repository conventions.
4. Verify and trace.
   - Confirm each implemented behavior maps back to a source requirement.
   - Record intentionally deferred requirements and rationale.

## Guardrails
- Do not treat narrative examples as strict requirements unless explicitly labeled.
- Do not mark items complete when they are only partially implemented.
- If Notion and Linear conflict, surface the conflict and ask for source-of-truth confirmation.
- Treat Notion, Linear, Sentry, and Figma calls as read-only in this workflow.

## Reference
Use `references/acceptance-traceability.md` to structure requirement mapping.
