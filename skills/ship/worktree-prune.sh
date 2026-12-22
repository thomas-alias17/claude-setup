#!/usr/bin/env bash
# Removes ship worktrees (<repo>/.claude/worktrees/*) that are finished: no uncommitted changes, nothing unpushed,
# no process working inside, and either their PR is merged or closed or they sat untouched 14 days. Branches are kept.
# Scope: the current repo, or every repo directly under SHIP_REPOS_DIR when it is set.
# --daily: run at most once a day (for a SessionStart hook). Prints one line per removal.
set -uo pipefail
STAMP=${SHIP_STATE_DIR:-$HOME/.claude/state}/worktree-prune.last
if [[ ${1:-} == --daily ]]; then
  [[ -f $STAMP && -z $(find "$STAMP" -mmin +1440 2>/dev/null) ]] && exit 0
  mkdir -p "$(dirname "$STAMP")"; touch "$STAMP"
fi
if [[ -n ${SHIP_REPOS_DIR:-} ]]; then
  mains=("${SHIP_REPOS_DIR%/}"/*/)
else
  common=$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null) || { echo "worktree-prune.sh: not in a git repo and SHIP_REPOS_DIR unset"; exit 0; }
  mains=("$(dirname "$common")")
fi
busy=$(for p in /proc/[0-9]*; do readlink "$p/cwd" 2>/dev/null; done | sort -u)
for main in "${mains[@]}"; do
  main=${main%/}
  [[ -d $main/.git ]] || continue
  git -C "$main" worktree list --porcelain | sed -n 's/^worktree //p' | grep -F "$main/.claude/worktrees/" | while read -r wt; do
    inuse=0; while read -r c; do [[ $c == "$wt" || $c == "$wt"/* ]] && inuse=1; done <<<"$busy"; (( inuse )) && continue
    [[ -z $(git -C "$wt" status --porcelain 2>/dev/null) ]] || continue
    br=$(git -C "$wt" branch --show-current)
    [[ -n $br ]] || continue
    if git -C "$wt" rev-parse -q --verify "@{u}" >/dev/null; then
      [[ -z $(git -C "$wt" rev-list "@{u}..HEAD" 2>/dev/null) ]] || continue
    elif [[ -n $(git -C "$wt" rev-list HEAD --not --remotes 2>/dev/null | head -1) ]]; then
      continue
    fi
    state=$(cd "$wt" && gh pr view "$br" --json state --jq .state 2>/dev/null)
    old=$(find "$wt" -maxdepth 0 -mtime +14 2>/dev/null)
    [[ $state == MERGED || $state == CLOSED || ( -z $state && -n $old ) ]] || continue
    if git -C "$main" worktree remove "$wt" 2>/dev/null; then echo "removed worktree $wt (branch $br kept, PR ${state:-none})"; fi
  done
done
exit 0
