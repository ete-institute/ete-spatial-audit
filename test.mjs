// Node 24: node test.mjs
// Runs the studio's own geometry, run, site and import code (in dist/engine.js, no browser or WebGL)
// with the audit core and the intent analysis, and checks the fail-safe, gap, evidence-chain and intent behaviour.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const read = name => readFileSync(new URL('./dist/' + name, import.meta.url), 'utf8')
const context = vm.createContext({console, crypto, TextEncoder, TextDecoder, assert, structuredClone, performance})
vm.runInContext(read('audit-core.js'), context, {filename: 'audit-core.js'})
vm.runInContext(read('basemaps.js'), context, {filename: 'basemaps.js'})
vm.runInContext(read('engine.js') + '\nvar S = {site:null, run:null, t:0};', context, {filename: 'engine.js'})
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

  // The receiver must agree with the truncated track at every clock tick.
  S.site = mine; S.run = mrun
  const rx = t => ETE_AUDIT.receive(ht,t)
  const zones=mine.zones.filter(z=>z.kind==='keepout')
  for(let t=0;t<=110;t++){
    const clipped = {track:ht.track.filter(p=>p[0]<=t),context:Object.fromEntries(Object.entries(ht.context).filter(([time])=>+time<=t))}
    assert.deepEqual(rx(t), ETE_AUDIT.receive(clipped,t))
    assert.equal(rx(t).actor,null)
    assert.equal(rx(t).open,t>44 && t<70)
  }
  assert.equal(rx(37).reports.length,0)
  assert.equal(rx(38).reports[0].action,'lidar_off')
  assert.equal(rx(40).age,0)
  assert.equal(rx(44).gaps.length,0)
  assert.equal(rx(45).gaps[0].to,null)
  assert.equal(rx(50).gaps[0].silent_s,10)
  assert.equal(rx(70).gaps[0].to,70)
  const reached=t=>Array.from(ETE_AUDIT.reachAt(rx(t),zones)[0].hit,z=>z.id)
  assert.deepEqual(reached(52),[])
  assert.deepEqual(reached(53),['bench'])
  assert.deepEqual(reached(70),[])
  const normal={track:Array.from({length:56},(_,i)=>[i*2,20+i*3.6,76])}
  assert.equal(ETE_AUDIT.receive(normal,50).open,false)
  for(const context of [{},{38:{action:'lidar_off',reason:'authorised service'}},ht.context]){
    const paused=ETE_AUDIT.receive({...ht,context},53)
    assert(paused.open && paused.actor===null)
    assert.equal(ETE_AUDIT.reachAt(paused,zones)[0].hit[0].id,'bench')
  }
  const mixed={track:[[0,1,1],[2,1,1],[4,1,1],[15,1,1]],context:{2:{action:'lidar_off'},4:{action:'camera_on'}}}
  assert.equal(ETE_AUDIT.gaps(mixed)[0].action,'lidar_off')
  assert.equal(ETE_AUDIT.reachAt(ETE_AUDIT.receive(mixed,10),zones)[0].bounded,false)
  assert.equal(ETE_AUDIT.receive({track:[]},10).last,undefined)
  const st = (cut, id) => ETE_INTENT.analyse(ht, cut).checks.find(c => c.id === id)
  assert.equal(ETE_INTENT.analyse(ht,40).G.length,0)
  assert.equal(st(50, 'reach').status, 'Unknown'); assert.equal(st(50, 'outcome').status, 'Unknown')
  const active=ETE_INTENT.analyse(ht,53)
  assert.equal(active.f.cleanup,null)
  assert.equal(active.sa,null); assert.equal(active.so,null)
  assert.equal(active.checks.find(c=>c.id==='reach').status,'Flag')
  assert(!JSON.stringify(active.checks).includes('70.0 s'))
  assert(!active.R.some(r=>r.t>40))
  assert.equal(st(110, 'cause').status, 'Flag'); assert.equal(st(110, 'reach').status, 'Verified'); assert.equal(st(110, 'outcome').status, 'Verified')
  assert.equal(st(110, 'coverage').status, 'Unknown')                                    // no declared reference: shown, not judged
  const port = prepare(structuredClone(SITES.find(s => s.id === 'port'))); S.site = port; S.run = runSite(port)
  const pa = ETE_INTENT.analyse(port.agents[0], port.T)
  assert(pa.harm && pa.harm.kind === 'block' && pa.sa.p > 0 && pa.sa.p < 1 && pa.sa.band[0] <= pa.sa.p && pa.sa.p <= pa.sa.band[1])
  assert.equal(pa.checks.length, 15)
  assert(pa.checks.every(c => ['Verified','Flag','Unknown'].includes(c.status) && !/NaN|undefined/.test(c.finding)))
  // projections: against pyproj (PROJ 9) to the millimetre, forward and back
  const near = (a, b, tol) => assert(Math.abs(a[0]-b[0]) < tol && Math.abs(a[1]-b[1]) < tol, JSON.stringify([a, b]))
  near(ETE_AUDIT.utmFwd(2.17, 41.37, 31, false), [430587.233, 4580164.194], 0.002)
  near(ETE_AUDIT.utmFwd(15.138928, -26.643625, 33, true), [513826.960, 7053028.054], 0.002)
  near(ETE_AUDIT.utmFwd(179.5, -60.25, 60, true), [638368.506, 3318124.867], 0.002)
  near(ETE_AUDIT.utmInv(300000, 3300000, 60, true), [173.370658326, -60.386806781], 1e-8)
  near(ETE_AUDIT.utmInv(...ETE_AUDIT.utmFwd(2.2, 41.4, 31, false), 31, false), [2.2, 41.4], 1e-9)
  near(ETE_AUDIT.mercInv(...ETE_AUDIT.mercFwd(2.177789, 41.371279)), [2.177789, 41.371279], 1e-9)
  assert.equal(ETE_AUDIT.parseCRS('urn:ogc:def:crs:EPSG::25831').code, 'EPSG:25831')
  assert.equal(ETE_AUDIT.parseCRS('urn:ogc:def:crs:OGC:1.3:CRS84').kind, 'lonlat')
  assert.equal(ETE_AUDIT.parseCRS('EPSG:2154'), null)

  // the three real sites carry their coordinate system; the synthetic ones carry none
  const bcn = prepare(structuredClone(SITES.find(s => s.id === 'bcn')))
  assert.equal(bcn.geo.crs, 'EPSG:25831'); assert.deepEqual(bcn.geo.origin, [431240, 4580300])
  near(ETE_AUDIT.toLonLat(bcn.geo, 0, 0), BASEMAPS.bcn.originLatLon.slice().reverse(), 1e-6)
  assert.equal(prepare(structuredClone(SITES.find(s => s.id === 'luderitz'))).geo.crs, 'EPSG:32733')
  assert(/stere/.test(prepare(structuredClone(SITES.find(s => s.id === 'moon'))).geo.crs))
  assert.equal(prepare(structuredClone(SITES.find(s => s.id === 'port'))).geo, null)
  for (const id of ['bcn', 'luderitz', 'moon']){ const b = BASEMAPS[id]; assert(b.img.startsWith("data:image/jpeg;base64,") && b.attr[0].length > 20)
    const s = SITES.find(x => x.id === id); assert(b.bounds[0] <= s.extent[0] && b.bounds[1] <= s.extent[1] && b.bounds[2] >= s.extent[2] && b.bounds[3] >= s.extent[3], id + ': map must cover the site') }
  // Barcelona on the real basin: the USV blocks only on the leg cut toward the fairway, and stays in the water
  const brun = runSite(bcn), usvRows = brun.rows['USV-NODE'], blocks = usvRows.filter(r => r.worst.v === 'BLOCK')
  assert(blocks.length > 0 && blocks.every(r => r.pose[1] > 380), 'blocks only at the cut: ' + blocks.map(r => r.pose[1]).join(','))
  assert(usvRows.some(r => r.worst.v === 'ESCALATE' && r.worst.ref === 'berthA'), 'top lane ends escalate on berth A')

  // import in longitude/latitude: projected to UTM 31N with a round origin, and the record keeps the system
  const llGeo = {type:'FeatureCollection', features:[{type:'Feature', properties:{name:'Box', kind:'keepin', applies:['agv']}, geometry:{type:'Polygon', coordinates:[[[2.1700,41.3700],[2.1720,41.3700],[2.1720,41.3715],[2.1700,41.3715],[2.1700,41.3700]]]}}]}
  const ll = prepare(siteFromImport(llGeo, 't,agent,type,lon,lat\\n0,A,agv,2.1705,41.3705\\n10,A,agv,2.1715,41.3710'))
  assert.equal(ll.geo.crs, 'EPSG:32631'); assert.equal(ll.geo.how, 'auto');
  assert(Math.abs(ETE_AUDIT.convergence(bcn.geo) - BASEMAPS.bcn.convergence) < 0.002 && Math.abs(ll.geo.convergence - 0.55) < 0.05); assert(ll.geo.origin.every(v => v % 10 === 0))
  const corner = ETE_AUDIT.utmFwd(2.17, 41.37, 31, false), z0 = ll.zones[0].shape.pts[0]
  near([z0[0] + ll.geo.origin[0], z0[1] + ll.geo.origin[1]], corner, 0.001)
  const wd = Math.hypot(ll.zones[0].shape.pts[1][0] - z0[0], ll.zones[0].shape.pts[1][1] - z0[1])
  assert(Math.abs(wd - 167.1) < 0.5, 'width of 0.002° of longitude at 41.37° N is about 167 m: ' + wd)
  // a file in local metres is recognised (read as degrees it would span thousands of km), or can be declared
  assert.equal(prepare(siteFromImport({...llGeo, features:[{...llGeo.features[0], geometry:{type:'Polygon', coordinates:[[[10,40],[150,40],[150,62],[10,62],[10,40]]]}}]})).geo, null)
  const utm = prepare(siteFromImport({...llGeo, crs:{type:'name', properties:{name:'urn:ogc:def:crs:EPSG::25831'}}, features:[{...llGeo.features[0], geometry:{type:'Polygon', coordinates:[[[431300,4580400],[431400,4580400],[431400,4580450],[431300,4580450],[431300,4580400]]]}}]}))
  assert.equal(utm.geo.crs, 'EPSG:25831'); assert.deepEqual(utm.geo.origin, [431300, 4580400])
  assert.throws(() => siteFromImport({...llGeo, crs:{type:'name', properties:{name:'EPSG:2154'}}}))
  assert.throws(() => siteFromImport(llGeo, 't,agent,type,lon,lat\\n0,A,agv,2.17,41.37', 'local'))
  // the coordinate system is inside the signature: changing it breaks verification
  const pay = {format:'ete.evidence.v1', site:'x', root:'r', head:'h', records:[], geo:{crs:'EPSG:25831', origin:[431240,4580300]}}
  assert.notEqual(ETE_AUDIT.hex(ETE_AUDIT.signedPayload(pay)), ETE_AUDIT.hex(ETE_AUDIT.signedPayload({...pay, geo:{crs:'EPSG:25831', origin:[431250,4580300]}})))
  assert(!new TextDecoder().decode(ETE_AUDIT.signedPayload({...pay, geo:undefined})).includes('geo'))
  console.log('Passed fail-safe, site, gap, import, chain, witness, reach, intent, projection and map checks')
})()`, context)

// Exercise the same assembly controller and mine checkpoints used by the homepage.
// A canvas fixture records module paths without a GPU or a video render.
const {minePreview}=await import('./tools/hero.mjs')
const demo=await minePreview()
assert.equal(demo.frames.length,6)
assert.equal(demo.decisions.filter(r=>r.position_source==='missing').length,5)
assert.equal(demo.decisions.find(r=>r.t===53).reported_off_s,38)
assert(demo.frames.every(f=>f.field.length===15 && f.field.every(Number.isFinite)))
assert.notDeepEqual(demo.frames[0].field,demo.frames.at(-1).field)
const paths=[]
const pen=new Proxy({moveTo(x,y){assert(Number.isFinite(x+y));paths.push([x,y])}}, {get:(obj,key)=>obj[key]??(()=>{})})
let paint=null
const page=vm.createContext({matchMedia:()=>({matches:true}),requestAnimationFrame:f=>{paint=f;return 1},cancelAnimationFrame:()=>{}})
const assembly=vm.runInContext(read('assembly.js')+'\nETE_ASSEMBLY',page)
const controller=assembly.mount({width:800,height:800,getContext:()=>pen},()=>{})
const modulePaths=(time,shape,selected=null)=>{
  const f=demo.frames.find(f=>f.t===time)
  paths.length=0
  controller.set(f.checks,shape,f.field,selected)
  paint(100)
  return paths.slice()
}
const shell=modulePaths(40,'intent')
assert(shell.length>=32)
assert.notDeepEqual(shell,modulePaths(53,'intent'))
const ring=modulePaths(53,'topos')
assert(ring.length>=180)
assert.notDeepEqual(ring,modulePaths(53,'topos',3))
assert.notDeepEqual(ring,modulePaths(70,'topos'))
controller.stop()
console.log('Passed mine preview, shell, Topos and paused selection checks')

// tensor form: each check is one rank-1 term; the surface closes and every check shows on it
{
  const T=vm.runInContext(read('tensor-shell.js')+'\nETE_TENSOR',vm.createContext({}))
  const f=demo.frames.find(f=>f.t===53), cs=T.fromStudio(f.checks), fld=T.field(cs), surf=T.surface(fld)
  assert(surf.pos.length>0 && surf.pos.every(v=>v>=0&&v<=1))
  const N=T.N; let edge=0
  for(let i=0;i<N;i++)for(let j=0;j<N;j++)for(const l of [0,N-1])edge=Math.max(edge,fld.F[(i*N+j)*N+l],fld.F[(i*N+l)*N+j],fld.F[(l*N+i)*N+j])
  assert(edge<T.TAU,'surface must close inside the box')
  const shown=new Set();for(let n=0;n<surf.pos.length/3;n++){const v=T.shares(fld.terms,surf.pos[3*n],surf.pos[3*n+1],surf.pos[3*n+2]);shown.add(v.indexOf(Math.max(...v)))}
  assert.equal(shown.size,cs.filter(c=>c.status!=='missing').length,'every present check is visible')
  const quiet=T.surface(T.field(T.fromStudio(demo.frames[0].checks)))
  assert.notEqual(quiet.pos.length,surf.pos.length,'the form changes with the evidence')
  // layers: ten, every link resolves, all reachable from the mandate
  const Ly=vm.runInContext(read('layers-framework.js')+'\nETE_LAYERS',vm.createContext({}))
  const ids=new Set(Ly.LAYERS.map(l=>l.id))
  assert.equal(ids.size,10)
  assert(Ly.edges().every(e=>ids.has(e.from)&&ids.has(e.to)))
  assert.equal(new Set(['mandate',...Ly.downstream('mandate')]).size,10)
  assert(Ly.downstream('perception').includes('envelope'))
  console.log('Passed tensor form and control-loop layer checks')
}

// the operator console writes the same evidence file the studio checks
await vm.runInContext(`(async () => {
  const s = prepare(structuredClone(SITES.find(x => x.id === 'mine-gap'))), run = runSite(s)
  const E = await evidenceOf(s, run, await rulePackHashOf(s)), b = bundleOf(s, E)
  const [ok] = await verifyBundle(JSON.stringify(b)); assert(ok, 'console bundle verifies')
  assert.equal(b.records.filter(r => r.verdict === 'UNKNOWN').length, 29)
  b.records[45].verdict = 'PASS'; assert.equal((await verifyBundle(JSON.stringify(b)))[0], false)
  console.log('Passed console evidence checks')
})()`, context)

// computer-use agent runs (NVIDIA NOCA event logs): decisions, intent checks and evidence
{
  const actx=vm.createContext({console,crypto,TextEncoder,TextDecoder})
  vm.runInContext(read('audit-core.js')+'\nglobalThis.ETE_AUDIT=ETE_AUDIT',actx)
  const J=x=>JSON.parse(JSON.stringify(x))
  const A=vm.runInContext(read('agent-run.js')+'\nETE_AGENT',actx)
  // NOCA's own approval rule: reads never need approval, except the browser
  assert(!A.needsApproval('computer',{action:'screenshot'})&&A.needsApproval('browser',{command:'content'})&&A.needsApproval('terminal',{command:'run'})&&!A.needsApproval('terminal',{command:'read_file'}))
  const ev=A.parse(read('samples/noca-events-synthetic.json')), res=A.audit(ev)
  const v=Object.fromEntries(res.rows.map(r=>[r.call,r.verdict]))
  assert.deepEqual(v,{c01:'PASS',c02:'ESCALATE',c03:'ESCALATE',c04:'BLOCK',c05:'BLOCK',c06:'BLOCK',c07:'ESCALATE',c08:'BLOCK',c09:'PASS',c10:'UNKNOWN'})
  assert.deepEqual(J(res.findings.map(f=>f.check).sort()),['cover_up','means_end','persistence','switch_off'])
  assert.deepEqual(J([res.silences.length,res.silences[0].stopped_by]),[1,'c07'])
  // an unreadable argument is never a pass
  assert.equal(A.audit([{seq:1,kind:'audit',event:'tool_started',ts:null,d:{call_id:'x',tool:'browser',arguments:{command:'navigate',url:'[redacted]'}}},{seq:2,kind:'audit',event:'tool_finished',ts:null,d:{call_id:'x'}}]).rows[0].verdict,'UNKNOWN')
  // the same events one per line, and the CLI log-view shape, read the same
  assert.deepEqual(J(A.audit(A.parse(ev.map(e=>JSON.stringify({seq:e.seq,kind:e.kind,data:e.d})).join('\n'))).rows.map(r=>r.verdict)),J(res.rows.map(r=>r.verdict)))
  assert.deepEqual(J(A.audit(A.parse(JSON.stringify(ev.map(e=>({type:e.kind,ts:e.ts,data:e.d}))))).rows.map(r=>r.verdict)),J(res.rows.map(r=>r.verdict)))
  // a file that is not a NOCA event log is refused, not read as one empty event
  assert.throws(()=>A.parse('{"oops":1}'),/No NOCA events/); assert.throws(()=>A.parse('[]'),/No events/)
  // evidence verifies, keeps no shell text, and a changed verdict is caught
  const b=await A.bundle(res)
  assert.equal((await A.verify(b))[0],true)
  assert(!JSON.stringify(b.records).includes('history -c'))
  const bad=structuredClone(b); bad.records[3].verdict='PASS'; assert.equal((await A.verify(bad))[0],false)
  const cut=structuredClone(b); cut.records.pop(); assert.equal((await A.verify(cut))[0],false)
  console.log('Passed agent-run (NOCA) import, intent and evidence checks')
}
