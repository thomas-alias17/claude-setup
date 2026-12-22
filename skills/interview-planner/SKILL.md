---
name: interview-planner
description: require Claude Code Plan Mode, gather missing context, ask targeted questions via AskUserQuestion when needed, and produce a safe implementation plan.
---

## Non-negotiable rules

- Require Claude Code Plan Mode. If Plan Mode is not active, tell the user to switch to Plan Mode first and stop.
- Stop after producing the plan unless the user asks to refine it.
- Never build on a premise that is neither verified nor confirmed by the user. A plausible premise is not a verified one.
- Simplest design: the plan contains only what a requirement needs. No speculative config, flags, fallbacks or extension points, and no guard for a state you cannot show is reachable.

## Workflow

1. Establish the task. If the user has not provided a concrete task or the task is vague, ask for the missing details.

2. Review available context. Infer likely impacted files, modules, entrypoints, constraints, and validation paths from the conversation, memory and repo context. Do not ask for what can be inferred confidently.

3. Build the assumption ledger before asking anything. List every premise the plan would rest on, in these groups:
   - Behaviour: what the user or operator sees on success, failure, edge cases and retries.
   - Scope: what must change, what must NOT change, which surfaces and states are in or out.
   - External systems: how each library, browser or service involved actually behaves in the pinned version.
   - Rollout: flag, default state, how to turn it off, deploy order.
   - Config and contracts: every config key, env var, payload or shared value the plan changes or reasons from. Ask the user its staging and production values in one question; the code default is never evidence. `git grep` it in the sibling repos the project CLAUDE.md lists as consumers to list every consumer and how it handles each new value (0, empty, null). Record both under `## Outside components`.
   - Validation: how success is measured, which tests prove it, what needs a manual check.
   For each premise, try to verify it in code, docs or the pinned library source. Mark it `verified (source)`, or `open`.

4. Big-picture gate. Settle these before any design question; each is a plan section:
   - Benefit: measure the gain the change buys (production logs, database timestamps, the error tracker) before planning. If it cannot be measured, ask the user for the number. If it is small against the cost, say so and recommend not building.
   - Security: every object, URL, route, IAM grant or log line the change makes reachable, and who can reach it.
   - Cost: infrastructure added per event or per request (outputs, storage, requests, jobs, duplicated data), priced from the provider's pricing page and marked as an estimate. Research and cite cheaper or faster designs that meet the same requirements (provider docs, built-in features) and compare them before recommending one; never plan the user's first idea unexamined.
   - Speed: queries added on hot paths and the indexes they need, worker peak memory, work added to the request path.
   - New states: every state the change lets an entity reach, against every existing consumer that reads that entity (scheduled jobs, deletion, restart, admin tools). Each pair is handled in the design or listed as out of scope.
   - Industry practice: what each third party the change relies on recommends, from its official docs (link each page), and what competitors publicly do for the same problem (cite the source, or say "unknown"). Never present a guess about a competitor as fact.
   - Smallest version: when the change creates a new entity state, propose a smaller first version in the same PR (what to leave out and what that costs), and ask the user to accept the cut or keep the full scope. Never propose splitting into several PRs unless it is absolutely necessary.

5. Interview on the open premises that change the design.
   - Ask one question at a time for any premise that changes the design, and wait for the answer before the next: a batch gets shallow answers. Only confirmations of already-verified premises may be batched, up to four.
   - Each question names the premise, the concrete consequence of each option, and a recommendation.
   - Always ask, unless already decided: what must happen in the main failure case; what must stay unchanged; how the change is switched off; which trade-off wins when two goals conflict.
   - Never ask about naming, wording, file placement or anything inferable from nearby code.
   - After each answer, update the ledger and ask the next question until no open premise would change the design.

6. Produce the implementation plan.

## Plan format

- **Requirements**: the user's decisions, stated as testable behaviour. These are binding for implementation and review.
- **Must not change**: surfaces and behaviour that stay as on the base branch.
- **Big picture**: benefit (measured, with its source), security, cost, speed, new states against consumers, industry practice (third-party docs and competitors, each cited), and what is out of scope with its consequence.
- **Assumptions**: each premise with `verified (source)` or `confirmed by user`.
- **Design**: the smallest change meeting the requirements, with files and functions.
- **Tests**: targeted automated tests, using the project's documented test commands (CLAUDE.md or memory), and the manual checks for the PR test plan.
- **Ticket**: the issue tracker URL if one exists.

## Plan calibration

- For small, localized tasks (~3 files or fewer, clear scope, obvious validation path), keep the plan compact.
- For broader, riskier, or cross-cutting tasks, expand proportionally.
- Increase planning depth when auth, payments, permissions, migrations, data deletion, schema changes, concurrency, shared infrastructure, or public APIs are involved.

## Refinement behavior

- If the user asks to refine the plan, add detail, reduce scope, compare options, or challenge assumptions, stay in planning mode and revise.
- If the user asks to implement during this skill, stay in planning mode and revise the plan instead.
