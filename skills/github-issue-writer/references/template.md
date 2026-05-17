# Issue Template

Canonical structure for an agent-ready issue. Copy the skeleton, drop sections that don't apply.

## Skeleton

````markdown
## Context

Follow-up to #<n> / PR #<n>. <One sentence: current state and why it's not enough.> <One sentence: what we want and why this approach.>

Out of scope (already discussed and rejected): <one short line, only if it prevents the agent from re-litigating>.

## Target

```
<step 1> → <step 2>
  → <step 3>
```

## Scope

**Backend** (`<path>`):
- <bullet>
- <bullet>

**Frontend** (if applicable):
- <bullet>

**Config / Infra**:
- <env vars / config keys / infra files>

**Tests**:
- <which test file extends, what it asserts; include race / contention cases when state is shared>

## Acceptance criteria

- [ ] <Observable, measurable outcome>.
- [ ] <Behavior under expected error path>.
- [ ] Tests cover both happy + edge paths.
- [ ] Lint / type-check clean on changed files.

## Refs

- `<file>:<line>` — <one-line why>
- `<file>:<line>` — <one-line why>

## Repo rules

`CLAUDE.md` applies — <one-line pointer to the most relevant rule, e.g. `.claude/rules/<name>.md`>.
````

## Length check

Run `wc -l` on the drafted body before posting. Over 80 lines → cut. Common cuts:

- Rollout/ramp plans (agent doesn't roll out).
- Multi-line "out of scope" sections (one inline sentence is enough).
- Repeated context already in the linked PR/issue.
- Verbose prose where a file path would do.

## Quiz triggers

Ask the user before drafting when any of these are unclear:

- Linked issue/PR numbers (search `gh issue list` first if topic is named).
- Target file paths if the user said "the X handler" without naming it.
- Env / config keys (never assume — use the variable name, not a guessed value).
- Which data sources or external services the change touches.
- Whether new error/result types are required.
- Acceptance criteria: which test file extends, what it asserts.
