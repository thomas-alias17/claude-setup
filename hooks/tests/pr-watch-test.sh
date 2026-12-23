#!/usr/bin/env bash
# Tests for pr-watch.sh: runs the real hook against fake GitHub replies, in a temp folder. Touches no real PR.
# Run: bash hooks/tests/pr-watch-test.sh   (about 40 s)
set -uo pipefail
HOOK="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/pr-watch.sh"
URL="https://github.com/example/app/pull/777"
ROOT=$(mktemp -d)   # left in /tmp for the OS to clear
REPO="$ROOT/repo"; BRANCH="pr-branch"
git init -q -b "$BRANCH" "$REPO" && git -C "$REPO" -c user.name=t -c user.email=t@example.com commit -q --allow-empty -m init
git -C "$REPO" remote add origin "$ROOT/no-such-remote/example/app.git"   # matches example/app, and its fetch fails offline
mkdir -p "$ROOT/code"   # PR_WATCH_CODE_DIR: empty, so only the session folder counts as a clone
PASS=0; FAIL=0

check()  { jq -nc --arg n "$1" --arg s "$2" --arg c "$3" --argjson id "$4" --arg app "${5:-github-actions}" \
  '{__typename: "CheckRun", databaseId: $id, name: $n, status: $s, conclusion: (if $c == "" then null else $c end), detailsUrl: "https://github.com/example/app/runs/\($id)", checkSuite: {app: {slug: $app}}}'; }
status() { jq -nc --arg n "$1" --arg s "$2" '{__typename: "StatusContext", context: $n, state: $s, targetUrl: "https://ci.example/\($n)"}'; }
thread() { jq -nc --arg id "$1" --arg c "$2" --arg who "$3" --arg type "$4" --argjson resolved "${5:-false}" \
  '{id: $id, isResolved: $resolved, path: "src/x.js", line: 3, comments: {nodes: [{id: $c, body: "<b>please</b> rename this", url: "https://x/\($c)", author: {login: $who, __typename: $type}}]}}'; }
