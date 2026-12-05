# Claude Setup

[Claude Code](https://code.claude.com/docs) skills that plan, test, build and review code changes. Several reviewers check each change, every finding is verified in the code before it is fixed, and the review and ship skills never commit or push.

## Install

```
claude plugin marketplace add thomas-alias17/claude-setup
claude plugin install devkit@devkit
```

Run a skill with `/devkit:<skill-name>`, for example `/devkit:ship add rate limiting to login`.

## Requirements

- Claude Code with Opus and Sonnet.
- `gh` CLI, logged in: PR skills and `github-issue-writer`.
- `ship`: the Workflow tool (turn on Dynamic workflows in `/config`) and `CLAUDE_CODE_SUBAGENT_MODEL` unset.
- Your test commands (and lint, if any) in your project's `CLAUDE.md`: `ship` stops if it finds no test command.
- MCP servers for the last four skills: Figma, Linear (plus Sentry, Figma and Notion for linked items), Notion, Sentry.

## Skills

Cost (tokens used): **low** = one short pass, **medium** = one long session or a few subagents, **high** = many subagents or review rounds.

### Build

- **`ship`**: you have a task and want it planned, tested, built and reviewed in one go. Ends with the changes staged (never committed or pushed) and the PR text. High.
- **`build-static-site`**: you want a one-page website or list site, free on GitHub + Cloudflare, with good SEO and optional `/ja/`-style languages. Medium.

### Review

- **`change-review`**: you want a review of your changes before opening a PR. Low.
- **`pull-request-review`**: you want a review of a PR and its comments. Medium.
- **`deep-pr-review`**: you are reviewing someone else's PR and want three reviewers, double-checked. Read-only. High.
- **`deep-review-pass`**: your own PR got review comments or failing CI, and you want them fixed and rechecked until clean. High.
- **`review-until-clean`**: you want Claude to keep reviewing and fixing your change until a round finds nothing (16 rounds max). High.

### Write

- **`document-feature`**: you want a short markdown reference for a feature that spans many files. Low.
- **`github-issue-writer`**: you want a GitHub issue another AI agent can pick up and do. Low.

### With an MCP server

- **`figma-ui-implementation`**: you have a Figma link and want the UI built. Medium.
- **`linear-ticket-orchestrator`**: you have a Linear issue and want it done end to end. Medium.
- **`notion-spec-delivery`**: you have a Notion spec and want testable requirements and code. Medium.
- **`sentry-issue-fix`**: you have a Sentry issue and want the root cause and a fix. Medium.

## Without the plugin

- Copy skill folders to `~/.claude/skills/` and `workflows/ship-feature.js` to `~/.claude/workflows/`.
- Skills call each other by name, so copy these together:
  - `ship`: `change-review` and the workflow.
  - `deep-pr-review`: `pull-request-review`.
  - `deep-review-pass`: `pull-request-review`, `review-until-clean`, `change-review`.
  - `review-until-clean`: `change-review`.
  - `linear-ticket-orchestrator`: `sentry-issue-fix`, `figma-ui-implementation`, `notion-spec-delivery`.
- Optional: `rules/simplest-design.md` in `~/.claude/rules/` applies the same "build only what is needed" rule to all your sessions.

## License

MIT, see `LICENSE`.
