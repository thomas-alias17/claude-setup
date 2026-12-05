---
name: pull-request-review
description: Review a pull request and its comments. Use only when the user asks for it or another skill calls it (deep-pr-review, deep-review-pass). Read-only: never implements, edits files or produces diffs. Cost: medium (4 subagents when run directly, none when called by another skill).
argument-hint: "[pr-number]"
---

Review a pull request and all its comments, provide a detailed review of potential issues / bugs / improvements, in a non-verbose way.

This skill is read-only end to end. It reads and reports; it never fixes, pushes, replies, or resolves, on bot threads or human ones. Acting on the findings is separate work, done by a different agent session or by you.

If the repo has its own `pull-request-review` skill under `.claude/skills/`, follow that one instead of this file.

## Non-negotiable rules

- Never implement, edit files, or produce diffs.
- Never post anything to GitHub. The output is a draft for the developer to read and post.

## Workflow

0. **Read every linked source before reviewing code. Mandatory, never skipped.** Collect every link and ref from the PR title, body, branch name, commits and comments: issue tracker tickets (Linear, Jira, GitHub issues), Sentry issues, Figma, Notion, related PRs. For each ticket, read the description **and all comments**; load the tracker's tools with `ToolSearch` when they are deferred. The latest decision in the comments is the spec, not the original description. Judge the diff against it, and never report as a bug behavior the ticket asks for. Start the output with one line per source read (`ABC-123: read, 14 comments`). If a source can't be opened, say so on that line and mark every finding that depends on it as unverified.
1. Read the repo's instructions and the docs for each system the diff touches: `CLAUDE.md`, `.claude/rules/`, and any docs index (`docs/index.md`, `docs/README.md`) with its topic pages. Lets you catch issues the diff alone doesn't show.
2. Read the PR comments carefully; list each as a checklist item
3. Do NOT run tests
4. **Review every lens below**, with subagents when possible (see Subagents). Verify each subagent finding in code yourself before keeping it.
5. Output a concise summary (no AI preamble) to the CLI, suitable for the developer to post as a PR reply
6. For each issue you find, add a severity score next to it, and order your final message by severity score (out of 10) descending
7. Avoid NIT comments, or any feedback with score < 5.

## Lenses

Security, cost, latency, cross-repo and big picture come first; never skip them.

- **Security**: what the change makes reachable and by whom. Routes, middleware, auth, rate limits, domain scoping, input validation, mass assignment, injection, data leaks (PII, private data), secrets.
- **Cost**: infrastructure, cloud resources, storage, egress, API calls, jobs or queue volume the change adds, and whether a cheaper design reaches the same result. Cite the provider's pricing or service doc.
- **Latency**: work added to the request path, external calls in the web flow, each new or changed query and the index covering it (migrations or schema files), N+1, unbounded result sets, worker memory.
- **Cross-repo**: anything another repo reads (config sent to clients, API fields, payloads, webhooks, env vars, shared tables). In the sibling repos the project CLAUDE.md lists as consumers (skip this lens when it lists none), `git -C ../<repo> grep <key>` and read each consumer at its default branch, checking 0, empty and null.
- **Big picture**: does the change meet the latest ticket decision, is there a simpler design that does, does it extend the existing flow instead of adding a parallel one.
- **Correctness**: bugs, async ordering (A then B then A, duplicate or out-of-order delivery, a flag flipped during a delay), over-engineering.

## Subagents

If you are already a subagent (for example dispatched by `deep-pr-review`), apply every lens yourself and spawn nothing.

Otherwise, after steps 0 to 2, run `git fetch origin pull/<n>/head:refs/remotes/pr/<n>` and launch four Agent subagents in one message, one per lens: Security, Cost, Latency, Cross-repo. Give each the PR number and URL, the lens text above, the sources and docs you read, how to read code (`gh pr diff <n>`, `git show pr/<n>:<path>`, base via `git show origin/<base>:<path>`), the rules (read-only, no tests, no checkout, no posting, only what the PR introduces), the severity cut-off and the block format below, with the code path or doc used as evidence. Cover Big picture and Correctness yourself while they run.

Skip the subagents only when the diff has no code or config (docs or markdown only); then apply the lenses yourself.

## Only report what the PR introduces

Would this be equally broken on the base branch? Then drop it. Don't report it, don't note it as pre-existing. Check the base branch before claiming otherwise.

## One block per issue

Title + severity, then:

- **Problem:** what breaks, under 30 words.
- **Line:** `path/to/file:NN` + the offending code.
- **Fix:** the minimal edit, as code.

Code doesn't count toward the word limit. No alternatives, no caveats.
