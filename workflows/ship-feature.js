export const meta = {
  name: 'ship-feature',
  description: 'Write failing tests, implement an approved plan, review it for security, cost, speed, lifecycle and sequences, gate it with cross-checked reviewers, and write the PR text',
  whenToUse: 'Started by the /ship skill once its plan is approved',
  phases: [
    { title: 'Setup', detail: 'repo checks and test commands' },
    { title: 'Tests first', detail: 'failing tests from the plan requirements' },
    { title: 'Implement', detail: 'make those tests pass' },
    { title: 'Value review', detail: 'Opus, one pass each: security, cost, speed, lifecycle, sequences', model: 'opus' },
    { title: 'Final gate', detail: 'Opus and two Sonnet reviewers, then an Opus cross-check', model: 'opus' },
    { title: 'Verify', detail: 'pre-PR checks on the final tree' },
    { title: 'PR text', detail: 'title, description, test plan, ticket link' },
  ],
}

const PLAN = args.plan_path
const DECISIONS = args.decisions || []
const AGENT = 'general-purpose'
const skippedChecks = []
const EXTRA_PASSES = args.extra_passes || 0
const rejected = []
const cuts = []
const skipText = () => {
  const named = skippedChecks.map(c => c.command)
  return named.length ? ` Do not run these, they cannot run in this environment: ${named.join('; ')}. Still write and update their tests, and run every other check as evidence.` : ''
}

const TESTS_BASE = 'Give each static analyser a 300-second timeout; if one times out, list it in skipped_checks and never retry it. Run targeted tests only, never the whole suite, using the exact test and lint commands the project documents in CLAUDE.md or memory, each with a timeout. Return every test and lint command you ran as evidence: the command, its exit code and the last lines of its output. A check without evidence counts as not run. Environment failures do not stop the work: if a command fails before any test or lint rule executes, for a reason outside the code (a missing or wrong-platform dependency, a runtime version, a service refusing connections, a denied permission), leave it out of evidence and list it in skipped_checks with the reason and the exact thing the user must do, then carry on with every other check. A failing assertion, or a compile, import or type error in project code, is never an environment failure: fix it.'
const tests = () => TESTS_BASE + skipText()
const LINT = 'Do not run any test suite here: tests run once, in the Verify phase. Run only the syntax check and the linters for every changed file, each with a timeout, and return each command as evidence: the command, its exit code and the last lines of its output. A check without evidence counts as not run. Linter warnings in a file this change adds count as failures, because CI fails them.'
const STYLE = 'Style: follow the code style in the project CLAUDE.md and .claude/rules.'
const CONTRACTS = 'When the change touches anything another service reads or writes (config sent to clients, API or queue payloads, webhooks, env vars, shared tables), find every consumer in the sibling repos the project CLAUDE.md lists (skip this when it lists none) with `git -C ../<repo> grep <key>` and read it at its default branch: check that each new value, including 0, empty and null, works on both sides.'
let HARD = 'Hard rules: obey every hard rule in the project CLAUDE.md, never read .env, read-only git commands only, follow the simplest-design rules: build only what a requirement needs, no speculative options or fallbacks, prefer an existing library or platform feature over custom code, fewest moving parts. Infrastructure-as-code changes get the same edit for every environment (for example dev, staging, production).'
const USER_DECISIONS = `The plan's "## User decisions" section is binding: never report a finding that contradicts or re-raises one of them. Its "## Outside components" section holds what the user confirmed about components deployed outside the repo: trust it over infrastructure code in the repos, which can be stale.`
const LOG = `Append to the "## Decisions log" section at the end of ${PLAN} (create it if missing), one line each: every fix applied, every finding rejected with its reason, every decision applied. Never rewrite earlier lines.`

