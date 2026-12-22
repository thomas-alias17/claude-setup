# Git: stage, never commit

- After every edit, stage only the files you changed: `git add -- <explicit paths>`, unasked.
- Never `git add -A`, `-u`, `.` or a directory. It sweeps the user's unrelated work into the index.
- Before staging, run `git diff --cached --name-only` and report anything already staged that isn't yours.
- When a file also holds the user's own in-flight hunks, stage only the task's hunks.
- Running the `create-pr` or `ship` skill is the permission for that run's commit, branch and pushes (including the review-fix commits, merges of the base branch into the PR branch, and pushes asked for by the `pr-watch` hook while it watches that run's PR); nothing beyond them.
- Read-only git is free. Every other git write (commit, push, reset, restore, checkout, stash, clean, merge, rebase, branch) needs explicit permission each time. Never stash to answer a question; use `git show <base-branch>:<path>`.
