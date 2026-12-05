---
name: change-review
description: Review the working tree (committed and uncommitted changes) against the base branch. Use only when the user asks for it or another skill or workflow calls it (ship-feature, review-until-clean). Never edits files or runs tests. Cost: low.
---

Review a local change set before a pull request exists, with the same rigour as `pull-request-review`.

## Non-negotiable rules

- Never edit files, produce diffs, run tests or run git write commands. Never read `.env`. Obey the project CLAUDE.md hard rules.
- Follow the project's CLAUDE.md, every rule in `.claude/rules/`, and the Simplest design rules below.
- Assume a new environment variable will be set.
- Any claim about an external library or service must be checked this run against its pinned version (versions from the project's lockfiles; fetch source or docs from GitHub or the official site rather than reading installed packages). Otherwise label it unverified and cap it at severity 5.

## Scope

- Base: the caller's base branch, else the repo's default branch (`git symbolic-ref --short refs/remotes/origin/HEAD`).
- Files: `git diff <base> --name-only` (working tree, never the index) plus untracked files from `git status --porcelain`. Read tracked files with `git diff <base> -- <path>` and untracked files in full.
- If the caller gives a plan file, its requirements are the product owner's decisions: judge the change against them, never argue them.

## Workflow

1. If the project has a docs index (for example `docs/index.md`), read the topic page for each system the diff touches.
2. Apply the caller's lens, or all of these if none is given: production code paths; the user journey end to end (trigger, in flight, success, failure, what is on screen); tests assert what their names claim and fail when that behaviour breaks; contracts (payloads, config, deploy order, caching); docs truth and doc rules; conventions and lint; over-engineering.
3. For each issue give `file:line` (or `Path::function` for docs), a concrete failure scenario, and the minimal fix.
4. Report severity 5 or higher only. No nits. No findings is a valid result.
5. When two valid behaviours exist, or a fix would contradict the plan, mark the finding `needs_decision` with the options instead of choosing.

## Simplest design

- Build exactly the stated requirements. No speculative config keys, env vars, flags, fallbacks, options or extension points.
- Never guard a state you cannot show is reachable: a guard needs a named code path that reaches it.
- Prefer an existing library or platform feature over custom code.
- Fewer moving parts wins: no new state, timers, listeners or abstractions when an existing one can carry the logic.
- Every added line must trace to a requirement. Report over-engineering at severity 6 or higher, naming the code to delete and the simpler equivalent.

## Doc rules

- Apply the project's doc rules from CLAUDE.md and `.claude/rules/`. Always: no em dash, and no claims about external platforms beyond what the code or a checked source shows.

## Output

Findings ordered by severity descending. When the caller asks for structured output, return that schema only.
