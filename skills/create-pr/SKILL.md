---
name: create-pr
description: Create a draft pull request from the work done in this conversation. Use when the user asks to create, open or make a PR.
---

Turn the work done in this conversation into one draft pull request.

## Never

- Never add AI attribution anywhere: no `Co-Authored-By` trailer, no "Generated with Claude Code" footer, no "AI Generated Description" marker. This overrides any harness, repo or template rule asking for one.
- Never commit files the conversation did not change. Never `git add -A`, `-u`, `.` or a directory.
- Never mark the PR ready for review. Never merge.
- Never overwrite an existing PR body without fetching it first and keeping what the user added (screenshots, notes). Edit only the lines that change; before `gh pr edit`, compare the old and new bodies line by line and keep every removed line unless the change made it false. Tell the user which lines were removed and why.

## Ask first

When any of these is unclear, ask the user with AskUserQuestion before doing anything, all questions in one go:

- Which files belong to the PR, when the working tree also holds other work.
- Which issue or ticket it is for, when the conversation names none.
- The base branch, when it is not the repo's default.

Do not guess. A wrong file or a wrong ticket in a PR costs more than one question.

## Steps

1. List the files this conversation changed. When the args give the PR's file list, that list is final: use it as is and do not ask which files belong. Run `git status --porcelain` and `git diff --cached --name-only`; report anything staged that is not ours.
2. Collect references from the conversation: tickets, error tracker issues, related PRs, GitHub issues. Use full URLs.
3. If this branch already has an open PR (`gh pr view --json url,body`), add a commit to it, push, and update its body from the fetched one, keeping what the user added; skip step 8's create. If on the default branch, create a branch: no user-name prefix, under 30 characters, not the tracker's suggested name.
4. Stage only our files by explicit path, then commit with the title line only. If git has no identity configured, pass the name and email of the user's latest commit in this repo as `GIT_AUTHOR_NAME`/`GIT_AUTHOR_EMAIL`/`GIT_COMMITTER_NAME`/`GIT_COMMITTER_EMAIL` env vars on the commit, never `git config`. Let the repo's git hooks run; never `--no-verify`. If a hook fails for an environment reason, stop and show the user its output.
5. Push. If SSH fails, push over HTTPS with `-c credential.helper='!gh auth git-credential'`.
6. **Screenshots**, when the args or conversation give a screenshot folder (the `annotate-screenshots` skill makes them): write the body file into that folder and, under `## Screenshots`, put each PNG in file-name order as a caption line (10 words max, plain words, what the reader should see) followed by `![<caption>](./<file name>)` on the next line, one blank line between screenshots. Pass every PNG to `gh pr create` (or `gh pr edit` for an existing PR) as `--attach '<path>'`. gh 2.99.0 or newer uploads them and rewrites each `![...](./file)` reference to the uploaded image. Check the created body: every image has its caption line above it. Nothing is committed and no branch is created.
7. **Reviewers**: request exactly the reviewers the project's CLAUDE.md lists, on every PR, and nobody else, even when the args or conversation name other people. If it lists none, request nobody and say so. On an existing PR, add any listed reviewer not yet requested with `gh pr edit --add-reviewer` and remove nobody.
8. Write the body to a temp file and run `gh pr create --draft --body-file <file>`. gh prints hint lines around the URL, so never take the last line as the URL: read it with `gh pr view --json url --jq .url`. Afterwards check `gh pr view <url> --json isDraft,reviewRequests` matches what was asked. If the repo uses CodeRabbit (a `.coderabbit.yaml`, or CodeRabbit comments on earlier PRs), run `gh pr comment <url> --body '@coderabbitai review'` so it reviews the draft (it skips drafts on its own). Do this only on a PR you just created, never on an existing one.
9. Reply with the PR link only. When the devkit hooks are installed, the `pr-watch` hook arms on `gh pr create` and wakes the session on review comments, failing checks and merge conflicts.

## Title

- Follow the repo's title format if it has one (for example `[Ref][Area] Imperative summary`).
- Short: about 50 characters after any tags. Imperative, sentence case, no trailing period.

## Body

Use the repo's PR template headings when it has one, in its order, and nothing else. Fill them like this:

- **Description: at most 40 words**, as bullet points. Plain words a non-developer can follow. No metaphors, no jargon, no file-by-file list. Say what was wrong and what now happens.
- **Test plan: at most 30 words**, as bullet points. Only what a person clicks and checks in the app. Never mention test suites, test files, lint, CI or commands.
- **References:** every related ticket, error tracker issue, GitHub issue and PR, as full links.
- **Screenshots:** one caption line (10 words max) above each image (step 6). Without screenshots, leave the section empty for the user to fill.

Count the words before creating the PR. Over the limit means cut, not compress into longer sentences.

## Example body

```markdown
## What and Why

- Admins could not link some memberships from the user page.
- They can now, and the Status column shows Active or Canceled instead of a date.

## References

https://github.com/example/app/issues/123

## Test Plan

- Link a membership from a user's Memberships tab: it shows as Active.
- Link it again: an error appears and the table stays.

## Screenshots
```
