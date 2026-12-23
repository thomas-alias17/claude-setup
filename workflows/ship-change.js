export const meta = {
  name: 'ship-change',
  description: 'Write failing tests, implement an approved plan, review it for security, cost, speed, lifecycle and sequences, then review-until-clean rounds',
  whenToUse: 'Started by the ship skill once the interview-planner plan is approved',
  phases: [
    { title: 'Setup', detail: 'repo checks and test commands' },
    { title: 'Tests first', detail: 'failing tests from the plan requirements' },
    { title: 'Implement', detail: 'make those tests pass' },
    { title: 'Value review', detail: 'Opus, one pass each: security, cost, speed, lifecycle, sequences', model: 'opus' },
    { title: 'Review until clean', detail: 'sequential rounds, one lens each, at least 12, until a round finds nothing', model: 'opus' },
    { title: 'Verify', detail: 'pre-PR checks on the final tree' },
  ],
}

const PLAN = args.plan_path
const DECISIONS = args.decisions || []
const AGENT = 'general-purpose'
const skippedChecks = args.run_tests === false ? [
  { command: 'every test runner the project documents (backend and frontend tests)', reason: 'The user chose not to run tests this run', user_action: 'Let CI run the tests this change touches' },
  { command: 'static analysis (the type checker or analyser the project documents, if any)', reason: 'The user chose not to run tests this run', user_action: "Let CI's static analysis job run" },
] : []
const EXTRA_PASSES = args.extra_passes || 0
const RERUN = args.rerun ? ` (review run ${args.rerun})` : ''
const QA_FIXES = args.qa_fixes || []
const LIGHT = args.light === true
const rejected = []
const cuts = []
const skipText = () => {
  const named = skippedChecks.map(c => c.command)
  return named.length ? ` Do not run these, they cannot run in this environment: ${named.join('; ')}. Still write and update their tests, and run every other check as evidence.` : ''
}

