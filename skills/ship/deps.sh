#!/usr/bin/env bash
# Brings a worktree's node_modules (next to every tracked package-lock.json) and vendor (composer) in line with its
# lock files, so builds never stop on a package the main checkout's copy lacks. Run from inside a linked worktree:
# worktree.sh calls it, and so does qa.md before any build. Those folders are hardlinked to the main checkout's
# (worktree.sh), so the files npm and composer rewrite in place are first replaced by real copies; changed packages
# are re-extracted, which never writes through a hardlink. Does nothing when the dry run says nothing would change.
set -euo pipefail
WT=$(git rev-parse --show-toplevel)
MAIN=$(git worktree list --porcelain | sed -n '1s/^worktree //p')
[[ $WT != "$MAIN" ]] || { echo "deps.sh: refusing the main checkout ($WT)"; exit 1; }
unshare() { local f; for f in "$@"; do [[ -f $f && $(stat -c %h "$f") -gt 1 ]] || continue; cp -p "$f" "$f.unshare" && mv -f "$f.unshare" "$f"; done; }
while read -r lock; do
  dir=$WT/$(dirname "$lock"); dir=${dir%/.}
  command -v npm >/dev/null || { echo "deps.sh: npm not found, skipping $lock"; continue; }
  plan=$(cd "$dir" && npm install --dry-run --no-audit --no-fund --ignore-scripts </dev/null 2>&1 | tail -1)
  [[ $plan == "up to date"* ]] && { echo "npm ${dir#"$WT"}: up to date"; continue; }
  echo "npm ${dir#"$WT"}: $plan, installing"
  unshare "$dir/node_modules/.package-lock.json"
  (cd "$dir" && nice npm install --no-save --no-audit --no-fund </dev/null)
  git -C "$dir" diff --quiet -- package-lock.json || { echo "deps.sh: npm changed package-lock.json in $dir"; exit 1; }
done < <(git -C "$WT" ls-files -- 'package-lock.json' '*/package-lock.json')
if [[ -f $WT/composer.lock ]] && command -v composer >/dev/null; then
  if (cd "$WT" && composer install --dry-run --no-interaction 2>&1 | grep -q 'Nothing to install, update or remove'); then
    echo "composer: up to date"
  else
    echo "composer: installing"
    shopt -s nullglob
    unshare "$WT"/vendor/autoload.php "$WT"/vendor/composer/*
    (cd "$WT" && nice composer install --no-interaction)
  fi
fi
other=$(git -C "$WT" ls-files -- 'requirements*.txt' 'poetry.lock' 'uv.lock' 'Pipfile.lock' 'go.sum' 'Cargo.lock' 'Gemfile.lock' 'yarn.lock' 'pnpm-lock.yaml' '*/yarn.lock' '*/pnpm-lock.yaml' | tr '\n' ' ')
[[ -z $other ]] || echo "deps.sh: only npm (package-lock.json) and composer are installed here; install for $other with the project's documented command"
