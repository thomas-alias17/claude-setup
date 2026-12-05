---
name: ship
description: Interview the user about a task, then run the ship-feature workflow: tests first, implementation, security, cost, speed, lifecycle and sequences reviews, a cross-checked final gate and the PR text. The user is asked questions only in the interview and once at the end. Cost: high (about 15 to 30 agents).
argument-hint: "[task, ticket link or GitHub issue]"
disable-model-invocation: true
---

Take a task from interview to a PR-ready working tree. The user stays out of the loop after the interview. Errors, unresolved review findings and provisional decisions are collected and reported once, at the end.

## Non-negotiable rules

- The interview is the only planned human step. Everything after it runs in the `ship-feature` workflow, never inline in the main thread.
- Git: the only write is staging the changed files by explicit path at the end (step 6). Never commit, push, revert, reset, stash or merge. The pipeline ends with the change staged plus the PR text.
- The workflow never stops mid-run except in Setup. It takes the recommended option on a design question and lists it under provisional decisions, so the user can overturn it at the end. Never interrupt the user while it runs.

## Steps

1. **Interview.** In Plan Mode (ask the user to switch if it is off), read the code and docs the task touches, then ask the user one question at a time, each with the options, their consequences and your recommendation, until no open question would change the design. Settle the big picture first: measured benefit, security, cost, speed, new states against existing consumers, what third-party docs recommend (cited), and the smallest version. Write the plan with a `## Requirements` section (testable behaviour) and get it approved. The approved plan file is the contract for everything after it, and the workflow appends its Decisions log to it.
   - **Propose a split, never enforce it.** When the plan spans several layers (infra, core backend, frontend, edge cases, another repo), propose PRs that each merge safely on their own, behind a flag when needed. One bullet per PR: scope and why it ships alone. The user decides; one PR is a valid answer. If they split, run this skill once per PR.
   - **On a design pivot mid-task**, propose a fresh branch so the dropped design leaves no migrations or dead code behind.
   - **Outside components.** List every component the plan relies on that is deployed outside this repo (serverless functions, CDN rules, IAM policies, cache settings, any cloud resource setting). Infrastructure-as-code repos may not match what is deployed: read them for context, never treat them as the truth. For each component, ask the user one specific question for the exact thing to paste (for example "paste the code of the CDN function attached to this route"), and record each answer under `## Outside components` in the plan. Never build a requirement on an unconfirmed assumption about one of them.
   - **Infrastructure-as-code changes** get the same edit for every environment (for example dev, staging, production). Code for a component the user deploys by hand goes in the plan under `## Outside changes`, complete and ready to paste.
   - **User decisions.** Record every decision the user makes in the interview under `## User decisions` in the plan, one line each. The workflow passes them to every reviewer as binding.
2. **Run.** After the user approves the plan, call the Workflow tool with `name: "ship-feature"` (`devkit:ship-feature` when installed as the plugin) (the tool refuses `scriptPath` for `~/.claude/workflows/`; on resume, use the `scriptPath` the first run returned) and `args: { plan_path: "<approved plan file>", decisions: [] }`. The workflow finds the base branch itself and runs 2 final gate passes (each pass is one Opus and two Sonnet reviewers in parallel, then an Opus cross-check of their findings). Every run does one Opus pass each for security, cost, speed, lifecycle and sequences, Sonnet fixes, then the gate. A fix that needs behaviour outside the plan is never applied: it comes back in `cuts`. Tell the user in one line that it is running.
3. **Findings left after the final gate.** On `ready` with a non-empty `unreviewed_fixes`, or an `issues` entry from the Final gate, print the report (step 6) but, before staging, ask the user with AskUserQuestion: "The final gate did not finish clean after <gate_passes> passes (<M> fixes not re-reviewed). Stop and list them as known issues, or run another pass?" Stop: add them to the report under **Known issues**, one line each, then stage. Another pass: re-run the Workflow with the same `scriptPath`, the same `args` plus `extra_passes` raised by 1, and `resumeFromRunId` set to the previous run id. Earlier steps replay from cache; the new gate pass, Verify and PR text run again.
4. **Overturning a provisional decision.** Only if the user asks after the final report: append `{ id, question, answer }` to `decisions` and re-run the Workflow with the same `scriptPath`, the updated `args`, and `resumeFromRunId` set to the previous run id.
5. **On `blocked`** (only Setup can block). Never report a stop as a bare one-liner. Tell the user, one bullet each:
   - where it stopped: `phase` and `step`, and that no files changed if the stop was in Setup
   - why: `reason`, plus `details` when set
   - the proof: each entry in `failed_checks` as the command, its exit code and the key line of its output
   - what they must do: `user_action`; if empty, say what you will do instead, or ask
   Once they confirm, start a fresh run.
6. **On `ready`.** Print only this, as pasteable markdown:
   - **Title**
   - **Description** (bullets)
   - **Test plan** (bullets)
   - **Ticket**: the full link, or "None found"
   - **Not run locally**: one bullet per `skipped_checks` entry (command, reason, what fixes it), or omit when empty. An environment failure never stops the run; it is only reported here, and on `blocked` too.
   - **Issues**: one bullet per `issues` entry (phase / step, reason, key failed check or remaining finding, what the user should do), or omit when empty.
   - **Scope cuts**: one bullet per `cuts` entry (where, the gap, its consequence), or omit when empty. Say each one is a cut, not a fix.
   - **Provisional decisions**: one bullet per `provisional_decisions` entry (question, the option taken, the other options), or omit when empty. Say the user can overturn any of them.
   - One line listing anything unverified.
   - Then stage, by explicit path, every path in `git status --porcelain` that is not in `preexisting_files`. Leave those unstaged and list them under **Not staged (you were already editing them)**.