const TESTS_BASE = 'Give static analysis (a type checker or analyser) a 300-second timeout; if it times out, list it in skipped_checks and never retry it. Run targeted tests only, never the whole suite, using the exact test and lint commands the project documents in CLAUDE.md or memory, each with a timeout. Return every test and lint command you ran as evidence: the command, its exit code and the last lines of its output. A check without evidence counts as not run. Environment failures do not stop the work: if a command fails before any test or lint rule executes, for a reason outside the code (a missing or wrong-platform dependency, a runtime version, a service refusing connections, a denied permission), leave it out of evidence and list it in skipped_checks with the reason and the exact thing the user must do, then carry on with every other check. A failing assertion, or a compile, import or type error in project code, is never an environment failure: fix it.'
const tests = () => TESTS_BASE + skipText()
const LINT = 'Do not run any test suite here: tests run once, in the Verify phase. Run only the syntax check and the linters for every changed file, each with a timeout (no PHPStan or other static analysis here: it belongs to the Verify phase, and only when tests run), and return each command as evidence: the command, its exit code and the last lines of its output. A check without evidence counts as not run. Linter warnings in a file this change adds count as failures, because CI fails them. When a .vue or .ts file changed and package.json has a type-check script (`type-check:ci`, else `type-check`), also run it (timeout 600 s) and treat an error in a changed file as a failure.'
const STYLE = 'Style: follow the code style in the project CLAUDE.md and .claude/rules; new test helpers go where the project keeps shared test helpers, never as top-level functions in a test file.'
const CONTRACTS = 'When the change touches anything another service reads or writes (config sent to clients, API or queue payloads, webhooks, env vars, shared tables), find every consumer with `git -C ../<repo> grep <key>` across the sibling repos under ../ and read it at its default branch: check that each new value, including 0, empty and null, works on both sides.'
let HARD = 'Hard rules: obey every hard rule in the project CLAUDE.md, never read .env, read-only git commands only, follow the simplest-design rules: build only what a requirement needs, no speculative options or fallbacks, prefer an existing library or platform feature over custom code, fewest moving parts. Await every long command with a timeout on the command itself; never sleep in a loop or poll an output file. Infrastructure-as-code changes get the same edit for every environment (for example dev, staging, production).'
const USER_DECISIONS = `The plan's "## User decisions" section is binding for the code: never report one as a defect. But do not assume the user's idea is the best one: when you have evidence (provider docs, an existing pattern in this repo, a measured cost) that a simpler, cheaper, safer or more standard option meets the same goal, report it once as a finding titled "Challenge to user decision: <decision>", naming the better option and its evidence. It is never applied; it reaches the user as a cut. Its "## Outside components" section holds what the user confirmed about components deployed outside the repo: trust it over infrastructure-as-code repos, which can be stale. Its "## Lessons" section holds lessons from past tasks: apply them.`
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
  description: 'Only checks that must pass: every listed command must exit 0 on success. Write an absence check as `! grep ...` (or `! git grep ...`) so finding nothing exits 0; leave searches and lookups out.',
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
    max_parallel: { type: 'number' },
    preexisting_files: { type: 'array', items: { type: 'string' } },
    user_action: { type: 'string' },
    evidence: EVIDENCE,
    skipped_checks: SKIPPED,
  },
  required: ['ok', 'details', 'base', 'max_parallel', 'preexisting_files', 'user_action', 'evidence'],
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
1. Base branch: \`git symbolic-ref --short refs/remotes/origin/HEAD\` without the "origin/" prefix; if that fails, \`git branch --show-current\`. Run \`git fetch -q origin <base>\` so origin/<base> is current. Return the name without "origin/" as base.
2. \`echo "$CLAUDE_CODE_SUBAGENT_MODEL"\` must print nothing: when set it overrides every per-agent model. If set, ok false and tell the user to unset it.
3. max_parallel: the concurrent subagent cap stated in the project CLAUDE.md or .claude/rules, else 5.
4. Test commands: if the project CLAUDE.md and memory document no test command, set ok false with user_action "Add your test and lint commands to CLAUDE.md".
5. Find the project's test commands in CLAUDE.md and memory. For each test runner the plan at ${PLAN} will need, run one small existing test with its documented command. Setup only proves each runner starts: a failure that already exists on the base branch in a file the plan has not touched yet (for example a file Prettier would reformat) is not a setup failure; mention it in details and leave it out of evidence. If that test cannot finish within its timeout for an environment reason (a slow database, for example), set ok false, put the measured time in details and in user_action what the user must fix: later steps could not verify any fix.
6. The user's in-flight work: list every path in \`git status --porcelain\` as preexisting_files, and save \`git diff HEAD\` to ${PLAN}.preexisting.diff. This is the only file you may write.
A test runner that cannot run for an environment reason goes in skipped_checks, not ok false: the workflow continues without it. Set ok false only for a problem that makes the whole run unsafe or unverifiable (steps 2, 4 and 5), and say in details which check failed and why. ${ACTION} ${tests()} ${HARD}`,
  { label: 'setup', phase: 'Setup', schema: SETUP, agentType: AGENT, effort: 'low' },
)
if (!setup || !setup.ok) return blocked('Setup', 'setup', setup)
const BASE = setup.base
const MAX_GATE = EXTRA_PASSES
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
Before reviewing, read every file in .claude/rules/ whose topic the diff touches (timezones, privacy, logging, migrations, translations, and so on) and list each in commands_run; a broken rule is a finding at severity 7.
Return \`commands_run\` (every command you ran, including the git diff commands), every finding at severity ${bar} or higher plus any finding that contradicts a plan requirement (empty list if none), and \`human_checks\`: things only a person can verify on a deployed environment. ${HARD}`,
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
    `Do not edit anything. Run ${withTests ? 'the targeted tests and ' : ''}the linters for every file changed against ${BASE} (\`git diff --merge-base origin/${BASE} --name-only\` plus \`git ls-files --others --exclude-standard\`). ok true only if every check passed. ${ACTION} ${withTests ? tests() : LINT} ${HARD}`,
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
// Cross-check like deep-pull-request-review: only findings proven in code reach the fixer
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
  const size = Math.max(1, setup.max_parallel)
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

if (QA_FIXES.length) {
  const qa = await run(
    `Dev QA of this change found these bugs. Fix each on the uncommitted working tree (base ${BASE}) with the smallest change, add or update a test that fails without the fix, and run the linters. Plan: ${PLAN}.
${QA_FIXES.map((b, i) => `${i + 1}. ${b}`).join('\n')}
${LINT} ${LOG} ${HARD}`,
    { label: 'qa fixes', phase: 'Implement', schema: FIX, agentType: AGENT },
  )
  if (!qa) note(blocked('Implement', 'qa fixes', qa))
  else await ensureGreen(qa, 'qa fixes', 'Implement')
}

