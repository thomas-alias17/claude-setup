# Claude Setup

A small collection of [Claude Code](https://docs.anthropic.com/claude/docs/claude-code) skills I reuse across projects. Drop into any repo's `.claude/skills/` to share my workflow defaults — or read them as examples of compact, manual-trigger skill design.

## Skills

### Workflow (project-agnostic)
- **`pull-request-review`** — Review a PR + its comments; output a severity-scored summary fit for a reply. Pulls relevant `docs/` topic pages first so the review is grounded in system mechanics, not just surface-level diff noise.
- **`document-feature`** — Write or update a markdown reference for a cross-cutting feature. Enforces `< 100 lines`, WHY-first summary, every claim code-grounded.
- **`github-issue-writer`** — Draft and post an agent-ready GitHub issue. Quizzes you on gaps that would otherwise become the implementer's bug. ≤ 80 lines per body.

### MCP-bound (require the named MCP server)
- **`figma-ui-implementation`** — Figma node → code with component-reuse + design-token discipline.
- **`linear-ticket-orchestrator`** — Pick up a Linear issue, pull linked Sentry / Figma / Notion context, plan + execute.
- **`notion-spec-delivery`** — Notion spec → traceable acceptance criteria + code change.
- **`sentry-issue-fix`** — Sentry incident → RCA statement → smallest safe fix.

All MCP usage is read-only. Skills pull context from external tools and hand off to local code rather than writing back.

## Using these in a project

1. Drop a skill folder into `.claude/skills/<name>/` of your target repo (or point Claude Code at this repo via your global config).
2. Make sure your project has its own `CLAUDE.md` covering non-negotiables — these skills layer on top of project-specific rules, not in place of them.
3. For language / framework conventions, add `.claude/rules/<concern>.md` files; the skills will reference them where relevant.
4. Connect the MCP servers (Figma / Linear / Notion / Sentry) before invoking the MCP-bound skills.

## Design notes

- **Manual-trigger only.** No `description:` patterns that auto-fire on ambiguous prompts — every skill is explicitly invoked by name.
- **Confirm before destructive ops.** The issue writer always shows a draft and waits for explicit "OK to post" before running `gh issue create`.
- **Hard line caps on outputs.** Generated docs and issues cap at ~80–100 lines. Long agent prompts get skimmed; short ones get followed.
- **Conventions live with the project, not the skill.** Skills describe *workflows*; the consuming repo owns the *rules*.

## License

MIT — see `LICENSE`.
