# Section Guidance

Per-section: what to include, what to omit. Examples below illustrate density and style — treat them as a *style* reference, not a *shape* prescription. The shape of your doc should match the shape of *your* feature, not the examples'.

## Top of file (mandatory) — H1 + timestamp + summary

H1 first: a human-readable title (don't just retype the filename). Then the verification timestamp on its own line. Then the summary: **WHAT** the feature is/does + **WHY** it exists. The summary is the only place a reader learns the system's purpose, so don't skimp — describing mechanics without rationale is incomplete.

**One-sentence form** (when a delta verb combines both):
```markdown
# Status WebSocket Push

Last verified against code: 2026-01-15.

Replaces 30s/60s polling with server-pushed `status_changed` messages on every state change.
```
"Replaces" carries WHY (polling was wasteful); the rest is WHAT.

**Two-sentence form** (when the WHY isn't obvious from the WHAT):
```markdown
# Royalty Split Calculator

Last verified against code: 2026-01-15.

Computes per-track distributions across rights-holders for a given event window. Required for contract reporting; previously a manual spreadsheet process error-prone at scale.
```

Refresh the date whenever the verification step (workflow #3) runs clean — even if no content changed, the date proves the doc was re-walked against the code on that day.

## Config (`## Config`, `## Feature flag`) — optional

Skip if the feature has no toggle. When present, name the gate and give one bullet per call site of what off-state means. For env-backed knobs, name the variable, not the value.

```markdown
- `FEATURE_X_ENABLED` (`config/features.php`) — killswitch. Off:
  - `XController::handle` returns 200 no-op.
  - `XListener` early-returns before any side effect.
- `FEATURE_X_TIMEOUT_SECONDS` — seconds before the operation gives up. Defaults in `config/features.php` only apply when the env var is unset.
```

## Persistence (`## Storage`, `## State`, `## Schema`) — optional

Skip for stateless features. When present: name keys/tables, value shapes, what writes/invalidates them. The "what invalidates" line is the one most often missing and most often the source of bugs.

```markdown
- `users.feature_x_settings` (JSON column) — per-user settings, written by `UserSettingsController::update`, invalidated by `User::deleted` observer.
- Cache key `user:<id>:feature_x` (TTL 1h) — read-through cache; invalidated on settings save and on user role change.
```

For SQL-backed features, name the table, the columns the feature writes to, and the migration that introduced them. For object storage, name the bucket and key prefix.

## What runs when (`## Lifecycle`, `## Flow`, `## API`, `## Algorithm`, `## Rules`, `## Schedule`) — usually the meatiest section

Pick the section name that fits the feature shape:
- **`Lifecycle`** when the feature has clear stages over time (validate → reserve → confirm → settle).
- **`API`** when it's a set of endpoints or methods with no inherent ordering.
- **`Algorithm`** when it's a single computation/decision (a ranker, a scheduler, a fee calculator).
- **`Schedule`** for cron / queued workers — name the cadence and the trigger.
- **`Rules`** for validation/auth logic — bullet the conditions.
- **`Flow`** when it's a request/response sequence that doesn't map cleanly to a lifecycle.

Use numbered subsections (`### 1. ...`) only when order matters. For unordered APIs/rules, plain bullets are clearer.

**WHY-first rationale.** State the mechanic, then an em-dash clause for what it defends against or the failure mode it prevents. This is where institutional knowledge belongs:

```markdown
- `Job::dispatch($event)->afterCommit()` — `afterCommit` defends against future callers wrapping the save in a transaction; the worker would otherwise rehydrate by primary key and read pre-commit state.
- Send via `app()->terminating()` — sending inline races the upstream provider flipping the connection state.
- Return early when feature-flag is off — does NOT register in the pool because the kicked client closes this side (registration would leak a stale subscriber).
```

Cite the controller/method header in section titles: `### 2. Connect → WsLifecycleController::connect → StatusController::connect`.

## UI (`## Frontend (<Component>)`) — optional

Skip for backend-only features. When present: name the gates that decide whether the UI runs, what each backend message does, when timers are gated, exponential backoff. Cite line numbers for non-obvious gates.

```markdown
- Mount: opens **status WS** only when `MIX_WS_URL && config.status_ws_enabled && !will_open_session_ws`.
- On session WS `onopen` (when `status_ws_enabled`): closes status WS + clears polling.
```

## External resources (`## Infra`, `## Third-party`) — optional

Skip if the feature is repo-internal. When present: reference the infra path, then list resources/configs the feature depends on. **Always capture defaults-that-bite** — settings that providers default to a footgun value, and the explicit override that fixes it. This kind of institutional knowledge saves debug hours.

```markdown
Shared API Gateway — see `../infra/terraform/staging/api_gateway.tf`.

- **Stage `default_route_settings`**: `throttling_burst_limit = 5000`, `throttling_rate_limit = 10000`. Provider defaults to **0/0** when unset, which silently rejects every `$connect` with 429 — these limits are mandatory.
```

## Files (mandatory, last) — flat list of every file that participates

`path/to/File.ext` — one-line annotation. No nested bullets, no headings within. Group order suggestion: domain helpers → controllers → jobs/observers → frontend → tests if relevant.

```markdown
- `app/Library/Feature/HelperA.php` — primary entry
- `app/Library/Feature/HelperB.php` — shared dependency (used by HelperA and the controller)
- `app/Http/Controllers/FeatureController.php`
- `app/Jobs/FeatureBroadcastJob.php`
- `resources/js/feature/View.vue` — UI gate, message handler
```

## Cross-references

When a section is shared between two features (shared controller, shared infra), the canonical description lives in one doc; the other links to it with a single line:

> Shared with the status flow; mechanics in `status-websocket-push.md`.

Don't re-describe the mechanic on both sides — it'll drift.

## What NOT to include

- **Open issues / TODOs / followups** — issue tracker, not the doc. Stale fast.
- **Recent change history** — `git log` is the log. Don't maintain a parallel one.
- **Praise, motivation, "why this matters at the company level"** — not actionable for an agent.
- **Multi-paragraph background prose** — if the WHY needs more than an em-dash clause, link to the PR or design doc instead.
