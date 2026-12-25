#!/usr/bin/env bash
# Called by guard-commands.sh with a Bash command. Prints "deny<TAB>reason" when the command would post, react, resolve,
# approve-with-text or edit on a GitHub PR outside what agents may do; prints nothing otherwise.
# Allowed: "@coderabbitai review" as a PR comment, a bare "gh pr review --approve", and replies or (un)resolves on a
# review thread whose every comment is from a bot (one GitHub API call checks). Anything it cannot verify is denied.
# Tests set GH_POST_GUARD_AUTHORS ("type login" pairs, comma-separated) and GH_POST_GUARD_LOGIN instead of calling GitHub.
cmd=$1
deny() { printf 'deny\t%s\n' "$1"; exit 0; }
HUMAN="Agents never post, react, resolve or approve with text on GitHub PR threads a person wrote in. Give the user a draft reply instead."
# stdin: "type login" per comment, oldest first. A bot thread: a bot opened it, and every other comment is a bot's or
# this account's (the agent replies as the user). The user's own hand-written note in a bot thread is indistinguishable.
me() {
  [[ -n ${GH_POST_GUARD_LOGIN:-} ]] && { echo "$GH_POST_GUARD_LOGIN"; return; }
  local f=$HOME/.claude/state/devkit/gh-login
  [[ -s $f ]] || { mkdir -p "${f%/*}"; gh api user --jq .login > "$f" 2>/dev/null; }
  cat "$f" 2>/dev/null
}
all_bots() {
  local t first; t=$(sed '/^$/d'); [[ -n $t ]] || return 1
  first=$(head -1 <<<"$t"); [[ $first == Bot* ]] || return 1
  ! awk -v me="$(me)" '$1 != "Bot" && $2 != me {bad=1} END {exit !bad}' <<<"$t"
}
# Runs an author lookup until it answers, for up to 12 s (the guard hook's limit is 15 s). A lookup that never answers
# denies with UNCHECKED; one that finds a person denies with HUMAN.
UNCHECKED="GitHub did not answer the thread author check (tried for 12 s), so nothing was posted. This says nothing about who wrote in the thread: run the same command again; never hand a bot thread to the user."
check_authors() { # $1 what, rest: lookup command
  local what=$1 out end=$((SECONDS + 12)); shift
  until out=$("$@") && [[ -n $out ]]; do
    (( SECONDS + 4 < end )) || deny "$UNCHECKED"
    sleep 1
  done
  all_bots <<<"$out" || deny "$HUMAN $what has a human comment."
}
authors_thread() { # $1 PRRT_ id
  [[ -n ${GH_POST_GUARD_AUTHORS:-} ]] && { tr ',' '\n' <<<"$GH_POST_GUARD_AUTHORS"; return; }
  timeout 6 gh api graphql -f id="$1" -f query='query($id:ID!){node(id:$id){... on PullRequestReviewThread{comments(first:100){nodes{author{__typename login}}}}}}' \
    --jq '.data.node.comments.nodes[].author | "\(.__typename) \(.login)"' 2>/dev/null
}
authors_comment() { # $1 owner/repo, $2 review comment id
  [[ -n ${GH_POST_GUARD_AUTHORS:-} ]] && { tr ',' '\n' <<<"$GH_POST_GUARD_AUTHORS"; return; }
  local meta pr root
  meta=$(timeout 3 gh api "repos/$1/pulls/comments/$2" --jq '"\(.pull_request_url | split("/") | last) \(.in_reply_to_id // .id)"' 2>/dev/null) || return
  read -r pr root <<<"$meta"
  timeout 3 gh api --paginate "repos/$1/pulls/$pr/comments" --jq ".[] | select((.in_reply_to_id // .id) == $root) | \"\\(.user.type) \\(.user.login)\"" 2>/dev/null
}
only_coderabbit() { grep -qE "(--body|-b|-f[[:space:]]+body=|-F[[:space:]]+body=)[[:space:]=]*['\"]?@coderabbitai review['\"]?([[:space:]]|$)" <<<"$cmd" && ! grep -qE -- '--body-file|-F[[:space:]]+body=@' <<<"$cmd"; }

