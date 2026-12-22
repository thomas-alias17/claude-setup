#!/usr/bin/env bash
# Optional PreToolUse guard (matcher "Bash") for projects that must never call AWS: blocks the aws, sam and cdk CLIs.
# Not in hooks.json: add it to the project's .claude/settings.json where you want it.
cmd=$(jq -r '.tool_input.command // empty')

deny() {
  jq -n --arg r "$1" '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: $r}}'
  exit 0
}

grep -qE '(^|[;&|(`])[[:space:]]*([A-Za-z_]+=[^[:space:]]*[[:space:]]+)*((sudo|env|timeout[[:space:]]+[^[:space:]]+)[[:space:]]+)*(aws|sam|cdk)([[:space:]]|$)' <<<"$cmd" && deny "AWS CLI calls are forbidden in this project."
exit 0