phase('Value review')
const VALUES = [
  { name: 'security', lens: 'Security: every object, URL, route (middleware, auth, rate limit, method), IAM grant or log line the change makes reachable, who can reach it and whether they should; secrets; input that widens a write or delete' },
  { name: 'cost', lens: 'Cost: infrastructure added per event or per request (outputs, storage, requests, jobs, duplicated or retained data), and anything that runs or stores more than the requirements need; over-engineering against simplest-design; whether a cheaper design using a built-in feature of the provider meets the same requirements, cited from its docs' },
  { name: 'speed', lens: 'Speed: every new or changed query and whether an existing index covers its WHERE, JOIN and ORDER BY, repeated queries in loops, unbounded result sets, worker peak memory and run time, work added to the request path' },
  { name: 'lifecycle', lens: 'State and lifecycle: every state the change lets an entity reach, against every existing consumer that reads it (scheduled jobs, deletion, restart, admin screens, clients in sibling repos); each test asserts what its name claims' },
  { name: 'sequences', lens: 'Ordering and timing: for every delayed, queued or async decision the change adds, walk these sequences and name the end state of each: A then B then A, out-of-order and duplicate delivery, a config or feature flag changing during the delay, a write swallowed by a try/catch, a retry, mixed timestamp formats compared as strings' },
]
const VALUE_SET = LIGHT ? [] : VALUES
const valueResults = await inBatches(VALUE_SET.map(v => () => review(v.lens, `${v.name} review`, 'Value review', 'opus')))
for (const r of valueResults) if (r) humanChecks.push(...r.human_checks)
const valueFindings = valueResults.filter(Boolean).flatMap(r => r.findings)
log(`Value review: ${valueFindings.length} finding(s)`)
if (valueFindings.length) {
  await fixRound(valueFindings, 'fix value review', 'value', 'Value review')
}