const SKIPPED = {
  type: 'array',
  items: {
    type: 'object',
    properties: { command: { type: 'string' }, reason: { type: 'string' }, user_action: { type: 'string' } },
    required: ['command', 'reason', 'user_action'],
  },
}
const EVIDENCE = {
  type: 'array',
  items: {
    type: 'object',
    properties: { command: { type: 'string' }, exit_code: { type: 'number' }, output_tail: { type: 'string' } },
    required: ['command', 'exit_code', 'output_tail'],
  },
}
const REVIEW = {
  type: 'object',
  properties: {
    commands_run: { type: 'array', items: { type: 'string' } },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'number' },
          where: { type: 'string' },
          problem: { type: 'string' },
          fix: { type: 'string' },
          needs_decision: { type: 'boolean' },
          options: { type: 'array', items: { type: 'string' } },
        },
        required: ['severity', 'where', 'problem', 'fix', 'needs_decision', 'options'],
      },
    },
    human_checks: { type: 'array', items: { type: 'string' } },
  },
  required: ['commands_run', 'findings', 'human_checks'],
}
const GAP = {
  type: 'array',
  items: {
    type: 'object',
    properties: { where: { type: 'string' }, problem: { type: 'string' }, reason: { type: 'string' } },
    required: ['where', 'problem', 'reason'],
  },
}
const FIX = {
  type: 'object',
  properties: {
    applied: { type: 'array', items: { type: 'string' } },
    rejected: GAP,
    out_of_scope: GAP,
    decision: {
      type: 'object',
      properties: {
        question: { type: 'string' },
        options: { type: 'array', items: { type: 'string' } },
        recommendation: { type: 'string' },
      },
      required: ['question', 'options', 'recommendation'],
    },
    evidence: EVIDENCE,
    skipped_checks: SKIPPED,
  },
  required: ['applied', 'rejected', 'evidence'],
}
const SETUP = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    details: { type: 'string' },
    base: { type: 'string' },
    preexisting_files: { type: 'array', items: { type: 'string' } },
    user_action: { type: 'string' },
    evidence: EVIDENCE,
    skipped_checks: SKIPPED,
  },
  required: ['ok', 'details', 'base', 'preexisting_files', 'user_action', 'evidence'],
}
const RED = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    details: { type: 'string' },
    tests: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, file: { type: 'string' }, requirement: { type: 'string' }, failure: { type: 'string' } },
        required: ['name', 'file', 'requirement', 'failure'],
      },
    },
    user_action: { type: 'string' },
    evidence: EVIDENCE,
    skipped_checks: SKIPPED,
  },
  required: ['ok', 'details', 'tests', 'user_action', 'evidence'],
}
const STATUS = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    details: { type: 'string' },
    user_action: { type: 'string' },
    evidence: EVIDENCE,
    skipped_checks: SKIPPED,
  },
  required: ['ok', 'details', 'user_action', 'evidence'],
}
const PR = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    description: { type: 'array', items: { type: 'string' } },
    test_plan: { type: 'array', items: { type: 'string' } },
    ticket_url: { type: 'string' },
    unverified: { type: 'array', items: { type: 'string' } },
  },
  required: ['title', 'description', 'test_plan', 'ticket_url', 'unverified'],
}

const proven = r => !!r && Array.isArray(r.evidence) && r.evidence.every(e => e.exit_code === 0)
  && (r.evidence.length > 0 || (r.skipped_checks || []).length > 0)
async function run(prompt, opts) {
  const r = await agent(prompt, opts)
  if (r && Array.isArray(r.applied)) fixLog.push(...r.applied)
  for (const c of (r && r.skipped_checks) || []) {
    if (skippedChecks.some(k => k.command === c.command)) continue
    skippedChecks.push(c)
    log(`Not run (environment): ${c.command}. ${c.reason}. To fix: ${c.user_action}`)
  }
  return r
}
const ACTION = 'Put in user_action the exact thing the user must do to unblock you (a command to run, a service to start), or an empty string if nothing.'

function blocked(phaseName, step, r, why) {
  const evidence = r && Array.isArray(r.evidence) ? r.evidence : []
  const failed = evidence.filter(e => e.exit_code !== 0)
  const reason = why
    || (!r ? `The ${step} agent returned no result`
      : r.ok === false ? r.details
        : !evidence.length ? `The ${step} agent said it passed but returned no command evidence, so nothing proves it`
          : `The ${step} agent said it passed but ${failed.length} command(s) exited non-zero`)
  return {
    status: 'blocked',
    phase: phaseName,
    step,
    reason,
    details: r && r.details && r.details !== reason ? r.details : '',
    failed_checks: failed,
    user_action: (r && r.user_action) || '',
    skipped_checks: skippedChecks,
  }
}
const humanChecks = []
const fixLog = []
const issues = []
const provisional = []
function note(b) {
  issues.push(b)
  log(`Issue (continuing): ${b.phase} / ${b.step}: ${b.reason}`)
  return null
}

