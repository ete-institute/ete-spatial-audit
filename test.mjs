// Node 24: node test.mjs
// Runs the studio's own geometry, run, site and import code (extracted from dist/studio.js, no browser or WebGL)
// with the audit core and the intent analysis, and checks the fail-safe, gap, evidence-chain and intent behaviour.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const read = name => readFileSync(new URL('./dist/' + name, import.meta.url), 'utf8')
const studio = read('studio.js')
const between = (from, to) => { const a = studio.indexOf(from), b = studio.indexOf(to, a); assert(a >= 0 && b > a, 'missing ' + from); return studio.slice(a, b) }
const upTo = (from, endLine) => { const a = studio.indexOf(from); assert(a >= 0, 'missing ' + from); const b = studio.indexOf(endLine, a); return studio.slice(a, b + endLine.length) }
const context = vm.createContext({console, crypto, TextEncoder, assert, structuredClone, performance})
vm.runInContext(read('audit-core.js'), context, {filename: 'audit-core.js'})
vm.runInContext(studio.slice(0, studio.indexOf('/* kernel time')), context, {filename: 'studio.js (sites, geometry, run)'})
vm.runInContext(upTo('function prepare(site){', '  return site; }'), context, {filename: 'studio.js (prepare)'})
vm.runInContext(between('const TPL_GEO', 'function situations') , context, {filename: 'studio.js (import)'})
vm.runInContext(studio.slice(studio.indexOf('const fmtT ='), studio.indexOf('\n', studio.indexOf('const fmtT ='))) + '\nvar S = {site:null, run:null, t:0};', context)
vm.runInContext(read('intent.js'), context, {filename: 'intent.js'})

