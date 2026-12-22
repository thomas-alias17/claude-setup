#!/usr/bin/env bash
# Regression tests for guard-commands.sh, gh-post-guard.sh and qa-host-guard.sh. Run: bash hooks/tests/run.sh
set -uo pipefail
H=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd); pass=0; fail=0
RECEIPT=$H/../skills/ship/receipt.sh
IO=$HOME/code/app; ZL=$HOME/code/api; INF=$HOME/code/infra; WT=$IO/.claude/worktrees/x; SC=/tmp/claude-$(id -u)/s/1/scratchpad
export DEVKIT_TRUSTED_REPOS="/code/app:/code/api" DEVKIT_PROTECTED_DIRS="dist:database/schema"
decision() { # $1 cwd, $2 command
  jq -n --arg c "$2" --arg d "$1" '{tool_name:"Bash",cwd:$d,tool_input:{command:$c}}' | bash "$H/guard-commands.sh" 2>/dev/null \
    | jq -r '.hookSpecificOutput.permissionDecision // "allow"' 2>/dev/null | grep . || echo allow
}
t() { # expected cwd command
  local got; got=$(decision "$2" "$3")
  if [[ $got == "$1" ]]; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL want=$1 got=$got @ $2: $3"; fi
}
# staging-only git
t allow "$IO" "git apply --cached /tmp/p.patch"
t allow "$IO" "git apply --check /tmp/p.patch"
t ask   "$IO" "git apply --index /tmp/p.patch"
t ask   "$IO" "git apply /tmp/p.patch"
t allow "$IO" "git update-index --add --cacheinfo 100644,abc,f.php"
t ask   "$IO" "git update-index --force-remove f.php"
t ask   "$IO" "git apply --cached p && git reset --hard"
# scratchpad
t allow "$SC" "cd $SC && git apply -R x.patch"
t ask   "$SC" "cd $SC && git apply ../../x.patch"
t ask   "$SC" "cd $SC && git -C /srv/x apply y.patch"
# base merges
t allow "$IO" "export GIT_AUTHOR_NAME='A' GIT_AUTHOR_EMAIL='a@example.com'; git merge --no-edit origin/master"
t allow "$ZL" "git merge --no-edit origin/main"
t ask   "$IO" "git merge --no-edit origin/feature-x"
t ask   "$IO" "git merge -s ours origin/master"
t ask   "$INF" "git merge --no-edit origin/master"
# branch rename in worktree
t allow "$WT" "git branch -m feat-x && echo renamed"
t ask   "$IO" "git branch -m feat-x"
t ask   "$WT" "git branch -M master"
t ask   "$WT" "git branch -m a b"
# commits and pushes: free in trusted repos only
t allow "$IO" "git commit -m 'Fix review comments'"
t ask   "$INF" "git commit -m 'Fix review comments'"
t ask   "$IO" "git push --force origin x"
t ask   "$IO" "git add -A"
t ask   "$IO" "git checkout master"
# PRs: drafts only, never marked ready
t deny  "$IO" "gh pr ready 12"
t allow "$IO" "gh pr ready 12 --undo"
t deny  "$IO" "gh pr create --title x --body-file b.md"
t allow "$IO" "gh pr create --draft --title x --body-file b.md"
# env files
t deny  "$IO" "cat .env"
t allow "$IO" "cat .env.example"
# path guard: generated and secret paths are never edited
te() { # expected tool path
  local got; got=$(jq -n --arg t "$2" --arg p "$3" --arg d "$IO" '{tool_name:$t,cwd:$d,tool_input:{file_path:$p}}' | bash "$H/guard-commands.sh" 2>/dev/null | jq -r '.hookSpecificOutput.permissionDecision // "allow"' 2>/dev/null | grep . || echo allow)
  if [[ $got == "$1" ]]; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL want=$1 got=$got $2 $3"; fi
}
te deny  Edit  "$IO/dist/app.js"
te deny  Write "$IO/database/schema/schema.sql"
te deny  Edit  "$IO/auth.json"
te deny  Write "$IO/storage/oauth-private.key"
te allow Edit  "$IO/app/Services/A.php"
te allow Write "$IO/database/migrations/2026_12_18_000000_x.php"
te deny  Read "/x/y/.env"
te deny  Grep "/x/y/.env.local"
te allow Read "/x/y/app.php"
te allow Read "/x/y/.env.example"
t deny  "$IO" "sed -i 's/a/b/' database/schema/schema.sql"
t deny  "$IO" "echo x > dist/x.js"
t allow "$IO" "grep -rn foo database/schema/"
DEVKIT_PROTECTED_DIRS="" te allow Edit "$IO/dist/app.js"
# GitHub posting: only bot-only threads, '@coderabbitai review' and a bare approve
P=https://github.com/example/app/pull/1
t allow "$IO" "gh pr comment $P --body '@coderabbitai review'"
t deny  "$IO" "gh pr comment $P --body 'Fixed in abc123'"
t deny  "$IO" "gh pr review 1 --comment -b 'looks good'"
t allow "$IO" "gh pr review 1 --approve"
t deny  "$IO" "gh pr review 1 --approve -b 'lgtm'"
t deny  "$IO" "gh api repos/example/app/issues/1/comments -f body='thanks'"
t allow "$IO" "gh api repos/example/app/issues/1/comments -f body='@coderabbitai review'"
t deny  "$IO" "gh api graphql -f query='mutation{addPullRequestReview(input:{pullRequestId:\"x\",event:COMMENT}){clientMutationId}}'"
t allow "$IO" "gh api graphql -f query='query{viewer{login}}'"
t allow "$IO" "gh api repos/example/app/pulls/1/comments --paginate"
t deny  "$IO" "gh api -X PATCH repos/example/app/pulls/comments/5 -f body=x"
t deny  "$IO" "gh api repos/example/app/pulls/comments/5/reactions -f content=+1"
export GH_POST_GUARD_LOGIN=agent-account
export GH_POST_GUARD_AUTHORS="Bot coderabbitai,User agent-account"
t allow "$IO" "gh api repos/example/app/pulls/1/comments/5/replies -f body='Fixed in abc123.'"
t allow "$IO" "gh api graphql -f query='mutation{resolveReviewThread(input:{threadId:\"PRRT_abc\"}){thread{id}}}'"
export GH_POST_GUARD_AUTHORS="Bot coderabbitai,User a-reviewer"
t deny  "$IO" "gh api repos/example/app/pulls/1/comments/5/replies -f body='Fixed in abc123.'"
t deny  "$IO" "gh api graphql -f query='mutation{resolveReviewThread(input:{threadId:\"PRRT_abc\"}){thread{id}}}'"
export GH_POST_GUARD_AUTHORS="User a-reviewer,Bot coderabbitai"
t deny  "$IO" "gh api graphql -f query='mutation{resolveReviewThread(input:{threadId:\"PRRT_abc\"}){thread{id}}}'"
unset GH_POST_GUARD_AUTHORS GH_POST_GUARD_LOGIN
# QA host guard: production domains and their subdomains are blocked, listed exceptions allowed
tq() { # expected url [blocked domains] [allowed hosts]
  local got; got=$(jq -n --arg u "$2" '{tool_name:"mcp__chrome-devtools__navigate_page",tool_input:{url:$u}}' \
    | QA_BLOCKED_DOMAINS=${3-"example.com example.io"} QA_ALLOWED_HOSTS=${4-"staging.example.com"} bash "$H/qa-host-guard.sh" 2>/dev/null \
    | jq -r '.hookSpecificOutput.permissionDecision // "allow"' 2>/dev/null | grep . || echo allow)
  if [[ $got == "$1" ]]; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL want=$1 got=$got qa $2"; fi
}
tq deny  "https://example.com/checkout"
tq deny  "https://shop.EXAMPLE.io:8443/x?y=1"
tq deny  "https://user@www.example.com/"
tq allow "https://staging.example.com/checkout"
tq allow "https://a.staging.example.com/"
tq allow "https://notexample.com/"
tq allow "https://example.com.evil.test/"
tq allow "http://localhost:8000/"
tq allow "https://example.com/" ""
# push receipts: a worktree push needs a receipt for HEAD's tree (only when the ship skill's receipt.sh is installed)
if [[ -f $RECEIPT ]]; then
  T=$(mktemp -d); export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.com GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.com
  ( cd "$T" && git init -q -b master r && cd r && git commit -q --allow-empty -m init && git worktree add -q -b wtb .claude/worktrees/wtb ) 2>/dev/null
  RW=$T/r/.claude/worktrees/wtb
  t deny "$IO" "cd $RW && git push"
  ( cd "$RW" && echo b > f && git add f && bash "$RECEIPT" write review >/dev/null && git commit -q -m two )
  t allow "$IO" "cd $RW && git push"
  ( cd "$RW" && echo c > f && git commit -qam three )
  t deny "$IO" "git -C $RW push"
  git -C "$T/r" worktree remove --force "$RW" 2>/dev/null; rm -rf "$T"
else
  echo "skipped receipt tests: $RECEIPT not found"
fi
echo "$pass passed, $fail failed"; (( fail == 0 ))