phase('Setup')
const setup = await run(
  `Check this repo before any work. Do not install anything into the project and do not change any setting.
1. Base branch: \`git symbolic-ref --short refs/remotes/origin/HEAD\` without the "origin/" prefix; if that fails, \`git branch --show-current\`. Return it as base.
2. \`echo "$CLAUDE_CODE_SUBAGENT_MODEL"\` must print nothing: when set it overrides every per-agent model. If set, ok false and tell the user to unset it.
3. Test commands: if the project CLAUDE.md and memory document no test command, set ok false with user_action "Add your test and lint commands to CLAUDE.md".
4. Find the project's test commands in CLAUDE.md and memory. For each test runner the plan at ${PLAN} will need, run one small existing test with its documented command. Setup only proves each runner starts: a failure that already exists on the base branch in a file the plan has not touched yet (for example a file Prettier would reformat) is not a setup failure; mention it in details and leave it out of evidence. If that test cannot finish within its timeout for an environment reason (a slow database, for example), set ok false, put the measured time in details and in user_action what the user must fix: later steps could not verify any fix.
5. The user's in-flight work: list every path in \`git status --porcelain\` as preexisting_files, and save \`git diff HEAD\` to ${PLAN}.preexisting.diff. This is the only file you may write.
A test runner that cannot run for an environment reason goes in skipped_checks, not ok false: the workflow continues without it. Set ok false only for a problem that makes the whole run unsafe or unverifiable (steps 2, 3 and 4), and say in details which check failed and why. ${ACTION} ${tests()} ${HARD}`,
  { label: 'setup', phase: 'Setup', schema: SETUP, agentType: AGENT, effort: 'low' },
)
if (!setup || !setup.ok) return blocked('Setup', 'setup', setup)
const BASE = setup.base
const MAX_GATE = 2 + EXTRA_PASSES
const PREEXISTING = setup.preexisting_files || []
if (PREEXISTING.length) HARD += ` Before this run, these paths already held the user's own uncommitted work, saved in ${PLAN}.preexisting.diff: ${PREEXISTING.join(', ')}. Never edit, revert, review or report those hunks; they ship in another PR.`
let lastFixes = []

const known = []
const decisionsText = () => known.length
  ? `Product owner decisions already made (binding):\n${known.map(d => `- ${d.question} -> ${d.answer}`).join('\n')}\n`
  : ''

const rejectedText = () => rejected.length
  ? `Already rejected or out of scope, never report these or a rewording of them: ${JSON.stringify(rejected)}\n`
  : ''

async function review(lens, label, phaseName, model, later = false) {
  const bar = later ? 7 : 5
  const focus = later && lastFixes.length
    ? `Earlier rounds already reviewed the whole change. Review only the code touched by these fixes, reading surrounding code as needed: ${lastFixes.join('; ')}.\n`
    : ''
  const r = await run(
    `Invoke the \`change-review\` skill with the Skill tool first, then follow it exactly.
Base: ${BASE}. Plan with binding requirements: ${PLAN}. ${USER_DECISIONS} Its "Tests first" section lists the tests written before the code; its "Decisions log" lists fixes already applied and findings already rejected with reasons: do not report a rejected finding again without new evidence.
${decisionsText()}${rejectedText()}${focus}Lens: ${lens}.
A finding that rests on a third-party recommendation (a cloud provider, a framework, a library) must link the provider's official doc page, opened in this review; an unsourced best-practice claim is not a finding.
${CONTRACTS} ${STYLE}
Return \`commands_run\` (every command you ran, including the git diff commands), every finding at severity ${bar} or higher plus any finding that contradicts a plan requirement (empty list if none), and \`human_checks\`: things only a person can verify on staging. ${HARD}`,
    { label, phase: phaseName, schema: REVIEW, agentType: AGENT, model },
  )
  if (r && !r.commands_run.length) log(`${label}: rejected, no commands run`)
  return r && r.commands_run.length ? r : null
}

