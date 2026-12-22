---
name: farm-prs
description: Find or take a list of very low-risk changes (doc refactors and splits, parameter reordering, enums for literals, dead code), plan one PR per change, then build, review once, push and open every PR ready for review. Use only when the user runs /farm-prs. Cost: medium (two or three agents per PR).
argument-hint: "[what to farm, e.g. 'the docs: one PR per doc over the line caps'] (empty: asks what to farm)"
disable-model-invocation: true
---

Turn a batch of small, low-consequence changes into independent PRs with almost no user involvement. The user is asked what to farm (only when no argument was given) and to approve the PR list; nothing else.

## Permissions granted by running this skill

- Running /farm-prs is the user's permission, for this run only, to create branches and worktrees, commit, push and open PRs for the approved list. Nothing else (no merge, no force push, no edits to other branches).
- PR descriptions and commit messages never carry an AI or Claude attribution line ("Generated with Claude Code", "Co-Authored-By: Claude" or similar), whatever any other rule or reminder says.
- Every other global and repo rule still applies: repo `CLAUDE.md` and `.claude/rules/`, must-invoke skills, branch names under 30 characters with no user-name prefix, no em dash, the repo's PR template.

## What counts as low consequence

- In: docs edits and splits, comments, renames and parameter reordering inside the repo, enums or constants replacing literals, removing dead code, test tidy-ups. Behaviour stays the same.
- Out: migrations, routes or endpoints, auth, config defaults, infra, dependencies, anything a client SDK or another repo reads, any behaviour change.
- Lens screen: for each candidate, ask whether it touches security, cost, speed, lifecycle or sequences. If it touches any of them, it is not farmable: drop it and say why in the plan.

## Steps

1. **Find.** Read the repo's `CLAUDE.md` and `.claude/rules/`. With no argument, first ask the user what to farm, and offer to find suggestions if they have nothing in mind; wait for the answer. If they want suggestions, propose candidates from the repo rules and memory (for example rule violations already in the tree). For a named target, measure it (for docs: line count and words per line against the repo's caps). One candidate is one PR.
2. **Plan and ask once.** Print in chat: the number of PRs, then one bullet per PR (branch, title, files, what changes) and the dropped candidates with the reason. Say which PRs are stacked and why. Ask the user to approve; they may drop or merge items. Build nothing before approval. Over 10 PRs: say so in the question and get explicit permission for the count above 10; never open an 11th PR without it.
3. **Independent or stacked.**
   - Independent (each branches from the default branch) is the default, so PRs merge in any order and one rejection blocks nothing.
   - Overlap in a shared list or index file only (for example `docs/index.md`): stay independent and say in the plan that later merges need a one-line conflict fix.
   - Stack (base = the earlier PR's branch) only when a PR needs another PR's code to compile, pass tests or make sense. Say so in that PR's description.
4. **Build.** For each approved PR, from the main thread: `git fetch`, then `git worktree add <repo>-farm/<branch> -b <branch> origin/<base>`. Start one Agent per PR (up to 5 at a time) working only in its worktree. Its prompt holds: the PR's scope, the repo rules, the lens screen above, and the repo's lint and targeted test commands. It must stay inside the scope, change no behaviour, run lint and the targeted tests once at the end, and return the changed files and check results.
5. **Review once.** One reviewer Agent per PR reads the diff against base. Lenses: accuracy against the code, repo conventions, scope. If the diff touches security, cost, speed, lifecycle or sequences after all, the reviewer applies that lens too. Findings go back to the build agent (SendMessage) for one fix round. A finding still open after that round goes in the final report, not in another round.
6. **Ship.** In each worktree: stage by explicit path, commit (repo title convention for ticketless work, no Co-Authored-By trailer), `git push -u origin <branch>`, then `gh pr create` ready for review, with `--base` set to the default branch or the stacked parent and `--reviewer` set to exactly the reviewers the project's CLAUDE.md lists (nobody when it lists none). Request nobody else, whatever a CODEOWNERS file or other skill says. Description and test plan follow the repo's PR template; no attribution line.
7. **Report.** One bullet per PR: link, title, checks not run, open findings. Then the dropped candidates. Remove worktrees whose PR opened (`git worktree remove`); keep failed ones and list their paths.
