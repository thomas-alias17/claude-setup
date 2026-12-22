#!/usr/bin/env bash
# Run from inside a fresh linked worktree (EnterWorktree) to make it buildable like the main checkout.
# Dependencies: hardlink copies (cp -al) of node_modules next to every tracked package-lock.json, and of vendor
# when composer.lock is tracked, so the worktree's installs replace files there without touching the main
# checkout's, and __DIR__-relative autoloaders point at the worktree.
# Untracked local config (env files, auth.json, .npmrc, CLAUDE.local.md): symlinked to the main checkout's copy,
# never copied or read. Override the list with SHIP_LOCAL_FILES (space-separated paths relative to the repo root).
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
WT=$(git rev-parse --show-toplevel)
MAIN=$(git worktree list --porcelain | sed -n '1s/^worktree //p')
[[ $WT != "$MAIN" ]] || { echo "Not in a linked worktree: $WT is the main checkout"; exit 1; }
dirs=()
while read -r lock; do
  d=$(dirname "$lock"); [[ $d == . ]] && dirs+=(node_modules) || dirs+=("$d/node_modules")
done < <(git ls-files -- 'package-lock.json' '*/package-lock.json')
git ls-files --error-unmatch -- composer.lock >/dev/null 2>&1 && dirs+=(vendor)
for d in "${dirs[@]}"; do
  [[ -d $MAIN/$d && ! -e $WT/$d ]] || continue
  [[ -d $(dirname "$WT/$d") ]] || continue
  cp -al "$MAIN/$d" "$WT/$d" && echo "copied $d"
done
shopt -s nullglob dotglob
if [[ -n ${SHIP_LOCAL_FILES:-} ]]; then
  read -ra local_files <<<"$SHIP_LOCAL_FILES"; local_files=("${local_files[@]/#/$MAIN/}")
else
  local_files=("$MAIN"/.env "$MAIN"/.env.* "$MAIN"/auth.json "$MAIN"/.npmrc "$MAIN"/*/.npmrc "$MAIN"/CLAUDE.local.md)
fi
for f in "${local_files[@]}"; do
  [[ -f $f ]] || continue
  rel=${f#"$MAIN"/}
  [[ $rel == *.example ]] && continue
  git -C "$MAIN" ls-files --error-unmatch -- "$rel" >/dev/null 2>&1 && continue
  [[ -e $WT/$rel || -L $WT/$rel || ! -d $(dirname "$WT/$rel") ]] && continue
  ln -s "$f" "$WT/$rel" && echo "linked $rel"
done
bash "$HERE/deps.sh"
echo "worktree ready: $WT (branch $(git branch --show-current))"
