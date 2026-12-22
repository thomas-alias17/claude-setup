#!/usr/bin/env bash
# PreToolUse on the Chrome DevTools MCP navigate_page and new_page: browser QA never opens a production site, where it
# could create real orders or accounts.
# Settings, as environment variables (for example in the "env" block of settings.json):
#   QA_BLOCKED_DOMAINS  Space-separated production domains, e.g. "example.com example.io". A domain also blocks its
#                       subdomains. Empty (the default) allows every host.
#   QA_ALLOWED_HOSTS    Space-separated exceptions inside a blocked domain, e.g. "staging.example.com dev.example.io".
#                       An entry also allows its subdomains.
url=$(jq -r '.tool_input.url // empty')
[[ -n $url && -n ${QA_BLOCKED_DOMAINS:-} ]] || exit 0
host=$(sed -E 's#^[a-zA-Z][a-zA-Z0-9+.-]*://##; s#[/?\#].*##; s#.*@##; s#:[0-9]+$##; s#\.$##' <<<"$url" | tr 'A-Z' 'a-z')
under() { [[ $host == "$1" || $host == *".$1" ]]; }   # the host is $1 or a subdomain of it
for d in ${QA_ALLOWED_HOSTS:-}; do d=${d,,}; under "${d%.}" && exit 0; done
for d in $QA_BLOCKED_DOMAINS; do
  d=${d,,}; d=${d%.}
  under "$d" || continue
  jq -n --arg r "$host is a production host (QA_BLOCKED_DOMAINS has $d): run QA on a dev or staging host." \
    '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: $r}}'
  exit 0
done
