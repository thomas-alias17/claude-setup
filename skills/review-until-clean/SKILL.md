---
name: review-until-clean
description: Run sequential review-and-fix rounds over a change until a round surfaces nothing. Use only when the user asks for it or deep-review-pass calls it. Cost: high (12 or more full review rounds).
---

Drive review-and-fix rounds over a change set until one round finds nothing. You review, you fix, you re-review. You never stop to ask.

## Non-negotiable rules

- **Every round MUST start by invoking the `change-review` skill** (it reads committed and uncommitted changes against the base branch, so it sees your fixes).
- **Minimum 12 rounds: one per lens, adversarial always last.** Keep going past 12 while rounds still find something. Stop only after a round that used a fresh lens and surfaced zero issues at severity ≥ 5.
- **Hard cap: 16 rounds.** Stop there and list what is still open in the hand-back.
- **Scoped mode.** When the caller limits the scope to lines changed in a loop (deep-review-pass loops 2 and 3), run only the lenses that apply to those lines, then lens 12. The 12-round minimum does not apply.
- **Git: stage by explicit path only.** Never commit, push, revert, reset, stash or merge.
- **A fix is never reviewed by the round that made it.** Every fix must be re-read by at least one _later_ lens. If a fix lands in the last round, add a round. Self-inflicted breakage is the most likely kind: you are reviewing with the same mental model that wrote the bug.
- **Sequential only.** One round at a time, in the main thread. Never fan out subagents: parallel reviewers rediscover the same issue and inflate the count.
- **Never wait for the user.** No approval between rounds, no "shall I fix these?". Fix and continue. Hand back once, at the end.
- **Fix inside the round that found it**, before the next round starts. The next round must review the fixed tree.
- Report only what the change introduces. Check the base branch before calling anything a regression.

## Round loop

1. Invoke `change-review` with the scope **and this round's lens** (see below).
2. Apply the minimal fix for every issue it surfaced at severity ≥ 5. Skip anything pre-existing.
3. Verify the fixes compile / lint. A fix that adds an unused import or a stale reference is a new issue: catch it now, not in the adversarial round.
4. Next round, next lens.

## Lenses: one per round, never repeat

Reusing a lens wastes a round. Rounds 1-12 in order:

1. **Production code paths**: the non-test files the change touches.
2. **Deploy contract**: what other services or deploy targets do when they meet state this code writes, and vice versa. Read the project's deploy rules if it has any.
3. **Test semantics**: does each modified test still assert what its _name_ claims? Read bodies, not titles.
4. **Frontend contracts**: component props and types vs what the backend now sends; run the project's type checker and formatter on changed frontend files.
5. **User journey**: stop reading the diff; use the thing. For every interactive path the change adds or touches, walk it end to end and name what the operator sees at each step: trigger → in-flight → success → **what is on screen now** → failure → **what is on screen now**. Ask specifically: which async call has no failure branch at all; can "empty" be told apart from "not asked yet"; after a write, is the result the user just produced actually visible, or did a reload drop them somewhere it isn't; can a second click land while the first is in flight. Structural lenses do not see any of this.
6. **Blast radius of mutating actions**: for every action that writes to shared or production infrastructure (AWS resources, external APIs, shared DB or cache state), name the worst state a single call can create and who can undo it, with what access. Ask specifically: can malformed input or config widen the write beyond one item (an unvalidated prefix turning a host into a range); does a safety guard fail open when its own config is invalid, so a typo silently disables it; is the write bounded by caps and by an allowlist of protected targets; does an unbounded or untimed call to a dependency outside your control sit on the request path. A guard that silently skips is not a guard.
7. **Routes and invariants**: route table vs the allow-lists and gate tests that pin it.
8. **Fixtures**: factories, seeders and test helpers: does the new fixture grant more or less than the old one?
9. **Caching and memoisation**: anything cached or held by a long-lived instance across a mutation without a flush.
10. **Docs**: every factual claim in changed docs still true; no removed concept still described; no PR number in a doc.
11. **Conventions and lint**: unused imports, the repo's linters, comment/docblock rules, i18n key parity.
12. **Adversarial re-review of your own fixes**: re-read every line you changed in the earlier rounds. Do **not** check that it parses; check that what it now claims is **true**. An edit to prose can leave valid markdown and a false sentence. An edit to a condition can leave working code with inverted meaning. For each fix, state what the line now asserts and what you checked that against.

Past 12, pick whatever the change most plausibly still hides. Say which lens you chose.

## Calling a round clean

Clean means: you ran the lens, you looked, nothing at severity ≥ 5 that this change introduced.

- Do **not** invent low-severity findings to look thorough. "No findings" is a valid, common round result: say it in one line and move on.
- A lens with nothing to check in this repo (no frontend, no fixtures, no routes) still counts as its round: say "not applicable: <reason>" in one line.
- Do **not** call a round clean because the lens is awkward to check. If a check needs a tool that isn't available here, say so and check its rules by hand.

## Final hand-back

One message. Findings ordered by severity descending, each one line: what broke, and the fix. Then:

- Which lenses found nothing.
- What is still unverified (tests not run, checks not runnable in this environment).
- Any file left untracked that the change needs.
