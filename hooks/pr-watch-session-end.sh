#!/usr/bin/env bash
# SessionEnd: stop the PR watchers this session started, then prune old state in the background.
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
sid=$(jq -r '.session_id // ""')
[[ -n "$sid" ]] && bash "$HERE/pr-watch.sh" kill-session "$sid" >/dev/null 2>&1
setsid nohup bash "$HERE/pr-watch.sh" prune >/dev/null 2>&1 < /dev/null &
exit 0