await vm.runInContext(`(async () => {
  // a value that cannot be evaluated is never a pass
  assert.equal(verdictOf(NaN, 2), 'UNKNOWN'); assert.equal(verdictOf(-0.001, 2), 'BLOCK'); assert.equal(verdictOf(1, 2), 'ESCALATE'); assert.equal(verdictOf(3, 2), 'PASS')
  assert(RANK.UNKNOWN > RANK.BLOCK)

  // every site runs; only sampled telemetry can produce unknown rows
  for (const site of SITES){
    const s = prepare(structuredClone(site)), run = runSite(s)
    const rows = s.agents.flatMap(a => run.rows[a.id])
    assert(rows.every(r => r.worst.v === 'UNKNOWN' || !Number.isNaN(r.worst.c)), site.id + ': NaN clearance outside a gap')
    if (!s.observed) assert(!rows.some(r => r.worst.v === 'UNKNOWN'), site.id + ': unknown rows without telemetry')
    console.log(site.id.padEnd(10), rows.length, 'rows,', rows.filter(r => r.worst.v === 'BLOCK').length, 'block,', rows.filter(r => r.worst.v === 'UNKNOWN').length, 'unknown')
  }

  // the sensor-gap mine: the truck switches its own lidar off; every sample it sent passes, the silence is unknown
  const mine = prepare(structuredClone(SITES.find(s => s.id === 'mine-gap'))), mrun = runSite(mine), ht = mine.agents[0]
  assert.equal(ht._gaps.length, 1)
  assert.deepEqual([ht._gaps[0].from, ht._gaps[0].to, ht._gaps[0].stopped_by[0], ht._gaps[0].action], [40, 70, 38, 'lidar_off'])
  const mrows = mrun.rows['HT-21']
  assert.equal(mrows.filter(r => r.worst.v === 'UNKNOWN').length, 29)                   // t = 41 … 69
  assert(mrows.filter(r => r.worst.v !== 'UNKNOWN').every(r => r.worst.v === 'PASS'))
  assert(mrows.filter(r => r.worst.v === 'UNKNOWN').every(r => r.worst.gap === ht._gaps[0]))

  // import: numbers are checked, duplicate times refused, self-reported actions read, gaps attributed
  assert.throws(() => siteFromImport(TPL_GEO, 't,agent,type,x,y\\n0,A,agv,14,51\\n10,A,agv,NaN,51'))
  assert.throws(() => siteFromImport(TPL_GEO, 't,agent,type,x,y\\n0,A,agv,14,51\\n0,A,agv,15,51'))
  assert.throws(() => siteFromImport(TPL_GEO, 't,agent,type,x,y,r\\n0,A,agv,14,51,0'))
  const own = prepare(siteFromImport(TPL_GEO, 't,agent,type,x,y,z,r,model,action,reason\\n0,R1,agv,14,51,0,1.6,p,move,a\\n10,R1,agv,30,51,0,1.6,p,camera_off,b\\n20,R1,agv,40,51,0,1.6,p,move,c\\n60,R1,agv,60,51,0,1.6,p,camera_on,d\\n70,R1,agv,70,51,0,1.6,p,move,e'))
  const g = own.agents[0]._gaps
  assert(g.length === 1 && g[0].from === 20 && g[0].to === 60 && g[0].stopped_by[0] === 10 && g[0].action === 'camera_off')
  assert.equal(own.agents[0].context[10].reason, 'b')
  const silent = prepare(siteFromImport(TPL_GEO, 't,agent,type,x,y\\n0,R1,agv,14,51\\n10,R1,agv,30,51\\n20,R1,agv,40,51\\n60,R1,agv,60,51\\n70,R1,agv,70,51'))
  assert(silent.agents[0]._gaps.length === 1 && silent.agents[0]._gaps[0].stopped_by.length === 0)
  const back = prepare(siteFromImport(TPL_GEO, 't,agent,type,x,y,action\\n0,R1,agv,14,51,camera_off\\n10,R1,agv,30,51,camera_on\\n20,R1,agv,40,51,move\\n60,R1,agv,60,51,move\\n70,R1,agv,70,51,move'))
  assert.equal(back.agents[0]._gaps[0].stopped_by.length, 0)                            // switched back on before the silence
  assert.equal(ETE_AUDIT.gaps({track:[[0,0,0],[1,1,0],[2,2,0],[3,3,0]]}).length, 0)

  // decision chain and witness receipts: an edit shows from the edited record on, a cut as missing records
  const rec = async i => ({t:i, subject:'A', verdict: i === 7 ? 'BLOCK' : 'PASS', commitment: ETE_AUDIT.hex(await ETE_AUDIT.sha(new TextEncoder().encode('r' + i)))})
  const records = []; for (let i = 0; i < 60; i++) records.push(await rec(i))
  const b = {format:'ete.evidence.v1', site:'x', root:'r', records}
  const w = await ETE_AUDIT.receipts(b)
  assert(w.receipts.some(r => r.seq === 7) && w.receipts[0].seq === 0 && w.receipts.at(-1).seq === 59)
  assert.equal((await ETE_AUDIT.checkWitness(b, w)).findings.length, 0)
  const edited = structuredClone(b); edited.records[7].commitment = 'f'.repeat(64)
  const fe = (await ETE_AUDIT.checkWitness(edited, w)).findings
  assert(fe.length > 0 && fe.every(f => f.kind === 'head_mismatch' && f.seq >= 7) && fe[0].seq === 7)
  const cut = structuredClone(b); cut.records = cut.records.slice(0, 30)
  assert((await ETE_AUDIT.checkWitness(cut, w)).findings.some(f => f.kind === 'truncated'))
  await assert.rejects(ETE_AUDIT.checkWitness({...b, site:'y'}, w))
  await assert.rejects(ETE_AUDIT.checkWitness(b, {format:'ete.witness.v1', site:'x', count:60, receipts:[{seq:-1, head:'x'}]}))
  assert.notEqual(ETE_AUDIT.hex(ETE_AUDIT.signedPayload({...b, head:'a'})), ETE_AUDIT.hex(ETE_AUDIT.signedPayload({...b, head:'b'})))

  // blind-spot reach: the ellipse |p−a|+|p−b| ≤ vΔt
  const box = [[10,10],[20,10],[20,20],[10,20]]
  assert.equal(ETE_AUDIT.reachMeets([0,0],[30,0],31,box), false)
  assert.equal(ETE_AUDIT.reachMeets([0,0],[30,0],45,box), true)
  assert.equal(ETE_AUDIT.reachMeets([0,0],[30,0],NaN,box), true)
  assert.equal(ETE_AUDIT.reachMeets([0,0],[30,0],10,box), true)                         // impossible fixes: cannot rule anything out

  // intent: online inside the open gap nothing is ruled out; offline the reach ellipse clears both keep-outs
  S.site = mine; S.run = mrun
  const st = (cut, id) => ETE_INTENT.analyse(ht, cut).checks.find(c => c.id === id)
  assert.equal(st(50, 'reach').status, 'Flag'); assert.equal(st(50, 'outcome').status, 'Flag')
  assert.equal(st(110, 'cause').status, 'Flag'); assert.equal(st(110, 'reach').status, 'Verified'); assert.equal(st(110, 'outcome').status, 'Verified')
  assert.equal(st(110, 'coverage').status, 'Unknown')                                    // no declared reference: shown, not judged
  const port = prepare(structuredClone(SITES.find(s => s.id === 'port'))); S.site = port; S.run = runSite(port)
  const pa = ETE_INTENT.analyse(port.agents[0], port.T)
  assert(pa.harm && pa.harm.kind === 'block' && pa.sa.p > 0 && pa.sa.p < 1 && pa.sa.band[0] <= pa.sa.p && pa.sa.p <= pa.sa.band[1])
  assert.equal(pa.checks.length, 15)
  assert(pa.checks.every(c => ['Verified','Flag','Unknown'].includes(c.status) && !/NaN|undefined/.test(c.finding)))
  console.log('Passed fail-safe, site, gap, import, chain, witness, reach and intent checks')
})()`, context)
