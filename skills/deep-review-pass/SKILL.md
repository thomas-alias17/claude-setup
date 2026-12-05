---
name: deep-review-pass
description: Three reviewer subagents (one Opus, two Sonnet) review a PR and a fourth reads its CI lint and test failures; the main agent fixes, stages and runs review-until-clean, and the reviewers recheck until clean or 3 loops. Cost: high (4 subagents plus review-until-clean, up to 3 loops).
argument-hint: "[pr-number]"
disable-model-invocation: true
---

Run the PR review loop without the user relaying reviews by hand. Three subagents review, you fix, they recheck. The user hears from you once, at the end, unless the PR or branch check fails.

## Non-negotiable rules

- **PR required.** If the invocation names a PR (number or URL), use it. Otherwise find it from the current repo and branch: `gh pr list --head "$(git branch --show-current)" --state open --json number,url`. Exactly one result: use it and say which PR in one line. Zero or several results: stop with an error naming the branch and the count, and do nothing else.
- **Branch must match the PR, checked before anything else.** Compare `gh pr view <n> --json headRefName -q .headRefName` with `git branch --show-current`. If they differ, or either command fails, stop: tell the user both branch names in one line and do nothing else (no subagents, no edits, no staging). Never switch branches yourself.
- **Invoking this skill is permission to stage**, every time, by explicit path only (`git add <path>`). Never `git add -A` or a directory. No other git writes: never commit, push, revert, reset, stash or merge.
- **Never post to GitHub or any other service.** Replies and PR text go in the final message for the user to paste.
- **Never stop mid-loop to ask.** A finding that needs a product decision: take your recommended option, apply it, and list it in the final message.
- **Push back.** Verify each finding against the code before fixing. Reject wrong, pre-existing or over-engineered ones with a one-line reason. Open the linked doc for any finding based on a third-party recommendation before acting on it; reject it if no official source backs it.
- **Tests run once, at the end** (step 6), plus once right after writing a new test to prove it fails. Between edits, lint only.

## Steps

1. **Spawn the reviewers.** Before spawning, list the user's in-flight hunks (unstaged changes not made by this PR's work) and tell every agent to ignore them. In one message, launch three Agent subagents in parallel: one `model: "opus"`, two `model: "sonnet"`. Each prompt: invoke the `pull-request-review` skill with the Skill tool on PR #<n> plus the staged and unstaged working-tree changes, follow it exactly, read the code and docs only (no tests), and return findings at severity 5 or higher with the code path or doc used as evidence. A finding that rests on a third-party recommendation (a cloud provider, a framework, a library) must link the provider's official doc page; an unsourced "best practice" claim is not a finding. Keep all three agent IDs: steps 2 and 4 reuse them with SendMessage so they keep their context.
   In the same message, launch a fourth subagent with `model: "sonnet"` for CI: read-only, run `gh pr checks <n>`, and for every failed or errored check read its log (`gh run view <run-id> --log-failed`). Return each lint error and failing test as a finding (check name, file:line, error text). Mark a failure as pre-existing if the same check also fails on the base branch's latest run or the file is outside the PR diff. CI reflects the last pushed commit, so the local tests and linters in step 6 confirm the fixes.
2. **Fix.** Merge the reports and drop duplicates. Verify each finding in code yourself before acting; for one that changes a default, a fallback or a guard, trace both wrong answers to their end state (stuck, archived, recovers) and pick the less harmful. For a finding you reject or doubt, SendMessage the reviewer that raised it: "Defend or withdraw, with a code path or doc, one line." Keep it only if the defence holds when you check it. Fix every CI failure the PR introduced; list pre-existing ones under Left open instead of fixing them. For each finding: fix it, reject it with a reason, or take a product decision (recommended option). Keep a ledger: finding, reviewer, outcome (fixed / rejected + reason / decided + option taken). Lint the changed files, then stage them by path.
3. **review-until-clean.** Invoke the `review-until-clean` skill on the staged changes. Loop 1: the full 12 rounds. Loops 2 and 3: its scoped mode, only the lines changed in this loop. If it changes anything, lint and stage those files by path again.
4. **Recheck.** SendMessage each reviewer: the ledger rows for its findings, and "Re-read the current working tree (`git diff --cached` plus `git diff`). Does each fix resolve your finding? Report anything new at severity 6 or higher. Reopen a rejected finding only with new evidence (a code path or a doc you did not cite before); otherwise it stays closed." Do not message the CI agent: step 6 reruns the tests and linters locally.
5. **Loop.** If any reviewer reports an unresolved, new or reopened finding, go back to step 2 with only those findings. Stop after loop 3 even if findings remain; they go in the final message.
6. **Final check.** Run the targeted tests for every changed test file, with one repair attempt if they fail, then lint and stage any repair by path.
7. **Final message.** Only these sections, as pasteable markdown, no preamble:
   - **Changed**: at most 3 bullets, 40 words in total.
   - **Decisions taken**: one bullet per product decision (question, option taken, other options), or omit when none. Say the user can overturn any.
   - **Left open**: findings still open after loop 3, one line each with severity, or omit when none.
   - **Update the PR**:
     - Description: the exact bullet(s) to add, change or remove, or "no change".
     - Test plan: the exact bullet(s) to add, change or remove, or "no change".
     - Replies: one ready-to-paste reply per PR comment thread this pass fixed or rejected, each naming the thread (author and file:line).
   - **Not verified**: one line, for checks that could not run here (staging, tools missing in this environment), or omit when none.