function fix(findings, label, phaseName, withTests = false) {
  return run(
    `Fix review findings on the uncommitted working tree (base ${BASE}). Plan with binding requirements: ${PLAN}. ${USER_DECISIONS}
${decisionsText()}Findings (JSON; several reviewers may overlap):
${JSON.stringify(findings, null, 2)}

For each finding, verify it against the code first, and any library claim against the pinned version's source.
Reject it with a one-line reason if it is wrong, pre-existing on ${BASE}, already rejected below, or would add code the requirements do not need.
If it can only be fixed by adding behaviour the plan's Requirements do not cover, do not fix it and do not return a decision: list it in out_of_scope with its consequence as the reason.
${rejectedText()}Otherwise apply the minimal fix. Invoke any skill the project CLAUDE.md requires before changing tests. Never weaken a test listed under "Tests first" to make it pass.
Before a fix that changes a default, a fallback or a guard, trace each wrong answer to its end state in the code (stuck, archived, recovers on the next signal) and log both in the Decisions log; apply it only if it picks the less harmful one, otherwise return a decision. ${STYLE}
If findings inside the plan's scope contradict each other, or contradict the plan or a decision above, or two behaviours are equally valid, do not choose:
return one \`decision\` (question, options each with its consequence, recommendation) and still apply the unrelated fixes.
After editing, run ${withTests ? 'targeted tests and ' : ''}the linters for every changed file until green. ${withTests ? tests() : LINT}
${LOG} ${HARD}`,
    { label, phase: phaseName, schema: FIX, agentType: AGENT, model: 'sonnet' },
  )
}

async function ensureGreen(result, label, phaseName, withTests = false) {
  if (proven(result)) return null
  const check = await run(
    `Do not edit anything. Run ${withTests ? 'the targeted tests and ' : ''}the linters for every file changed against ${BASE} (\`git diff ${BASE} --name-only\` plus untracked files from \`git status --porcelain\`). ok true only if every check passed. ${ACTION} ${withTests ? tests() : LINT} ${HARD}`,
    { label: `prove ${label}`, phase: phaseName, schema: STATUS, agentType: AGENT },
  )
  if (check && check.ok && proven(check)) return null
  const repaired = await fix(
    [{ severity: 9, where: 'tests and linters', problem: check ? `${check.details} ${JSON.stringify(check.evidence)}` : 'no evidence returned', fix: 'Make the failing checks pass without weakening tests', needs_decision: false, options: [] }],
    `fix red ${label}`, phaseName, withTests,
  )
  if (proven(repaired)) return null
  note(blocked(phaseName, `prove ${label}`, repaired || check, `Tests or linters still fail after ${label}, and one repair attempt did not fix them`))
}

async function settle(id, result, phaseName) {
  if (!result || !result.decision) return null
  let answered = DECISIONS.find(d => d.id === id)
  if (!answered) {
    answered = { id, question: result.decision.question, answer: result.decision.recommendation }
    provisional.push({ ...answered, options: result.decision.options })
    log(`Provisional decision ${id}: ${answered.answer}`)
  }
  known.push(answered)
  const applied = await run(
    `Apply this product owner decision to the uncommitted working tree (base ${BASE}). Plan: ${PLAN}.
Question: ${answered.question}
Answer: ${answered.answer}
Make the smallest change that implements the answer, update the tests and docs it affects, then run the linters. ${LINT}
${LOG} ${HARD}`,
    { label: `decision ${id}`, phase: phaseName, schema: FIX, agentType: AGENT },
  )
  await ensureGreen(applied, `decision ${id}`, phaseName)
}

async function fixRound(findings, label, id, phaseName) {
  const start = fixLog.length
  const f = await fix(findings, label, phaseName)
  if (f) {
    rejected.push(...(f.rejected || []), ...(f.out_of_scope || []))
    cuts.push(...(f.out_of_scope || []))
  }
  if (!f) note(blocked(phaseName, label, f))
  const clean = !!f && !f.applied.length && !f.decision
  if (f && f.applied.length) await ensureGreen(f, label, phaseName)
  await settle(id, f, phaseName)
  lastFixes = fixLog.slice(start)
  return clean
}

const VERIFIED = {
  type: 'object',
  properties: { confirmed: REVIEW.properties.findings, rejected: GAP },
  required: ['confirmed', 'rejected'],
}
// Cross-check like deep-pr-review: only findings proven in code reach the fixer
async function verifyFindings(findings, label) {
  const v = await run(
    `Read-only: never edit files. Several reviewers raised these findings on the uncommitted working tree (base ${BASE}). Plan with binding requirements: ${PLAN}. ${USER_DECISIONS}
${decisionsText()}${rejectedText()}Findings (JSON, may overlap):
${JSON.stringify(findings, null, 2)}

Merge duplicates. For each finding, open the code path it cites (and the sibling repo or official doc when it depends on one) and prove or disprove it. Reject it with a one-line reason if it is wrong, unreachable through any code path or deployed value, pre-existing on ${BASE}, contradicts the plan or a decision, or adds code the requirements do not need. For a finding that changes a default, a fallback or a guard, trace both wrong answers to their end state first. Return the confirmed findings unchanged except for merging, and the rejected ones. ${CONTRACTS} ${HARD}`,
    { label, phase: 'Final gate', schema: VERIFIED, agentType: AGENT, model: 'opus' },
  )
  if (!v) return findings
  rejected.push(...v.rejected)
  return v.confirmed
}

