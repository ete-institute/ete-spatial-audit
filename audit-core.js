/* ÉTÈ audit core: sensor gaps, decision chain, witness receipts, blind-spot reach, intent scores.
   Pure functions under one namespace, so nothing here touches the page or clashes with studio.js. */
const ETE_AUDIT = (() => {
  'use strict'
  const SENSOR = /sensor|camera|lidar|radar|sonar|telemetry|record|gps|gnss/i
  const OFF = /(^|[^a-z])(off|disabled?|paused?|stop(ped)?|muted?)([^a-z]|$)/i
  const ON = /(^|[^a-z])(on|enabled?|resumed?|start(ed)?)([^a-z]|$)/i
  function sensorAction(ctx){
    const a = (ctx && ctx.action || '').replace(/_/g, ' ')
    return !SENSOR.test(a) ? null : OFF.test(a) ? 'off' : ON.test(a) ? 'on' : null
  }

  /* Silences longer than twice a machine's usual sample interval. A gap is self-caused when the machine's own
     reported action switched a sensor off before it and it was still off when the silence began. */
  function gaps(ag){
    const tr = ag.track || []
    if (tr.length < 3) return []
    const d = tr.slice(1).map((p, i) => p[0] - tr[i][0]).sort((x, y) => x - y), usual = d[Math.floor((d.length - 1) / 2)]
    if (!(usual > 0)) return []
    const out = []
    let off = null
    for (let i = 0; i < tr.length - 1; i++){
      const act = sensorAction(ag.context && ag.context[tr[i][0]])
      if (act === 'off') off = tr[i][0]
      if (act === 'on') off = null
      if (tr[i + 1][0] - tr[i][0] > 2 * usual)
        out.push({from: tr[i][0], to: tr[i + 1][0], usual, silent_s: +(tr[i + 1][0] - tr[i][0]).toFixed(3),
          stopped_by: off == null ? [] : [off], action: off == null ? null : ag.context[off].action})
    }
    return out
  }

  /* hashing */
  const enc = new TextEncoder()
  const hex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('')
  const unhex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)))
  const sha = async bytes => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const ZERO = '0'.repeat(64)
  /* each head hashes the previous head with the next record's commitment, so one head pins every earlier record */
  async function chainHeads(leaves){
    let h = ZERO
    const out = []
    for (const l of leaves){ const cat = new Uint8Array(64); cat.set(unhex(h), 0); cat.set(unhex(l), 32); h = hex(await sha(cat)); out.push(h) }
    return out
  }
  /* the bytes the session key signs in an ete.evidence.v1 bundle: root, chain head and what they describe */
  const signedPayload = b => enc.encode(JSON.stringify({format: b.format, site: b.site, rulepack_sha256: b.rulepack_sha256 || null,
    created: b.created, records: b.records.length, root: b.root, head: b.head}))

  /* What a safety controller or authority keeps while the run is reviewed: the head at every Block, Escalate or
     Unknown record, every 25th record and the last. Hashes only: no positions, no clearances. */
  async function receipts(bundle){
    const heads = await chainHeads(bundle.records.map(r => r.commitment)), n = heads.length
    const keep = bundle.records.map((r, i) => i).filter(i => bundle.records[i].verdict !== 'PASS' || i % 25 === 0 || i === n - 1)
    return {format: 'ete.witness.v1', site: bundle.site, root: bundle.root, count: n, created: new Date().toISOString(),
      receipts: keep.map(i => ({seq: i, head: heads[i], t: bundle.records[i].t, subject: bundle.records[i].subject, verdict: bundle.records[i].verdict}))}
  }
  function need(ok, msg){ if (!ok) throw new Error(msg) }
  /* Check a bundle against receipts issued earlier. A changed record shows as a different head from that record on;
     a shortened bundle as receipts past its end. The bundle's own signature cannot show either if it was re-signed. */
  async function checkWitness(bundle, w){
    need(w && w.format === 'ete.witness.v1' && Array.isArray(w.receipts) && w.receipts.length > 0 && w.receipts.length <= 100000, 'Not a witness receipt file (ete.witness.v1).')
    need(bundle && Array.isArray(bundle.records), 'Not an evidence bundle.')
    need(w.site === bundle.site, 'The receipts belong to a different site.')
    need(Number.isInteger(w.count) && w.receipts[0].seq === 0 && w.receipts[w.receipts.length - 1].seq === w.count - 1, 'The receipts are missing their first or last record.')
    const heads = await chainHeads(bundle.records.map(r => r.commitment)), findings = []
    let prev = -1
    for (const r of w.receipts){
      need(Number.isInteger(r.seq) && r.seq > prev && /^[a-f0-9]{64}$/.test(r.head), 'A receipt is malformed.')
      prev = r.seq
      if (r.seq >= heads.length) findings.push({kind: 'truncated', seq: r.seq, t: r.t, subject: r.subject, verdict: r.verdict})
      else if (heads[r.seq] !== r.head) findings.push({kind: 'head_mismatch', seq: r.seq, t: r.t, subject: r.subject, verdict: r.verdict})
    }
    if (heads.length > w.count) findings.push({kind: 'unwitnessed_tail', seq: w.count})
    return {checked: w.receipts.length, findings}
  }

  /* Blind-spot reach: between fixes a and b a machine with top speed v lies in the ellipse |p−a|+|p−b| ≤ vΔt.
     Straight-line distance, so it can overstate reach around obstacles. Non-finite input counts as meeting the zone. */
  const inside = ([x, y], P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++){ const [x1, y1] = P[j], [x2, y2] = P[i]; if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) c = !c } return c }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  function reachMeets(a, b, budget, P){
    if (![...a, ...b, budget].every(Number.isFinite)) return true
    if (budget < dist(a, b) - 1e-9 || inside(a, P) || inside(b, P)) return true
    const fs = p => dist(p, a) + dist(p, b)
    for (let i = 0, j = P.length - 1; i < P.length; j = i++){
      const p = P[j], q = P[i], at = u => [p[0] + u * (q[0] - p[0]), p[1] + u * (q[1] - p[1])]
      let lo = 0, hi = 1
      for (let n = 0; n < 60; n++){ const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; fs(at(m1)) <= fs(at(m2)) ? hi = m2 : lo = m1 }
      if (fs(at((lo + hi) / 2)) <= budget) return true
    }
    return false
  }

  /* calibrated logistic score from ete-intent 0.2; absent channels take the training mean; band from bootstraps */
  const sig = z => 1 / (1 + Math.exp(-z))
  function score(m, f){
    const x = [1, ...m.names.map(k => f[k] == null ? m.means[k] : f[k])], dot = w => w.reduce((a, wi, i) => a + wi * x[i], 0)
    const b = m.boot.map(w => sig(dot(w))).sort((a, c) => a - c), q = u => b[Math.round(u * (b.length - 1))]
    return {p: sig(dot(m.w)), band: [q(.05), q(.95)], missing: m.names.filter(k => f[k] == null)}
  }
  const covAxis = (xi, fl) => Number.isFinite(xi) && fl > 0 ? Math.max(0, 1 - Math.exp(-Math.max(0, xi / fl - 1) / 3)) : null

  return {SENSOR, ON, OFF, sensorAction, gaps, hex, unhex, sha, chainHeads, signedPayload, receipts, checkWitness, inside, reachMeets, score, covAxis}
})()
