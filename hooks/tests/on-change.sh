#!/usr/bin/env bash
# Runs tests/run.sh when a hook or ship script changed since the last passing run.
# --hook: SessionStart output (JSON additionalContext on failure). Otherwise prints one line on failure.
H=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
STAMP=$HOME/.claude/state/devkit/hook-tests.ok
mkdir -p "$(dirname "$STAMP")"
changed=$(find "$H" "$H/tests" "$H/../skills/ship" -maxdepth 1 -name '*.sh' -newer "$STAMP" 2>/dev/null)
[[ -f $STAMP && -z $changed ]] && exit 0
out=$(bash "$H/tests/run.sh" 2>&1)
if [[ $? -eq 0 ]]; then touch "$STAMP"; exit 0; fi
msg="Hook tests failed after a change to the devkit hooks or ship scripts. Tell the user in one line and show these lines: $(grep -E '^FAIL|passed' <<<"$out" | head -10 | tr '\n' ';')"
if [[ ${1:-} == --hook ]]; then
  jq -n --arg m "$msg" '{hookSpecificOutput:{hookEventName:"SessionStart",additionalContext:$m}}'
else
  echo "$msg"
fi
exit 0
