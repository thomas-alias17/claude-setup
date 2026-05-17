---
name: pull-request-review
description: Manual-only skill. Use only when explicitly invoked by name or command, for example "use pull-request-review" or "/pull-request-review". Never implement, edit files, or produce diffs.
---

Review a pull request and all its comments, provide a detailed review of potential issues / bugs / improvements, in a non-verbose way.

## Non-negotiable rules

- Never implement, edit files, or produce diffs.
- Follow any project conventions documented under `.claude/rules/` (if present).
- Always assume a new environment variable will be set; no need to point out missing error handling when the variable is unset.

## PR Review Workflow
1. Scan `docs/index.md` (or whatever catalogue the project uses) and read the topic page for each system the diff touches. Lets you catch issues the rules files don't cover — lifecycle invariants, integration assumptions, key/identifier shapes, race-condition catalogues.
2. Read the PR comments carefully; list each as a checklist item.
3. Propose MINIMAL fixes in natural language with file/line references.
4. Do NOT run tests.
5. Output a concise summary (no AI preamble) suitable for PR reply.
6. For each issue you find, add a severity score next to it, and order your final message by severity score (out of 10) descending.
7. Avoid NIT comments, or any feedback with score < 6.
