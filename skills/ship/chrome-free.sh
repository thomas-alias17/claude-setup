#!/usr/bin/env bash
# Frees the chrome-devtools-mcp Chrome profile before browser QA: closes any Chrome still using it, for example one
# left open by an earlier session. Run it only when no other session is doing browser QA. The profile stays on disk,
# so logins survive. Set CHROME_MCP_PROFILE when your MCP server uses another --user-data-dir.
set -uo pipefail
PROFILE=${CHROME_MCP_PROFILE:-$HOME/.cache/chrome-devtools-mcp/chrome-profile}
pids=$(pgrep -f -- "--user-data-dir=$PROFILE( |$)" | while read -r p; do
  # main browser process only (no --type= child processes)
  grep -qa -- '--type=' /proc/$p/cmdline 2>/dev/null || echo "$p"; done)
if [[ -z $pids ]]; then echo "profile free"; exit 0; fi
echo "closing Chrome $pids (started $(ps -o etime= -p ${pids%% *} | xargs) ago)"
kill $pids
for _ in $(seq 20); do pgrep -f -- "--user-data-dir=$PROFILE( |$)" >/dev/null || { echo "profile free"; exit 0; }; sleep 0.5; done
pkill -KILL -f -- "--user-data-dir=$PROFILE( |$)"; sleep 1
rm -f "$PROFILE/SingletonLock" "$PROFILE/SingletonSocket" "$PROFILE/SingletonCookie"
echo "profile free (forced)"