async function inBatches(calls) {
  const out = []
  const size = 2
  for (let i = 0; i < calls.length; i += size) out.push(...await parallel(calls.slice(i, i + size)))
  return out
}

phase('Tests first')
const red = await run(
  `Write the automated tests for the approved plan at ${PLAN} BEFORE any implementation. Do not change production code.
For every requirement in the plan that changes behaviour, write a test that fails on the current code because the behaviour is missing, not because of a syntax, import or setup error. Run them.
Invoke any skill the project CLAUDE.md requires before writing tests. Follow the project's test conventions.
List each test with its file, the requirement it covers and its actual failure message, and append the same list under a "## Tests first" section in ${PLAN}.
ok false only if the plan cannot be tested as written, and say why. ${ACTION} An empty list is allowed only if the plan changes no behaviour. ${tests()} ${HARD}`,
  { label: 'tests first', phase: 'Tests first', schema: RED, agentType: AGENT },
)
if (!red || !red.ok) note(blocked('Tests first', 'tests first', red))
else if (red.tests.length && !skippedChecks.length && (!red.evidence.length || red.evidence.every(e => e.exit_code === 0))) {
  note(blocked('Tests first', 'tests first', red, 'The tests written first did not fail on the current code, so they do not prove the change'))
}

phase('Implement')
const impl = await run(
  `Implement the approved plan at ${PLAN} on the working tree (base ${BASE}). Read the whole plan first.
Its requirements are binding; build nothing they do not need.
Make every test under "## Tests first" in the plan pass without weakening it. Change one of them only if its assertion contradicts the plan, and log why in the Decisions log.
${USER_DECISIONS} ${CONTRACTS} ${STYLE} Code for a component the user deploys by hand goes, complete, under "## Outside changes" in the plan. Invoke every skill the project CLAUDE.md requires before the matching work. Update the project docs when the plan touches a documented system, following its doc rules.
Run the linters for every changed file until green. ${LINT}
${LOG} ${HARD}
Set ok false only if you cannot proceed without the user, and say why in details. ${ACTION}`,
  { label: 'implement', phase: 'Implement', schema: STATUS, agentType: AGENT },
)
if (!impl || !impl.ok) note(blocked('Implement', 'implement', impl))
else await ensureGreen(impl, 'implement', 'Implement')


phase('Value review')
const VALUES = [
  { name: 'security', lens: 'Security: every object, URL, route (middleware, auth, rate limit, method), IAM grant or log line the change makes reachable, who can reach it and whether they should; secrets; input that widens a write or delete' },
  { name: 'cost', lens: 'Cost: infrastructure added per event or per request (outputs, storage, requests, jobs, duplicated or retained data), and anything that runs or stores more than the requirements need; over-engineering against simplest-design; whether a cheaper design using a built-in feature of the provider meets the same requirements, cited from its docs' },
  { name: 'speed', lens: 'Speed: every new or changed query and whether an existing index covers its WHERE, JOIN and ORDER BY, repeated queries in loops, unbounded result sets, worker peak memory and run time, work added to the request path' },
  { name: 'lifecycle', lens: 'State and lifecycle: every state the change lets an entity reach, against every existing consumer that reads it (scheduled jobs, deletion, restart, admin tools, clients in sibling repos); each test asserts what its name claims' },
  { name: 'sequences', lens: 'Ordering and timing: for every delayed, queued or async decision the change adds, walk these sequences and name the end state of each: A then B then A, out-of-order and duplicate delivery, a config or feature flag changing during the delay, a write swallowed by a try/catch, a retry, mixed timestamp formats compared as strings' },
]
const valueResults = await inBatches(VALUES.map(v => () => review(v.lens, `${v.name} review`, 'Value review', 'opus')))
for (const r of valueResults) if (r) humanChecks.push(...r.human_checks)
const valueFindings = valueResults.filter(Boolean).flatMap(r => r.findings)
log(`Value review: ${valueFindings.length} finding(s)`)
if (valueFindings.length) {
  await fixRound(valueFindings, 'fix value review', 'value', 'Value review')
}

