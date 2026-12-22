#!/usr/bin/env bash
# SessionStart: checks what a ship run needs, in parallel, and tells the agent only what is broken. Never changes anything.
# Runs only inside a git repo.
input=$(cat)
cwd=$(jq -r '.cwd // empty' <<<"$input" 2>/dev/null)
[[ -n $cwd ]] && git -C "$cwd" rev-parse --git-dir >/dev/null 2>&1 || exit 0
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
( timeout 8 gh api user --jq .login >/dev/null 2>&1 || echo "gh is not logged in or GitHub is unreachable: run gh auth login" ) > "$tmp/gh" &
( avail=$(df -Pk "$HOME" | awk 'NR==2{print int($4/1048576)}'); (( avail < 10 )) && echo "only ${avail} GB free on the home disk" ) > "$tmp/disk" &
( timeout 8 git -C "$cwd" ls-remote --exit-code -q origin HEAD >/dev/null 2>&1 || echo "git cannot reach origin from $cwd" ) > "$tmp/git" &
wait
msg=$(cat "$tmp"/* | sed '/^$/d' | paste -sd ';' -)
[[ -z $msg ]] && exit 0
jq -n --arg m "Preflight found problems for this session: $msg. Mention each to the user in one line when it blocks the current task; fix what you can yourself." '{hookSpecificOutput:{hookEventName:"SessionStart",additionalContext:$m}}'
