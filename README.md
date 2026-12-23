# Claude Setup

[Claude Code](https://code.claude.com/docs) skills, a workflow and hooks that take a task from plan to a reviewed, watched draft PR.

![The ship loop](docs/ship-loop.svg)

## Install

```
claude plugin marketplace add thomas-alias17/claude-setup
claude plugin install devkit@devkit
```

Then `/devkit:ship add rate limiting to login`.

Needs: `gh` 2.99+ logged in, `jq`, the Workflow tool (Dynamic workflows in `/config`), the Chrome DevTools MCP for QA, and your test and run commands in the project's `CLAUDE.md`.

## Skills

- `ship`: task to draft PR, as in the diagram.
- `interview-planner`: turns a task into an approved plan.
- `create-pr`: draft PR with captioned screenshots.
- `annotate-screenshots`: boxes and labels on the page, then a cropped screenshot.
- `change-review`: reviews your changes before a PR.
- `review-until-clean`: review-and-fix rounds until one finds nothing.
- `pull-request-review`, `deep-pr-review`: review someone else's PR.
- `handoff`: a paste-ready prompt to continue the work in a fresh session (use it on long sessions).
- `deep-review-pass`: fixes review comments and failing CI on your PR.
- `document-feature`, `github-issue-writer`, `build-static-site`.
- With MCP servers: `figma-ui-implementation`, `linear-ticket-orchestrator`, `notion-spec-delivery`, `sentry-issue-fix`.

## Hooks

- `guard-commands.sh`: blocks secrets, asks before git writes. Trust repos with `DEVKIT_TRUSTED_REPOS`.
- `gh-post-guard.sh`: blocks GitHub comments, merges and ready changes, except on bot-only threads.
- `pr-watch.sh`: watches each new PR and wakes the session on comments, failed checks and conflicts.
- `qa-host-guard.sh`: keeps browser QA off production domains listed in `QA_BLOCKED_DOMAINS`.
- `preflight.sh`, `response-gate.sh`: session checks and short-answer rules.
- Tests: `bash hooks/tests/run.sh`.

## Also

- `rules/`: optional rules for `~/.claude/rules/`.
- `CLAUDE.md.example`: a global `CLAUDE.md` to start from.
- Without the plugin: copy `skills/*` to `~/.claude/skills/` and `workflows/ship-change.js` to `~/.claude/workflows/`.
