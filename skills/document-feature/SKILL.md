---
name: document-feature
description: Write or update a markdown feature/system reference for AI agent consumption. Use when asked to document a feature, system, or cross-cutting mechanism that spans multiple files. Skip for single-file or single-class docs: those belong inline. Cost: low.
---

Per-section content guidance and the WHY-first rationale style are in `references/skeleton.md`: read it before drafting.

## Layout

```text
docs/
├── index.md                      page catalogue
└───── *.md                       synthesized topic pages
```

## Hard rules
- **< 100 lines max per doc, and never more than 40 words per line.** Forces dense bullets, no prose.
- **H1 title at the top.** Human-readable, not the filename verbatim.
- **Timestamp.** Right after the H1, on its own line: `Last verified against code: YYYY-MM-DD.` Refresh on every verification pass, even if no content changed.
- **Summary states WHAT + WHY.** One sentence each: WHAT the feature is/does, WHY it exists (what it replaces, prevents, enables, enforces, or unblocks). Combine via a delta verb when natural; use two sentences when not. A summary that only describes mechanics without rationale fails this rule.
- **Code-grounding.** Every non-obvious claim cites a file path (without line numbers: reference the function/class name instead) or a concrete identifier (config key, table name, class/method, enum case, env var name).
- **Update before create.** Search existing docs for the area; extend or correct before adding.
- **Don't invent.** If you can't grep it, don't write it. Mark genuine uncertainty as `(unverified)`.
- **Cross-reference, don't duplicate.** Shared sections live in one canonical doc; the other links to it.
- **Stable file names.** Lowercase kebab-case, concept-named, no dates or `-v2` suffixes.
- **Quiz the user.** If you are not absolutely certain of something (config defaults, env values, behavior under contention), ALWAYS ask.
- **Never assume environment values.** Use the variable name in the docs instead of the value from defaults in any config file.

## Where the file goes

Default: `docs/<kebab-case-name>.md`. One folder makes the catalogue easy. Exception: a feature confined to one directory may put a `README.md` next to the code.

## Sections: pick from a menu

Mandatory: H1 + timestamp + summary at top, `## Files` at the bottom (one-line annotation per path). Everything else is optional: include only what the feature actually has.

| Concern | Common section names |
|---|---|
| Config gate | `## Config`, `## Feature flag` |
| Persistence | `## Storage`, `## State`, `## Schema` |
| What runs when | `## Lifecycle`, `## Flow`, `## API`, `## Algorithm`, `## Rules`, `## Schedule` |
| Concurrency | `## Atomicity`, `## Locks`, `## Race conditions` |
| External resources | `## Infra`, `## Third-party` |

Section headers may carry a parenthetical scope qualifier when ambiguous (e.g. `## Storage (Postgres)`, `## Frontend (<Component>)`).

## Workflow
1. Search the codebase for the feature's entry points and decide which menu sections apply.
2. Draft. Skip sections that don't apply: don't stub them.
3. **Verify**: grep or read every cited file path, identifier, config key. Update the `Last verified` line to today.
4. Update cross-references on any other docs that share a component.
5. `wc -l` the result. > 100 lines → cut prose, merge bullets.
