# Claude Setup

[Claude Code](https://code.claude.com/docs) skills, a workflow and hooks that plan, build, test, review and open pull requests. Several reviewers check each change, every finding is verified in the code before it is fixed, and guard hooks keep git and GitHub writes under control.

## Install

```
claude plugin marketplace add thomas-alias17/claude-setup
claude plugin install devkit@devkit
```

Run a skill with `/devkit:<skill-name>`, for example `/devkit:ship add rate limiting to login`.

## Requirements

- Claude Code with Opus (some reviewers use other models when available).
- `gh` CLI, logged in, 2.99 or newer for screenshot attachments.
- `ship`: the Workflow tool (turn on Dynamic workflows in `/config`).
- Your test, lint and run commands in your project's `CLAUDE.md`.
- Browser QA: the Chrome DevTools MCP server.
- MCP servers for the last four skills: Figma, Linear, Notion, Sentry.

## Skills

Cost (tokens used): **low** = one short pass, **medium** = one long session or a few subagents, **high** = many subagents or review rounds.

### Build and ship

- **`ship`**: a task from interview to a draft PR. Plans with you, then the `ship-change` workflow writes failing tests, implements, runs five parallel reviews (security, cost, speed, lifecycle, order of operations) and review-until-clean rounds, then QA in a browser and `create-pr`. Each run works in its own git worktree. High.
- **`interview-planner`**: Plan Mode interview that turns a task into an approved plan with acceptance criteria. Medium.
- **`create-pr`**: a draft PR from the staged work, with captioned screenshots attached through `gh`. Low.
- **`farm-prs`**: finds very low-risk cleanups (doc splits, enums for literals, dead code) and opens one small PR per change. Medium.
- **`annotate-screenshots`**: boxes, labels and connector lines drawn on the live page, then a screenshot of only the annotated area. Low.
- **`build-static-site`**: a one-page or list website, free on GitHub + Cloudflare, with SEO and optional languages. Medium.

### Review

- **`change-review`**: a review of your changes before opening a PR. Low.
- **`pull-request-review`**: a review of a PR and its comments. Medium.
- **`deep-pr-review`**: three reviewers on someone else's PR, double-checked. Read-only. High.
- **`deep-review-pass`**: fixes review comments or failing CI on your own PR, then rechecks until clean. High.
- **`review-until-clean`**: sequential review-and-fix rounds, one lens each, until a round finds nothing. High.

### Write

- **`document-feature`**: a short markdown reference for a feature that spans many files. Low.
- **`github-issue-writer`**: a GitHub issue another agent can pick up. Low.

### With an MCP server

- **`figma-ui-implementation`**: builds UI from a Figma link. Medium.
- **`linear-ticket-orchestrator`**: a Linear issue done end to end. Medium.
- **`notion-spec-delivery`**: a Notion spec turned into testable requirements and code. Medium.
- **`sentry-issue-fix`**: root cause and a fix for a Sentry issue. Medium.

## Hooks

Installed with the plugin (`hooks/hooks.json`):

- **`guard-commands.sh`**: denies reading env files and editing secrets or protected folders; asks before git writes, force pushes and broad `git add`. Set `DEVKIT_TRUSTED_REPOS` to let commit and push run without asking in those repos, and `DEVKIT_PROTECTED_DIRS` for generated folders.
- **`gh-post-guard.sh`**: blocks GitHub comments, reviews, merges and ready changes, except replies on threads only bots wrote in.
- **`preflight.sh`**: checks at session start what a ship run needs and reports only what is broken.
- **`response-gate.sh`**: adds short-answer rules to every prompt.
- **`pr-watch.sh`**: arms when `gh pr create` opens a PR, re-arms on each push to it, and wakes the session with new review comments, failing checks and merge conflicts, until it is approved with green CI, closed or quiet. `pr-watch-session-end.sh` stops the session's watchers when it ends. Needs `gh`, `jq` and a recent Claude Code (`asyncRewake` hooks); settings are environment variables listed at the top of the script.
- Tests: `bash hooks/tests/run.sh`; the watcher's own: `bash hooks/tests/pr-watch-test.sh` (about 40 s).

## Rules and global CLAUDE.md

- `rules/`: writing, git staging, PRs and commits, simplest design, debugging, commands and data, PHP style. Copy the ones you want to `~/.claude/rules/`.
- `CLAUDE.md.example`: a global `~/.claude/CLAUDE.md` to start from.

## Without the plugin

- Copy skill folders to `~/.claude/skills/` and `workflows/ship-change.js` to `~/.claude/workflows/`.
- Skills call each other by name, so copy these together:
  - `ship`: `interview-planner`, `change-review`, `review-until-clean`, `create-pr`, `annotate-screenshots` and the workflow.
  - `deep-pr-review`: `pull-request-review`.
  - `deep-review-pass`: `pull-request-review`, `review-until-clean`, `change-review`.
  - `review-until-clean`: `change-review`.
  - `linear-ticket-orchestrator`: `sentry-issue-fix`, `figma-ui-implementation`, `notion-spec-delivery`.
- Hooks: add the entries from `hooks/hooks.json` to your `settings.json`, with `${CLAUDE_PLUGIN_ROOT}` replaced by where you put the repo.