if (MAX_GATE) phase('Final gate')
let gateClean = false
let unreviewed = []
for (let g = 1; g <= MAX_GATE; g++) {
  const GATE_LENS = `All lenses, at depth: design flaws, interactions between fixes, timing and state across events, existing admin actions and cron jobs meeting the new states, caches (CDN, model cache) holding stale values, claims about libraries checked against their source. The security, cost, speed, lifecycle and sequences reviewers already passed this tree; look for what they would miss. Also check the plan against the goal, not only the code against the plan: read the ticket linked in the plan and say whether a user can complete its core flow end to end with this change alone (for example, a question can be asked and also answered). A missing step is a finding at severity 7 even if the plan never asked for it${RERUN}`
  const later = g > 1
  const GATE_MODELS = ['opus', 'fable', 'fable']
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
if (!gateClean && MAX_GATE) log(`Final gate: ${unreviewed.length} fix(es) not re-reviewed after ${MAX_GATE} passes`)

// review-until-clean: sequential rounds, one lens each from its skill, fixes applied before the next round reviews the tree.
phase('Review until clean')
const CHANGED = await run(
  `Read-only. List every path changed against ${BASE}: \`git diff --merge-base origin/${BASE} --name-only\` plus \`git ls-files --others --exclude-standard\`. Never diff against ${BASE} directly: commits on ${BASE} after this branch forked are not part of the change. Return them all, nothing else.${RERUN}`,
  { label: 'changed files', phase: 'Review until clean', schema: { type: 'object', properties: { files: { type: 'array', items: { type: 'string' } } }, required: ['files'] }, agentType: AGENT, model: 'sonnet', effort: 'low' },
)
const files = (CHANGED && CHANGED.files) || []
const any = re => !files.length || files.some(f => re.test(f))
const TEST_PATH = /(^|\/)(tests?|spec|__tests__)\/|\.(test|spec)\.[jt]sx?$|_test\.(go|py)$|(^|\/)test_[^/]*\.py$/
const DOC_PATH = /(\.md$|^docs\/)/
const source = () => !files.length || files.some(f => !TEST_PATH.test(f) && !DOC_PATH.test(f))
// Lenses from the review-until-clean skill; one that cannot apply to these paths is skipped without an agent.
const LENS_APPLIES = {
  1: () => true,
  2: source,
  3: () => any(TEST_PATH),
  4: () => any(/\.(vue|ts|tsx|js|jsx|svelte)$/),
  5: () => true,
  6: source,
  7: () => any(/(^|\/)(routes?|router|controllers?|handlers?|api|Http)(\/|\.)/i),
  8: () => any(/(^|\/)(factories|seeders?|seeds|fixtures|tests?\/(Traits|Support|Helpers))\//i),
  9: source,
  10: () => any(DOC_PATH),
  11: () => true,
}
const planned = Object.keys(LENS_APPLIES).map(Number).filter(n => LENS_APPLIES[n]())
const skippedLenses = Object.keys(LENS_APPLIES).map(Number).filter(n => !planned.includes(n))
if (skippedLenses.length) log(`Review until clean: lenses ${skippedLenses.join(', ')} skipped, no changed path they can apply to`)
const RUC_MAX = planned.length + 5
const SONNET_LENSES = [2, 6, 7, 9, 10, 11]
let rucRounds = 0
let rucClean = false
for (let i = 0; i < RUC_MAX; i++) {
  const n = i < planned.length ? planned[i] : i === planned.length ? 12 : 12 + (i - planned.length)
  const lens = n < 12
    ? `review-until-clean round ${i + 1} (lens ${n}): read lens ${n} in the review-until-clean skill's SKILL.md (\`find ~/.claude -path '*/skills/review-until-clean/SKILL.md' | head -1\`) and apply it exactly as written there; do not run that skill's round loop.${n === 5 ? ' Also read the ticket linked in the plan and check that a user can complete its core flow end to end with this change alone (for example, a question can be asked and also answered); a missing step is a finding at severity 7 even if the plan never asked for it.' : ''} A lens with nothing to check in this change is a clean round: say "not applicable" with the reason and return no findings`
    : n === 12
      ? `review-until-clean round ${i + 1}, adversarial: read lens 12 in the review-until-clean skill's SKILL.md (\`find ~/.claude -path '*/skills/review-until-clean/SKILL.md' | head -1\`) and re-read every line changed by these earlier fixes, checking that what each line now claims is true and that each fix did not break a requirement in the plan, a user decision or an interaction between fixes (timing and state across events, caches holding stale values, claims about libraries checked against their source): ${fixLog.join('; ') || '(no fixes so far: re-read the whole change adversarially)'}`
      : `review-until-clean round ${i + 1}: pick the lens this change most plausibly still hides, name it first in commands_run, and re-read these latest fixes too: ${lastFixes.join('; ') || '(none)'}`
  // Lenses 2, 6, 7, 9, 10 and 11 found nothing across the measured runs: Sonnet reviews them; the rest stay on Opus.
  const r = await review(lens + RERUN, `ruc round ${i + 1} lens ${n > 12 ? 'free' : n}`, 'Review until clean', SONNET_LENSES.includes(n) ? 'sonnet' : 'opus')
  rucRounds = i + 1
  if (!r) { note({ status: 'unresolved', phase: 'Review until clean', step: `round-${i + 1}`, reason: 'The reviewer returned no result', details: '', failed_checks: [], user_action: 'Run another pass' }); continue }
  for (const c of r.human_checks) humanChecks.push(c)
  if (!r.findings.length) {
    log(`Review until clean round ${i + 1} (lens ${n}): clean`)
    if (n >= 12) { rucClean = true; break }
    continue
  }
  log(`Review until clean round ${i + 1} (lens ${n}): ${r.findings.length} finding(s)`)
  await fixRound(r.findings, `fix ruc round ${i + 1}`, `ruc-${i + 1}`, 'Review until clean')
}
if (rucClean) unreviewed = []
else {
  unreviewed = lastFixes
  log(`Review until clean: still finding issues after ${rucRounds} rounds`)
}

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
const PATCH = `${PLAN}.task.patch`
const patch = await run(
  `Write this task's changes, and nothing else, as one patch at ${PATCH}, for the main thread to stage with \`git apply --cached\`. Read-only git otherwise; this file is the only one you may write.
Every changed or new file not in this list belongs wholly to the task: ${PREEXISTING.join(', ') || '(none)'}. Include those in full, new files too (\`git diff --no-index /dev/null <file>\`, paths fixed to a/<file> and b/<file>).
For each listed file, include only the hunks that are not in ${PLAN}.preexisting.diff. Use normal context, never --unidiff-zero. Then check the result in a temp index: \`GIT_INDEX_FILE=<tmp> git read-tree HEAD && GIT_INDEX_FILE=<tmp> git apply --cached ${PATCH}\`, print each listed file with \`GIT_INDEX_FILE=<tmp> git show :<file>\`, run the language's syntax check on each (for example \`php -l\` or \`node --check\`), and read each so every task block sits inside the right group or function. Return the check commands as evidence. ok false, with details, if the hunks cannot be separated cleanly. ${ACTION} ${HARD}`,
  { label: 'task patch', phase: 'Verify', schema: STATUS, agentType: AGENT },
)
if (!patch || !patch.ok) note(blocked('Verify', 'task patch', patch))
return {
  task_patch: patch && patch.ok ? PATCH : '',
  status: 'ready',
  human_checks: [...new Map(humanChecks.map(c => [c.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), c])).values()],
  preexisting_files: PREEXISTING,
  skipped_checks: skippedChecks,
  issues,
  provisional_decisions: provisional,
  cuts,
  unreviewed_fixes: unreviewed,
  gate_passes: MAX_GATE,
  review_until_clean: { rounds: rucRounds, clean: rucClean, skipped_lenses: skippedLenses },
}
