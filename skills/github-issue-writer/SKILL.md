---
name: github-issue-writer
description: Draft and post a GitHub issue intended for another AI agent to pick up and execute. Use when the user asks to "create a GitHub issue", "open an issue", or "draft an issue for an agent". Skip for human-only issues, bug reports, or comment threads. Cost: low.
---

Draft a tight, agent-ready issue. The reader is another AI agent: give it scope and references, not a rollout plan.

See `references/template.md` for the canonical structure.

## Hard rules (non-negotiable)

- **Quiz first, always.** Before drafting, ask the user to fill gaps. Never skip the quiz, even if the brief looks complete: the agent that picks up the issue has zero context, so any gap becomes their bug.
- **Trim ruthlessly.** Target ≤ 80 lines, never more than 100, and never more than 40 words per line. If it reads like a book, cut.
- **Confirm before posting.** Show the drafted title + body in chat, ask "OK to post?", then run `gh issue create` via heredoc. Never post without explicit "yes".
- **Confirm the repo.** If the working directory is in a git repo, `gh repo view --json nameWithOwner` resolves it automatically. Ask if ambiguous.
- **Cite real file paths** (`path/to/File.ext:42`) in the Refs section. Grep first; do not invent.
- **Link related issues/PRs** as `#N`: search `gh issue list` / `gh pr list` if the user mentions a topic without numbers.
- **Cut filler.** No long rollout sections, no exhaustive out-of-scope lists, no "honest take" closers, no restating `CLAUDE.md` verbatim.
- **Reject sections that don't apply.** Don't stub them.

## Required structure

1. **Title**: imperative, ≤ 80 chars, names the action and the surface.
2. **`## Context`**: 1 short paragraph. What's already been done (link PRs/issues), why this is needed. One inline line for rejected alternatives if relevant.
3. **`## Target`**: fenced block sketching the new flow (ASCII arrow diagram, 3–6 lines).
4. **`## Scope`**: grouped by surface in **bold** subheads (`**Backend**`, `**Frontend**`, `**Infra**`, `**Tests**`, `**Config**`: pick the ones that fit). Bulleted, terse. File-level instructions, not prose.
5. **`## Acceptance criteria`**: checkbox list, ≤ 6 items, each observable from outside the change.
6. **`## Refs`**: bulleted list of file paths / line refs the agent should read first.
7. **`## Repo rules`**: single line pointing at `CLAUDE.md` and the most relevant rule (e.g. ".claude/rules/<name>.md").

## Workflow

1. **Quiz the user first.** Use `AskUserQuestion` for batched, structured questions; fall back to plain prose if the question is too open-ended. Cover at minimum: linked PR/issue numbers, target file paths, scope boundaries, acceptance criteria, env/config keys. See `references/template.md` § "Quiz triggers". Do not draft until the user has answered.
2. Inspect any cited files yourself with `grep` / Read so the Refs section is accurate.
3. Draft the body using the template structure. Aim for ≤ 80 lines total.
4. **Post the draft to chat** as pasteable markdown (not wrapped in a code block). Ask: "OK to post?"
5. On "yes", create via:
   ```bash
   gh issue create --repo <owner>/<repo> --title "..." --body "$(cat <<'EOF'
   ...
   EOF
   )"
   ```
6. Return the issue URL.

## Anti-patterns

- Multi-paragraph context sections rehashing the discussion.
- "Out of scope" lists longer than 2 items.
- Rollout/migration plans (the agent does the work; rollout is a human concern).
- Restating `CLAUDE.md` verbatim instead of linking.
- Speculative acceptance criteria ("should be performant"). Make them grep-able or measurable.
