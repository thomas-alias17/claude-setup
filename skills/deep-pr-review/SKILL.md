---
name: deep-pr-review
description: Three reviewer subagents (one Opus, two Sonnet) run pull-request-review on a PR; the main agent cross-checks every finding with them and returns only the issues to fix or improve. Read-only. Cost: high (3 reviewer subagents plus a recheck round).
argument-hint: "[pr-number]"
disable-model-invocation: true
---

Review someone's PR with three independent reviewers, verify their findings, and hand the user one short list of what to fix.

## Non-negotiable rules

- **PR required.** The invocation must name a PR (number or URL). If it does not, stop and ask for one in one line. Never guess it from the current branch.
- **Read-only.** No file edits, no staging, no commits, no branch switches, no checkout, no stash. Never run tests, linters or migrations. The only git write allowed is `git fetch`.
- **Never post to GitHub or any other service.** No comments, reviews, reactions or thread resolution.
- **Max 3 subagents.** Exactly the three reviewers below, nothing else.

## Steps

1. **Resolve the PR.** `gh pr view <n> --json number,title,url,headRefName,baseRefName,headRepositoryOwner,isCrossRepository`. Then `git fetch origin pull/<n>/head:refs/remotes/pr/<n>` so the PR head is readable as `pr/<n>` without checking it out (works for forks too). Note the base ref.

2. **Spawn the reviewers.** In one message, launch three Agent subagents in parallel: one with `model: "opus"`, two with `model: "sonnet"`. Keep all three agent IDs for step 4. Give each the same prompt:

   > Invoke the `pull-request-review` skill with the Skill tool on PR #<n> (<url>) and follow it exactly. The PR branch is NOT checked out and must not be: read the diff with `gh pr diff <n>` and any file at the PR head with `git show pr/<n>:<path>`, the base version with `git show origin/<base>:<path>`. Never run tests, never edit files, never switch branches, never post to GitHub.
   >
   > A finding that rests on a third-party recommendation must link the provider's official doc. Return only findings at severity 5 or higher, one block each: title, severity /10, category, `path:line` at the PR head, problem (under 30 words), minimal fix as code, and the evidence (code path or doc) you used. List the sources you read on top, one line each, and any source you could not open.

3. **Verify every finding yourself.** Merge the three reports and drop duplicates. For each finding, open the code at `pr/<n>` (and the linked source or other repo when the finding depends on it) and decide: confirmed, rejected (wrong, pre-existing on base, contradicts the ticket spec, or over-engineered), or unsure. Also check whether the reviewers missed something obvious in `pull-request-review`'s lenses.

4. **Confirm with the reviewers.** SendMessage each reviewer the findings you rejected or are unsure about that came from it, plus the findings from the other reviewers that it did not report, with your reasoning: "Defend, withdraw, or confirm each, with a code path or doc. Reply in one line per finding." One round only. A finding stays when you confirmed it, or when the reviewer defends it with evidence you then verify. Drop the rest.

5. **Final message.** No preamble, no list of what was reviewed, no praise, no sources section, no rejected findings. Only:
   - One line listing any linked source no reviewer could open (omit when none), and mark the findings that depend on it as unverified.
   - The confirmed findings, ordered by severity descending, one block each:
     - **Title** (severity /10, category, found by N/3)
     - **Problem:** under 30 words.
     - **Line:** `path:line` + the offending code.
     - **Fix:** the minimal edit, as code.
   - If nothing survives: "No issues to fix."