approved() { jq -nc --arg who "$1" '{state: "APPROVED", author: {login: $who, __typename: "User"}}'; }
# A fake GitHub reply. $1 = spec: {state, head, checks, threads, latest}
fx() { jq -n --argjson s "$1" --arg b "$BRANCH" '{data: {repository: {pullRequest: {
  state: ($s.state // "OPEN"), headRefName: ($s.head // $b), baseRefName: "master", mergeable: ($s.mergeable // "MERGEABLE"),
  commits: {nodes: [{commit: {oid: "sha1", statusCheckRollup: {contexts: {nodes: ($s.checks // [])}}}}]},
  latestReviews: {nodes: ($s.latest // [])}, reviews: {nodes: []}, comments: {nodes: []}, reviewThreads: {nodes: ($s.threads // [])}}}}}'; }

# run_case <name> <round> <seen JSON> <extra VAR=value...> -- <spec...>; sets OUT CODE SECS D CALLS
run_case() {
  local name=$1 round=$2 seen=$3 i=0 t0; shift 3
  local -a extra=(); while [[ "$1" != -- ]]; do extra+=("$1"); shift; done; shift
  CASE="$ROOT/$name"; D="$CASE/state/example_app_777"
  mkdir -p "$D"; echo me-login > "$CASE/state/me"
  if [[ "$round" != none ]]; then echo "$round" > "$D/round"; echo "$seen" > "$D/seen.json"; fi
  : > "$CASE/fixtures"
  for s in "$@"; do fx "$s" > "$CASE/fx$i.json"; echo "$CASE/fx$i.json" >> "$CASE/fixtures"; i=$((i + 1)); done
  local cmd="${CMD:-bash $HOOK rearm $URL}"
  local input; input=$(jq -nc --arg cmd "$cmd" --arg cwd "${CWD:-$REPO}" --arg resp "${RESP:-}" \
    '{tool_input: {command: $cmd}, tool_response: {stdout: $resp}, hook_event_name: "PostToolUse", session_id: "test", cwd: $cwd}')
  t0=$(date +%s)
  OUT=$(
    export PR_WATCH_STATE_ROOT="$CASE/state" PR_WATCH_FIXTURES="$CASE/fixtures" PR_WATCH_INTERVAL=1 PR_WATCH_SETTLE=0 \
      PR_WATCH_QUIET=4 PR_WATCH_MAX_CI_WAIT=3 PR_WATCH_MAX_ARM=30 \
      PR_WATCH_CODE_DIR="$ROOT/code" PR_WATCH_REVIEW_COMMENT=
    for kv in "${extra[@]}"; do export "$kv"; done
    bash "$HOOK" <<<"$input" 2>&1
  ); CODE=$?
  SECS=$(( $(date +%s) - t0 )); CALLS=$(cat "$CASE/state/.calls" 2>/dev/null || echo 0)
  CUR="$name"
}
ok()   { PASS=$((PASS + 1)); echo "PASS  $CUR: $1"; }
bad()  { FAIL=$((FAIL + 1)); echo "FAIL  $CUR: $1"; echo "      exit=$CODE secs=$SECS calls=$CALLS round=$(cat "$D/round" 2>/dev/null) seen=$(tr -d ' \n' < "$D/seen.json" 2>/dev/null)"; echo "$OUT" | sed 's/^/      | /' | head -20; }
expect() { local desc=$1; shift; if "$@"; then ok "$desc"; else bad "$desc"; fi; }
has()    { grep -qF -- "$1" <<<"$OUT"; }
lacks()  { ! grep -qF -- "$1" <<<"$OUT"; }
round_is() { [[ "$(cat "$D/round" 2>/dev/null)" == "$1" ]]; }
seen_has() { jq -e --arg id "$1" 'index($id) != null' "$D/seen.json" >/dev/null 2>&1; }

PASSING=$(check static-analysis COMPLETED SUCCESS 1)
FAILING=$(check lint COMPLETED FAILURE 61)
RUNNING=$(check tests IN_PROGRESS "" 70)
HUMAN=$(thread T1 C1 a-reviewer User)
BOT=$(thread T2 C2 coderabbitai Bot)
RESOLVED=$(thread T3 C3 other-reviewer User true)
MINE=$(thread T4 C4 me-login User)

run_case merged 0 '[]' -- '{"state": "MERGED"}'
expect "exits quietly" test "$CODE" = 0 -a -z "$OUT"
expect "state folder removed" test ! -d "$D"

run_case approved-green 0 '[]' -- "{\"latest\": [$(approved a), $(approved b)], \"checks\": [$PASSING]}"
expect "wakes with approvals + green CI" test "$CODE" = 2
expect "message says approvals and green CI" has "2 approvals and green CI"
expect "marked stopped" test -f "$D/stopped"

run_case approved-with-comment 0 '[]' -- "{\"latest\": [$(approved a), $(approved b)], \"checks\": [$PASSING], \"threads\": [$HUMAN]}"
expect "approval + new comment still gets a round" has "[thread, HUMAN]"
expect "not stopped" test ! -f "$D/stopped"

run_case approved-changes-requested 1 '[]' -- "{\"latest\": [$(approved a), $(approved b), {\"state\": \"CHANGES_REQUESTED\", \"author\": {\"login\": \"c\", \"__typename\": \"User\"}}], \"checks\": [$PASSING]}"
expect "a third reviewer's change request keeps the watch" lacks "approvals and green CI"

run_case approved-red-seen 1 '["check:61"]' -- "{\"latest\": [$(approved a), $(approved b)], \"checks\": [$FAILING]}"
expect "does not stop on approvals while CI is red" lacks "green CI"
expect "ends on the quiet timer" has "nothing new"
expect "round unchanged" round_is 1

run_case fail-waits-for-ci 0 '[]' -- "{\"checks\": [$FAILING, $RUNNING]}"
expect "waits for running CI, then sends at the 3 s cap" test "$SECS" -ge 3
expect "one failing check delivered" has "0 new comment(s), 1 failing check(s)"
expect "check line shown" has "[check] lint: FAILURE"
expect "round 1" round_is 1
expect "check marked seen" seen_has "check:61"

run_case fail-then-ci-done 0 '[]' PR_WATCH_MAX_CI_WAIT=100 -- "{\"checks\": [$FAILING, $RUNNING]}" "{\"checks\": [$FAILING, $RUNNING]}" "{\"checks\": [$FAILING, $(check tests COMPLETED FAILURE 62)]}"
expect "sends once CI finished, both failures in one round" has "2 failing check(s)"
expect "polled until CI finished" test "$CALLS" -ge 3

run_case comment-goes-now 0 '[]' -- "{\"checks\": [$RUNNING], \"threads\": [$HUMAN, $BOT, $RESOLVED, $MINE]}"
expect "comments go out without waiting for CI" test "$SECS" -le 2
expect "human + bot comment, not resolved or own" has "2 new comment(s), 0 failing check(s)"
expect "human marked HUMAN" has "[thread, HUMAN] a-reviewer"
expect "bot marked bot" has "[thread, bot] coderabbitai"
expect "HTML stripped from summary" lacks "<b>"
expect "resolved thread skipped" lacks "other-reviewer"
expect "own comment skipped" bash -c '[[ $(cat "$0") != *C4* ]]' "$D/seen.json"
expect "human instructions included" has "HUMAN threads (any person in the thread) and comments: never reply"
expect "round summary requested" has "End the round with a short summary for the user"
expect "CodeRabbit push-back covered" has "Not worth fixing: reply on the thread with the reason and resolve it"

run_case branch-mismatch 0 '[]' -- "{\"head\": \"someone-elses-branch\", \"threads\": [$HUMAN]}"
expect "tells the agent not to fix" has "isn't checked out"
expect "round not used" round_is 0
expect "comment not marked seen" bash -c '[[ $(tr -d " \n" < "$0") == "[]" ]]' "$D/seen.json"

CWD="$ROOT" run_case no-clone 0 '[]' -- "{\"threads\": [$HUMAN]}"
expect "tells the agent to clone the repo" has "no clone of example/app was found"
expect "round not used" round_is 0

run_case conflict 0 '[]' -- '{"mergeable": "CONFLICTING"}'
expect "conflict wakes the agent" has "1 merge conflict(s)"
expect "conflict line names the base" has "[conflict] the PR branch conflicts with master"
expect "merge instructions included" has "never rebase"

run_case conflict-seen 1 '["conflict:sha1"]' -- '{"mergeable": "CONFLICTING"}'
expect "same conflict not sent twice" has "nothing new"

run_case approved-green-conflicting 0 '["conflict:sha1"]' -- "{\"mergeable\": \"CONFLICTING\", \"latest\": [$(approved a), $(approved b)], \"checks\": [$PASSING]}"
expect "does not stop on approvals while conflicting" lacks "green CI"

run_case mergeable-unknown 0 '[]' -- '{"mergeable": "UNKNOWN"}'
expect "UNKNOWN (GitHub still computing) is not a conflict" lacks "[conflict]"

run_case coderabbit-and-status 0 '[]' -- "{\"checks\": [$(check CodeRabbit COMPLETED FAILURE 80 coderabbitai), $(status ci/legacy ERROR)]}"
expect "CodeRabbit's check ignored" lacks "[check] CodeRabbit"
expect "status-style check delivered" has "[check] ci/legacy: ERROR"

run_case flaky-rerun 1 '["check:61"]' -- "{\"checks\": [$(check lint COMPLETED FAILURE 63)]}"
expect "a re-run that fails again is new" has "1 failing check(s)"

run_case already-seen 1 '["C1"]' -- "{\"threads\": [$HUMAN]}"
expect "seen comment not sent again" has "nothing new"

run_case last-round 5 '[]' -- "{\"threads\": [$HUMAN]}"
expect "round 6 says it's the last" has "This is the last round"

run_case round-cap 6 '[]' -- "{\"threads\": [$HUMAN]}"
expect "no watch after 6 rounds" test "$CODE" = 0 -a -z "$OUT" -a "$CALLS" = 0

run_case quiet 0 '[]' -- "{\"checks\": [$PASSING]}"
expect "quiet stop after the quiet period" has "nothing new"
expect "quiet stop not before 4 s" test "$SECS" -ge 4

run_case ci-holds-quiet 0 '[]' PR_WATCH_MAX_ARM=8 -- "{\"checks\": [$RUNNING]}"
expect "running CI holds the quiet timer until the max watch time" test "$SECS" -ge 8

CMD="ls -la" run_case unrelated-command 0 '[]' -- '{}'
expect "other Bash commands do nothing" test "$CODE" = 0 -a -z "$OUT" -a "$CALLS" = 0

CMD="gh pr create --draft --title x --body-file y" RESP="$URL" run_case pr-create none '[]' -- "{\"threads\": [$HUMAN]}"
expect "gh pr create starts a fresh watch" has "round 1/6"
expect "stores the PR URL" bash -c '[[ $(cat "$0") == "$1" ]]' "$D/url" "$URL"

# Push re-arm: the PR comes from the folder and branch the push used, matched on the pushed commit.
mkdir -p "$ROOT/push-bin"
cat > "$ROOT/push-bin/gh" <<'EOF'
#!/usr/bin/env bash
[[ "$1 $2 $3" == "pr list --head" ]] || exit 99
sha=${PR_WATCH_TEST_HEAD_SHA:-$(git rev-parse --verify -q "refs/heads/$4")}
jq -nc --arg b "$4" --arg s "$sha" --argjson n "${PR_WATCH_TEST_PR_COUNT:-1}" \
  '[range($n) | {url: "https://github.com/example/app/pull/\(777 + .)", isDraft: false, headRefName: $b, headRefOid: $s}]'
EOF
chmod 700 "$ROOT/push-bin/gh"
WT="$ROOT/wt with spaces"
git -C "$REPO" worktree add -q -b wt-branch "$WT" && git -C "$WT" -c user.name=t -c user.email=t@t commit -q --allow-empty -m wt
WT_SPEC="{\"head\": \"wt-branch\", \"threads\": [$HUMAN]}"
PUSHENV=(PATH="$ROOT/push-bin:$PATH" PR_WATCH_PUSH_RETRY=0)
CMD="git -C \"$WT\" push origin wt-branch" run_case push-git-c 0 '[]' "${PUSHENV[@]}" -- "$WT_SPEC"
expect "git -C push arms the worktree's PR" has "[thread, HUMAN]"
expect "round runs in the worktree" has "$WT"
CMD="cd \"$WT\" && git push" run_case push-cd 0 '[]' "${PUSHENV[@]}" -- "$WT_SPEC"
expect "cd && push arms the worktree's PR" has "[thread, HUMAN]"
CMD="git push" run_case push-session-folder 0 '[]' "${PUSHENV[@]}" -- "{\"threads\": [$HUMAN]}"
expect "plain push from the session folder still arms" has "[thread, HUMAN]"
CMD="git -C \"$WT\" push origin wt-branch" run_case push-stale-head 0 '[]' "${PUSHENV[@]}" PR_WATCH_TEST_HEAD_SHA=0000000000000000000000000000000000000000 -- "$WT_SPEC"
expect "PR head not at the pushed commit: nothing armed" test "$CODE" = 0 -a -z "$OUT" -a "$CALLS" = 0
CMD="git -C \"$WT\" push origin wt-branch" run_case push-two-prs 0 '[]' "${PUSHENV[@]}" PR_WATCH_TEST_PR_COUNT=2 -- "$WT_SPEC"
expect "two matching PRs: nothing armed" test "$CODE" = 0 -a -z "$OUT" -a "$CALLS" = 0
CMD="git -C \"$WT\" push origin wt-branch:other" run_case push-other-dest 0 '[]' "${PUSHENV[@]}" -- "$WT_SPEC"
expect "push to a differently named branch: nothing armed" test "$CODE" = 0 -a -z "$OUT" -a "$CALLS" = 0

echo
echo "$PASS passed, $FAIL failed  (temp files: $ROOT)"
(( FAIL == 0 ))