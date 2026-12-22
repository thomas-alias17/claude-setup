#!/usr/bin/env bash
# Review receipts for ship pushes, keyed by git tree.
# write <kind>: record that the tree in the index (what the next commit will hold) passed review (kind: workflow, review).
# check [dir]: exit 0 when HEAD's tree has a receipt, or HEAD is a merge of the base branch into a receipted tree
#              with no conflicts; otherwise print why and exit 1.
set -uo pipefail
R=${SHIP_STATE_DIR:-$HOME/.claude/state}/receipts
mkdir -p "$R"
case ${1:-} in
  write)
    kind=${2:?usage: receipt.sh write workflow|review}
    tree=$(git write-tree) || exit 1
    printf '%s %s %s %s\n' "$kind" "$(date -Is)" "$(git rev-parse --show-toplevel)" "$(git branch --show-current)" > "$R/$tree"
    echo "receipt $kind for tree ${tree:0:12}" ;;
  check)
    cd "${2:-.}" || exit 1
    tree=$(git rev-parse 'HEAD^{tree}')
    [[ -f $R/$tree ]] && exit 0
    if git rev-parse -q --verify HEAD^2 >/dev/null; then
      p1=$(git rev-parse 'HEAD^1^{tree}')
      base=$(git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null || echo origin/main)
      if [[ -f $R/$p1 ]] && git merge-base --is-ancestor HEAD^2 "$base" \
        && git merge-tree --write-tree HEAD^1 HEAD^2 >/dev/null 2>&1 \
        && [[ $(git merge-tree --write-tree HEAD^1 HEAD^2 2>/dev/null | head -1) == "$tree" ]]; then
        exit 0
      fi
    fi
    echo "No review receipt for what HEAD holds (tree ${tree:0:12}). Run a change-review subagent on the change since the last push, fix what it confirms, stage, run 'bash $0 write review', commit, then push. A base merge that needed conflict resolution needs the same."
    exit 1 ;;
  *) echo "usage: receipt.sh write <kind> | check [dir]"; exit 1 ;;
esac
