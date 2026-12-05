---
description: Simplest design that meets the stated requirements; binding for planning, implementation and review
---

# Simplest Design

- Build exactly the stated requirements. No speculative config keys, env vars, flags, fallbacks, options or extension points.
- Never guard a state you cannot show is reachable: a guard needs a named code path in this repo that reaches it.
- Prefer an existing library or platform feature over custom code. Check the pinned version's source or docs before writing your own.
- Fewer moving parts wins: no new state, timers, listeners or abstractions when an existing handler or value can carry the logic.
- Every added line must trace to a requirement in the approved plan. If it does not, delete it.
- No debug scaffolding (console probes, temporary logs) in a finished change.
- A fix that adds code must state why a smaller change would not work.
- Reviewers report over-engineering at severity 6 or higher: name the code to delete and the simpler equivalent.