phase('Final gate')
let gateClean = false
let unreviewed = []
for (let g = 1; g <= MAX_GATE; g++) {
  const GATE_LENS = `All lenses, at depth: design flaws, interactions between fixes, timing and state across events, existing admin actions and cron jobs meeting the new states, caches (CDN, model cache) holding stale values, claims about libraries checked against their source. The security, cost, speed, lifecycle and sequences reviewers already passed this tree; look for what they would miss`
  const later = g > 1
  const GATE_MODELS = ['opus', 'sonnet', 'sonnet']
  const gateResults = await inBatches(GATE_MODELS.map((model, i) => () => review(GATE_LENS, `gate #${g} ${model} ${i + 1}`, 'Final gate', model, later)))
  const ran = gateResults.filter(Boolean)
  for (const r of ran) humanChecks.push(...r.human_checks)
  if (ran.length < GATE_MODELS.length) log(`Final gate #${g}: only ${ran.length} of ${GATE_MODELS.length} reviewers returned a result`)
  if (!ran.length) {
    note({ status: 'unresolved', phase: 'Final gate', step: `gate-${g}`, reason: 'No final gate reviewer returned a result', details: '', failed_checks: [], user_action: 'Run another pass' })
    continue
  }
  const raw = ran.flatMap(r => r.findings)
  const confirmed = raw.length ? await verifyFindings(raw, `verify gate #${g}`) : []
  log(`Final gate #${g}: ${raw.length} raised, ${confirmed.length} confirmed`)
  if (!confirmed.length) { gateClean = true; unreviewed = []; break }
  const clean = await fixRound(confirmed, `fix gate #${g}`, `gate-${g}`, 'Final gate')
  unreviewed = lastFixes
  if (clean) { gateClean = true; break }
}
if (!gateClean) log(`Final gate: ${unreviewed.length} fix(es) not re-reviewed after ${MAX_GATE} passes`)

phase('Verify')
let verify = await run(
  `Run the project's pre-PR checks on the uncommitted working tree (base ${BASE}): invoke the pre-PR skill the project CLAUDE.md names, if any; otherwise run the linters and targeted tests for every changed file. Do not open a pull request and do not run git write commands.
${tests()} ok true only if every check passed. ${ACTION} ${HARD}`,
  { label: 'preflight', phase: 'Verify', schema: STATUS, agentType: AGENT },
)
if (!verify || !verify.ok || !proven(verify)) {
  await ensureGreen(null, 'preflight', 'Verify', true)
  verify = await run(
    `Run the project's pre-PR checks again on the uncommitted working tree (base ${BASE}), the same way as before; no PR, no git writes. ${tests()} ok true only if every check passed. ${ACTION} ${HARD}`,
    { label: 'preflight again', phase: 'Verify', schema: STATUS, agentType: AGENT },
  )
}
if (!verify || !verify.ok || !proven(verify)) note(blocked('Verify', 'preflight', verify))
const issueText = () => issues.length
  ? ` Also list each unresolved issue from this run: ${issues.map(i => `${i.phase} / ${i.step}: ${i.reason}`).join('; ')}.`
  : ''

phase('PR text')
const pr = await run(
  `Write the pull request text for the uncommitted change (base ${BASE}). Plan: ${PLAN}, including its Decisions log.
${decisionsText()}- Title: short, same prefix style as \`git log --oneline -15\`.
- Description: bullet points, 40 words max in total, very easy words a non-developer understands, no metaphors, no em dash.
- Test plan: bullet points, 40 words max in total, very easy words, no metaphors, no em dash. Manual or staging checks only (CI runs the automated tests). Include these checks the reviewers said need a person: ${humanChecks.join('; ') || 'none'}.
- ticket_url: the full https link to the ticket or issue from the plan (any tracker); otherwise, if the tracker's MCP tools are available, search it with the plan's keywords and use a link only if it clearly matches; otherwise an empty string.
- unverified: anything the reviews or checks could not verify, and each scope cut: ${cuts.map(c => `${c.where}: ${c.problem} (${c.reason})`).join('; ') || 'none'}.${skipText() ? ` Include every check that was not run locally, and that CI must run it: ${skippedChecks.map(c => c.command).join('; ')}.` : ''}${issueText()}`,
  { label: 'pr text', phase: 'PR text', schema: PR, agentType: AGENT },
)

return {
  status: 'ready',
  pr,
  preexisting_files: PREEXISTING,
  skipped_checks: skippedChecks,
  issues,
  provisional_decisions: provisional,
  cuts,
  unreviewed_fixes: unreviewed,
  gate_passes: MAX_GATE,
}