# gh pr comment / gh pr review
if grep -qE '(^|[;&|(]|[[:space:]])gh[[:space:]]+pr[[:space:]]+comment([[:space:]]|$)' <<<"$cmd"; then
  only_coderabbit || deny "$HUMAN Only '@coderabbitai review' may be posted as a PR comment."
fi
if grep -qE '(^|[;&|(]|[[:space:]])gh[[:space:]]+pr[[:space:]]+review([[:space:]]|$)' <<<"$cmd"; then
  if ! grep -qE -- '--approve|(^|[[:space:]])-a([[:space:]]|$)' <<<"$cmd" || grep -qE -- '(^|[[:space:]])(-b|--body|-F|--body-file|-r|--request-changes|-c|--comment)([[:space:]=]|$)' <<<"$cmd"; then
    deny "$HUMAN Only a bare 'gh pr review --approve' is allowed."
  fi
fi
grep -qE '(^|[;&|(]|[[:space:]])gh[[:space:]]+api([[:space:]]|$)' <<<"$cmd" || exit 0

# GraphQL mutations
if grep -qE 'mutation' <<<"$cmd"; then
  if grep -qE '(resolveReviewThread|unresolveReviewThread|addPullRequestReviewThreadReply)' <<<"$cmd" \
    && ! grep -qE '(addComment|addPullRequestReview[^T]|addPullRequestReviewComment|submitPullRequestReview|addReaction|removeReaction|minimizeComment|updateIssueComment|updatePullRequestReviewComment|deleteIssueComment|deletePullRequestReviewComment|markPullRequestReadyForReview|mergePullRequest|enablePullRequestAutoMerge)' <<<"$cmd"; then
    ids=$(grep -oE 'PRRT_[A-Za-z0-9_-]+' <<<"$cmd" | sort -u)
    [[ -n $ids ]] || deny "$HUMAN The thread id (PRRT_...) must be written in the command so the guard can check its authors."
    for id in $ids; do check_authors "Thread $id" authors_thread "$id"; done
    exit 0
  fi
  grep -qE '(addComment|addPullRequestReview|submitPullRequestReview|addReaction|removeReaction|minimizeComment|updateIssueComment|updatePullRequestReviewComment|deleteIssueComment|deletePullRequestReviewComment|markPullRequestReadyForReview|mergePullRequest|enablePullRequestAutoMerge)' <<<"$cmd" \
    && deny "$HUMAN This GraphQL mutation posts to or changes a PR's conversation."
  exit 0
fi

# REST: only writes matter (fields, --input, or a non-GET method)
grep -qE -- '(^|[[:space:]])(-f|-F|--field|--raw-field|--input)([[:space:]=]|$)|(-X|--method)[[:space:]=]*(POST|PATCH|PUT|DELETE)' <<<"$cmd" || exit 0
grep -qE '(-X|--method)[[:space:]=]*GET' <<<"$cmd" && exit 0
repo=$(grep -oE 'repos/[^/[:space:]]+/[^/[:space:]]+/' <<<"$cmd" | head -1 | sed -E 's#^repos/##; s#/$##')
if [[ $cmd =~ pulls/([0-9]+/)?comments/([0-9]+)/replies ]]; then
  [[ -n $repo ]] || deny "$HUMAN The repo must be written as repos/<owner>/<repo>/ so the guard can check the thread."
  check_authors "That review thread" authors_comment "$repo" "${BASH_REMATCH[2]}"
  exit 0
fi
if grep -qE 'issues/[0-9]+/comments([[:space:]"'"'"']|$)' <<<"$cmd"; then
  only_coderabbit || deny "$HUMAN Only '@coderabbitai review' may be posted as a PR comment."
  exit 0
fi
grep -qE '(pulls/[0-9]+/(comments|reviews|requested_reviewers/?$)|pulls/comments/[0-9]+|issues/comments/[0-9]+|/reactions|pulls/[0-9]+/merge|pulls/[0-9]+/reviews/[0-9]+)' <<<"$cmd" \
  && deny "$HUMAN This API call writes to a PR's conversation."
exit 0
