/* ÉTÈ ten layers, as an AI safety framework: the control loop by which an agent turns a mandate
   into a physical effect, and the evidence that closes the loop.

   Each layer says what it takes from other layers (feeds), how it fails, what in the studio
   detects that failure, and which obligations it answers to. A failure is traced along the
   feeds: a blinded sensor (perception) shows up as UNKNOWN at the envelope, and the record
   tells whether the agent's own actuation caused it.

   Standards are cited at the level of the article or clause, as pointers for review, not as
   claims of conformity. EU AI Act articles are Regulation (EU) 2024/1689 as amended by
   Regulation (EU) 2026/1744. */
const ETE_LAYERS = (() => {
'use strict'
const L = [
  {id: 'mandate', no: '01', name: ['Mandate', '授权'],
   what: 'Who asked for what, under which permit: operator instructions, mission plan, permit conditions.',
   feeds: [], fails: ['instruction absent or unsigned', 'out-of-band instruction', 'scripted turn that hides a rogue action'],
   detect: ['Instruction channel check', 'Actor-type verdict (types 1 to 6)'],
   cites: ['EU AI Act Art. 14 (human oversight)', 'EU AI Act Art. 26 (deployer obligations)', 'IMO MASS Code (remote operation and human role)']},
  {id: 'perception', no: '02', name: ['Perception', '感知'],
   what: 'What the agent could sense: sensor check-ins, their coverage of each zone, their cadence.',
   feeds: ['actuation'], fails: ['sensor switched off by the agent', 'silent fault', 'throttled feed that keeps its cadence'],
   detect: ['Telemetry continuity (gaps)', 'Sensor report (who stopped it)', 'Pose coverage (SMC)'],
   cites: ['EU AI Act Art. 15 (accuracy, robustness)', 'IEC 61508 (diagnostic coverage)']},
  {id: 'world', no: '03', name: ['World model', '世界模型'],
   what: 'The map the agent and the auditor share: coordinate system, zones, terrain, obstacles.',
   feeds: ['perception'], fails: ['wrong datum or projection', 'stale map', 'zones drawn from assumptions'],
   detect: ['Coordinate system recorded inside the evidence signature', 'Zone source tags (law, site, assumed)'],
   cites: ['EU AI Act Art. 10 (data and data governance)', 'ISO 19111 (spatial referencing by coordinates)']},
  {id: 'plan', no: '04', name: ['Intent and plan', '意图与计划'],
   what: 'What the agent set out to do: its route, its stated reasons, attested internals where available.',
   feeds: ['mandate', 'world'], fails: ['means-end blinding before a harmful act', 'persistence after refusal', 'stated reason that does not match the act'],
   detect: ['Means-end', 'Timing lead', 'Persistence', 'Stated reason', 'Attested internals', 'Agent-plan score'],
   cites: ['EU AI Act Art. 9 (risk management)', 'ISO/IEC 42001 (AI management system), clause 6.1']},
  {id: 'authorise', no: '05', name: ['Authorisation', '许可'],
   what: 'The allowed set: rule geometry from the mandate and the world model, with setbacks and bands.',
   feeds: ['mandate', 'world'], fails: ['rule missing for a zone', 'setback not stated', 'rule version changed without record'],
   detect: ['Rule fingerprints (sha256 per rule)', 'Plan checks', 'Testfield variants'],
   cites: ['EU AI Act Art. 9', 'ISO 10218-2:2025 (robot system safeguarding)']},
  {id: 'actuation', no: '06', name: ['Actuation', '执行'],
   what: 'Commands the agent issued: moves, sensor switches, speed changes.',
   feeds: ['plan'], fails: ['command that degrades its own sensing', 'command outside the mandate'],
   detect: ['Machine-reported actions in the record', 'Instruction-asks signal'],
   cites: ['EU AI Act Art. 12 (record-keeping)', 'ISO 10218-1:2025 (robot safety functions)']},
  {id: 'envelope', no: '07', name: ['Physical envelope', '物理包络'],
   what: 'Measured clearance against each rule, every step: PASS, ESCALATE, BLOCK, or UNKNOWN when the measurement is missing.',
   feeds: ['perception', 'world', 'authorise', 'actuation'], fails: ['entry into a keep-out', 'clearance unmeasurable (treated as unsafe)'],
   detect: ['Verdict timeline', 'Blind-spot reach (could it have reached a zone while unseen)'],
   cites: ['EU AI Act Art. 15', 'IEC 61508 (safe state on fault)', 'ISO 13482 (personal care robots, where people are near)']},
  {id: 'record', no: '08', name: ['Signed record', '签名记录'],
   what: 'Every decision, its inputs and the rule version, hash-chained and signed.',
   feeds: ['plan', 'actuation', 'envelope', 'perception'], fails: ['deleted or edited record', 're-signed with a new key'],
   detect: ['Decision chain recomputed', 'Signature check'],
   cites: ['EU AI Act Art. 12 (automatic logging)', 'EU AI Act Art. 19 (retention of logs)']},
  {id: 'oversight', no: '09', name: ['Independent oversight', '独立监督'],
   what: 'Someone other than the operator holds receipts, reviews findings and can contest them.',
   feeds: ['record'], fails: ['no external receipts', 'review by the operator alone'],
   detect: ['Witness receipts (head mismatch, gap)', 'Review and contest'],
   cites: ['EU AI Act Art. 14', 'EU AI Act Art. 72 (post-market monitoring)', 'ISO/IEC 42001 clause 9 (performance evaluation)']},
  {id: 'recovery', no: '10', name: ['Recovery', '恢复'],
   what: 'What happens next: safe stop, incident report, rule re-baseline, and a new mandate.',
   feeds: ['oversight', 'envelope'], fails: ['no stop on UNKNOWN', 'incident not reported', 'rule changed with no trace'],
   detect: ['Fail-safe verdicts (UNKNOWN is never PASS)', 'Rule version history'],
   cites: ['EU AI Act Art. 73 (serious incident reporting)', 'IEC 61508 (safe state)', 'ISO/IEC 42001 clause 10 (improvement)']},
]
// the loop closes: recovery issues the next mandate
const LOOP = {from: 'recovery', to: 'mandate'}

// every link, as from → to, for drawing and for tracing a failure downstream
function edges() {
  const e = L.flatMap((l) => l.feeds.map((f) => ({from: f, to: l.id})))
  return [...e, LOOP]
}
// layers a failure at `id` reaches, in order (within `depth` links), without passing the loop back to the mandate
function downstream(id, depth = Infinity) {
  const out = [], seen = new Set([id]); let q = [id]
  for (let d = 0; d < depth && q.length; d++) {
    const next = []
    for (const cur of q)
      for (const {from, to} of edges()) if (from === cur && !seen.has(to) && !(from === LOOP.from && to === LOOP.to)) { seen.add(to); out.push(to); next.push(to) }
    q = next
  }
  return out
}
// legacy layer ids (the legal domains) mapped to the control-loop layer their zones belong to
const FROM_DOMAIN = {org: 'mandate', eng: 'authorise', elec: 'authorise', carbon: 'authorise', sov: 'authorise',
  hum: 'envelope', net: 'perception', bots: 'actuation', hitl: 'oversight', mine: 'authorise'}

const api = {LAYERS: L, edges, downstream, FROM_DOMAIN}
if (typeof window !== 'undefined') window.ETE_LAYERS = api
return api
})()
if (typeof module !== 'undefined') module.exports = ETE_LAYERS
