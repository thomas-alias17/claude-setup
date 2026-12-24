#!/usr/bin/env bash
# PreToolUse guard for Bash, Read, Grep, Edit, Write, MultiEdit and NotebookEdit.
# - Denies reading or editing secret files (.env and .env.*, except .env.example and .env.testing; auth.json, .npmrc, keys).
# - Denies edits under the generated directories listed in DEVKIT_PROTECTED_DIRS.
# - Asks before every git write and before a broad git add. Denies PR posts that gh-post-guard.sh rejects.
# - Denies gh pr ready (except --undo) and gh pr create without --draft: agents open drafts, a person marks them ready.
# - Denies a push from a ship worktree (<repo>/.claude/worktrees/*) whose tree has no review receipt
#   (skills/ship/receipt.sh, checked only when that script exists).
# Settings, as environment variables (for example in the "env" block of settings.json):
#   DEVKIT_TRUSTED_REPOS   Colon-separated path fragments, e.g. "/code/my-app:/code/my-api". In a session whose cwd
#                          contains one, commit, push, worktree add/remove/move/prune, a new branch and a merge of
#                          origin/main or origin/master run without a prompt; a force push still asks. Default: none.
#   DEVKIT_PROTECTED_DIRS  Colon-separated repo-relative directories no agent writes, e.g. "build:database/schema".
#                          Default: none.
input=$(cat)
# Read and Grep are the most frequent calls and only .env paths matter there: skip jq unless the input mentions .env.
[[ $input =~ \"tool_name\":[[:space:]]*\"(Read|Grep)\" && $input != *.env* ]] && exit 0
HOOKS=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
RECEIPT=$HOOKS/../skills/ship/receipt.sh
SCRATCH=/tmp/claude-$(id -u)/
tool=$(jq -r '.tool_name' <<<"$input")

decide() {
  jq -n --arg d "$1" --arg r "$2" \
    '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: $d, permissionDecisionReason: $r}}'
  exit 0
}

secret_env() {
  local name=${1##*/}
  [[ $name =~ ^\.env(\.[A-Za-z0-9_-]+)*$ ]] || return 1
  [[ $name == *.example || $name == .env.testing ]] && return 1
  return 0
}

trusted_repo() {
  local d IFS=:
  for d in ${DEVKIT_TRUSTED_REPOS:-}; do [[ -n $d && $repo_cwd == *"$d"* ]] && return 0; done
  return 1
}

# Paths no agent edits: the protected directories and secret files.
protected_path() {
  local p=$1 name=${1##*/} d IFS=:
  for d in ${DEVKIT_PROTECTED_DIRS:-}; do
    d=${d%/}; [[ -n $d && ( $p == */$d/* || $p == $d/* ) ]] && return 0
  done
  [[ $name == auth.json || $name == .npmrc || $name =~ \.(pem|key|p12|ppk)$ ]] && return 0
  secret_env "$p"
}

case $tool in
  Edit|Write|MultiEdit|NotebookEdit)
    path=$(jq -r '.tool_input.file_path // .tool_input.notebook_path // empty' <<<"$input")
    [[ -n $path ]] && protected_path "$path" && decide deny "Editing $path is forbidden: it is a secret file or sits in a generated directory (DEVKIT_PROTECTED_DIRS). Ask the user if it really must change."
    ;;
  Read|Grep)
    path=$(jq -r '.tool_input.file_path // .tool_input.path // empty' <<<"$input")
    [[ -n $path ]] && secret_env "$path" && decide deny "Reading $path is forbidden. Read .env.example instead."
    ;;
  Bash)
    cmd=$(jq -r '.tool_input.command' <<<"$input")
    if [[ $cmd == *gh* ]]; then
      gp=$(bash "$HOOKS/gh-post-guard.sh" "$cmd")
      [[ $gp == deny* ]] && decide deny "${gp#deny$'\t'}"
      gh_pr='(^|[;&|(`[:space:]])gh(\.exe)?[[:space:]]+pr[[:space:]]+'
      grep -qE "${gh_pr}ready([[:space:]]|$)" <<<"$cmd" && ! grep -qE -- '--undo' <<<"$cmd" \
        && decide deny "Agents never mark a PR ready for review: give the user the gh pr ready command instead."
      grep -qE "${gh_pr}create([[:space:]]|$)" <<<"$cmd" && ! grep -qE -- '(^|[[:space:]])(--draft|-d)([[:space:]=]|$)' <<<"$cmd" \
        && decide deny "PRs are opened as drafts: add --draft to gh pr create."
    fi
    if [[ -n ${DEVKIT_PROTECTED_DIRS:-} ]]; then
      dirs=$(tr ':' '\n' <<<"$DEVKIT_PROTECTED_DIRS" | sed -E '/^$/d; s#/$##; s/[].[^$*+?(){}|\\]/\\&/g' | paste -sd '|' -)
      if [[ -n $dirs ]] && grep -qE '(sed[[:space:]]+(-[a-zA-Z]*i|--in-place)|>>?|[[:space:]]tee[[:space:]]|[[:space:]](cp|mv|rm|truncate)[[:space:]])[^;&|]*(^|[[:space:]/"'"'"'])('"$dirs"')/' <<<"$cmd"; then
        decide deny "Writing under a generated directory (DEVKIT_PROTECTED_DIRS) is forbidden. Ask the user if it really must change."
      fi
    fi
    while read -r token; do
      secret_env "$token" && decide deny "The command touches ${token##*/}, which is forbidden. Use .env.example instead."
    done < <(grep -oE '(^|[[:space:]/"'"'"'=<>])\.env(\.[A-Za-z0-9_-]+)*([^A-Za-z0-9_.*-]|$)' <<<"$cmd" \
      | grep -oE '\.env(\.[A-Za-z0-9_-]+)*')

    git_pre='(^|[;&|(`[:space:]])git([[:space:]]+(-C|-c)[[:space:]]+[^[:space:]]+|[[:space:]]+--?[A-Za-z-]+)*[[:space:]]+'
    git_post='([[:space:];&|)`]|$)'
    zl_free='commit|push|worktree[[:space:]]+(add|remove|move|prune)'
    other_writes='am|apply|branch[[:space:]]+-[dDmMcCf]|checkout|cherry-pick|clean|merge|mv|pull|rebase|reset|restore|revert|rm|stash([[:space:]]+(push|pop|apply|drop|clear|save|store))?|switch|tag[[:space:]]+[^[:space:]-][^[:space:]]*|update-index|update-ref'
    # Trusted repos (DEVKIT_TRUSTED_REPOS): commit, push and worktree run without a prompt; force push still asks.
    repo_cwd=$(jq -r '.cwd // empty' <<<"$input")
    if trusted_repo; then
      git_write="${git_pre}(${other_writes})${git_post}"
      grep -qE "${git_pre}push[[:space:]].*(--force|[[:space:]]-f([[:space:]]|$)|[[:space:]]\+)" <<<"$cmd" && decide ask "Force push: needs explicit approval."
    else
      git_write="${git_pre}(${zl_free}|${other_writes})${git_post}"
    fi
    # A command that cds into the session scratchpad and names no other absolute path, no ~, $, backtick or .. only touches scratch files.
    scratch_only() {
      [[ $cmd =~ ^cd[[:space:]]+[\'\"]?$SCRATCH ]] || return 1
      [[ $cmd == *..* || $cmd == *'~'* || $cmd == *'$'* || $cmd == *'`'* ]] && return 1
      ! grep -oE "(^|[[:space:]'\"=])/[^/[:space:]'\"][^[:space:]'\"]*" <<<"$cmd" | sed -E "s/^[[:space:]'\"=]//" | grep -qvE "^$SCRATCH"
    }
    # Staging only: git apply --check reads only; git apply --cached only stages, like git add. --index also writes the work tree, so it still asks.
    index_only_apply_stripped() {
      local seg out=""
      while IFS= read -r seg; do
        if grep -qE "${git_pre}apply([[:space:]]|$)" <<<"$seg" && grep -qE '[[:space:]]--(cached|check|stat|numstat|summary)([[:space:]]|$)' <<<"$seg" && ! grep -qE '[[:space:]]--(index|apply)([[:space:]]|$)' <<<"$seg"; then
          continue
        fi
        # git update-index --add / --cacheinfo stages content, like git add; removals still ask.
        if grep -qE "${git_pre}update-index[[:space:]]" <<<"$seg" && grep -qE '[[:space:]]--(add|cacheinfo)([[:space:]]|=|$)' <<<"$seg" && ! grep -qE '[[:space:]]--(remove|force-remove|index-info)([[:space:]]|$)' <<<"$seg"; then
          continue
        fi
        # Merging the remote default branch into the current branch (ship runs keep PR branches current); flags limited, any other target still asks.
        mflags='([[:space:]]+(--no-edit|--no-ff|--ff-only|-q|--quiet))*'
        if trusted_repo && grep -qE "^[[:space:]]*git([[:space:]]+-C[[:space:]]+[^[:space:]]+)?[[:space:]]+merge${mflags}[[:space:]]+origin/(master|main)${mflags}[[:space:]]*$" <<<"$seg"; then
          continue
        fi
        # Renaming the current branch of a ship worktree (one name, plain -m; -M and two-name renames still ask).
        if [[ $repo_cwd == */.claude/worktrees/* ]] && grep -qE "^[[:space:]]*git[[:space:]]+branch[[:space:]]+-m[[:space:]]+[A-Za-z0-9._/-]+[[:space:]]*$" <<<"$seg"; then
          continue
        fi
        out+="$seg"$'\n'
      done < <(sed -E 's/(&&|\|\||;|\|)/\n/g' <<<"$cmd")
      printf '%s' "$out"
    }
    # Pushes from a ship worktree need a review receipt for the tree being pushed (receipt.sh).
    if grep -qE "${git_pre}push([[:space:]]|$)" <<<"$cmd"; then
      push_dir=$repo_cwd
      if [[ $cmd =~ ^cd[[:space:]]+[\'\"]?([^\'\"[:space:]\;\&]+) ]]; then push_dir=${BASH_REMATCH[1]}
      elif [[ $cmd =~ git[[:space:]]+-C[[:space:]]+[\'\"]?([^\'\"[:space:]]+)[^\;\&]*[[:space:]]push ]]; then push_dir=${BASH_REMATCH[1]}; fi
      push_dir=${push_dir/#\~/$HOME}
      [[ $push_dir == /* ]] || push_dir=$repo_cwd/$push_dir
      if [[ $push_dir == */.claude/worktrees/* && -f $RECEIPT ]]; then
        why=$(bash "$RECEIPT" check "$push_dir" 2>&1) || decide deny "$why"
      fi
    fi
    nb_core='git([[:space:]]+(-C|-c)[[:space:]]+[^[:space:]]+)*[[:space:]]+(checkout[[:space:]]+-b|switch[[:space:]]+-c)[[:space:]]+[^[:space:];&|]+'
    rest=$(sed -E "s/${nb_core}//g" <<<"$cmd")
    if trusted_repo && [[ $rest != "$cmd" ]] && ! grep -qE "$git_write" <<<"$rest"; then
      :
    elif ! scratch_only && grep -qE "$git_write" <<<"$(index_only_apply_stripped)" && ! grep -qE '(^|[[:space:]])git([[:space:]]+-[^[:space:]]+)*[[:space:]]+stash[[:space:]]+(list|show)' <<<"$cmd"; then
      decide ask "Git write: needs explicit approval every time."
    fi
    git_broad_add='(^|[;&|(`[:space:]])git([[:space:]]+(-C|-c)[[:space:]]+[^[:space:]]+|[[:space:]]+--?[A-Za-z-]+)*[[:space:]]+add([[:space:]]+-[^[:space:]]*)*[[:space:]]+(-A|--all|-u|--update|\.|[^[:space:]]*/)([[:space:]]|$)'
    if grep -qE "$git_broad_add" <<<"$cmd"; then
      decide ask "Broad git add: needs explicit approval."
    fi
    ;;
esac
exit 0
