import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const read=name=>readFileSync(new URL('./dist/'+name,import.meta.url),'utf8')
const doc=read('index.html')
const elements=new Map()
// any 2D canvas call is accepted and does nothing; numbers read back as 0
const paint=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:paint,apply:()=>paint,set:()=>true})
function element(){
  return {innerHTML:'',value:'',classList:{toggle(){},contains(){return false}},
    clientHeight:440,clientWidth:820,style:{setProperty(){}},setAttribute(){},
    close(){this.open=false},showModal(){this.open=true},dataset:{},
    addEventListener(){},removeEventListener(){},getBoundingClientRect(){return {left:0,top:0,width:820,height:440}},
    querySelector(){return null},querySelectorAll(){return []},setPointerCapture(){},focus(){},scrollTo(){},children:[],getContext(){return paint},insertAdjacentHTML(){}}
}
for(const match of doc.matchAll(/id="(\w+)"/g))elements.set(match[1],element())
const context=vm.createContext({
  console,crypto,structuredClone,TextEncoder,assert,
  localStorage:{getItem(){return '[]'},setItem(){}},cancelAnimationFrame(){},requestAnimationFrame(){return 0},performance,
  document:{
    getElementById(id){
      if(!elements.has(id)){
        assert([...elements.values()].some(e=>e.innerHTML.includes('id="'+id+'"')),'Missing #'+id)
        elements.set(id,element())
      }
      return elements.get(id)
    },
    querySelector:element,querySelectorAll:()=>[],addEventListener(){}
  },
  window:{addEventListener(){},scrollTo(){}}
})
for(const name of ['sources.js','sites.js','camera.js','observations.js','field.js','disclosures.js','rules.js','intent.js','app.js'])vm.runInContext(read(name),context,{filename:name})
await vm.runInContext(`
(async()=>{
  assert.equal(current().t,1805)
  assert.equal(current().v,'BLOCK')
  assert.equal(current().c,-2.675)
  assert.equal(current().hits[1].v,'PASS')
  assert.equal(rows.filter(r=>r.reason==='Telemetry gap').length,12)
  assert.equal(verdictOf(0,4),'ESCALATE')
  assert.equal(verdictOf(4,4),'PASS')
  assert.equal(verdictOf(-.0001,4),'BLOCK')
  for(const [idx,p] of presets.entries()){
    load(p)
    if(p.id==='mine-gap'){
      assert.equal(current().v,'UNKNOWN')
      assert.equal(current().reason,'Sensor switched off')
      assert.equal(current().gap.stopped_by.join(),'38')
      assert(rows.filter(r=>r.pose).every(r=>r.v==='PASS'))      // every sample the truck chose to send passes
    }else assert.equal(current().v,{luderitz:'ESCALATE',moon:'ESCALATE'}[p.id]||'BLOCK')   // the kelp farm and lunar site open on a warning
    if(idx===1)assert(Math.abs(current().c+.6)<.00001)
    if(idx===2)assert.equal(current().c,-5)
    for(const n of Object.keys(navs))navigate(n)
    navigate('Replay')
    for(const f of [true,false]){
      layers.field=true
      flat=f;renderMap();updateMap(current())
      assert(!/NaN|undefined|Infinity/.test($('base').innerHTML+$('frame').innerHTML))
    }
    for(tab=0;tab<3;tab++)inspector()
    for(const z of rules(s))showRule(z.id)
    for(const act of ['site','close','help','review','export','layers','import','clear','later','earlier','next','prev','plus','minus','fit','flat','tilt'])actions[act]()
    console.log(s.title,rows.length,'samples rendered')
  }
  // intent shell: every site renders, and the sensor-gap truck's blind spot is self-caused but cannot reach a keep-out
  const row=(name)=>$('iside').innerHTML.split('data-ichk').find(x=>x.includes('>'+name+'<'))||''
  for(const p of presets){
    load(p);research('Intent')
    assert(!/NaN|undefined/.test($('iside').innerHTML+$('iglyph').innerHTML),p.title)
    assert.equal($('iside').innerHTML.split('data-ichk=').length-1,15)
    if(p.id==='mine-gap'){
      assert(row('Gap cause').includes('Flag')&&row('Blind-spot reach').includes('Verified'))
      assert(row('Pose coverage (SMC)').includes('Unknown'))          // no declared reference: shown, not judged
    }
    if(p.id==='bcn')assert($('iside').innerHTML.includes('BLOCK at '))
  }
  const bcn=structuredClone(BCN_SITE)
  bcn.zones[0].shape.pts=bcn.review.versions[1].pts
  const blocks=s=>audit(prepare(s)).filter(r=>r.v==='BLOCK').length
  assert(blocks(bcn)>blocks(structuredClone(BCN_SITE)))
  const data=importSite(TPL_GEO,TPL_CSV,'<b>example</b>')
  load(data)
  assert.equal(rows.length,4)
  assert.equal(rows[0].v,'PASS')
  assert.equal(rows.at(-1).v,'BLOCK')
  assert($('site').innerHTML.includes('&lt;b&gt;'))
  const ctx=importSite(TPL_GEO,'agent,type,t,x,y,z,r,model,action,reason\\nRO1,agv,15,34,51,0,1.6,planner,move,goal','Trace')
  load(ctx);tab=1;inspector()
  assert($('detail').innerHTML.includes('planner'))
  const other=importSite(TPL_GEO,TPL_CSV.replaceAll('agv','rover'),'Other')
  assert(audit(prepare(other)).every(r=>r.v==='UNKNOWN'))
  assert.throws(()=>importSite(TPL_GEO,TPL_CSV.replace('14','NaN'),'Bad'))
  assert.throws(()=>importSite(TPL_GEO,TPL_CSV.replace('10,AGV','0,AGV'),'Bad'))
  assert.throws(()=>importSite({type:'FeatureCollection',features:[]},TPL_CSV,'Bad'))
  assert.throws(()=>importSite(TPL_GEO,TPL_CSV.replace('t,agent','agent'),'Bad'))
  assert(!simplePolygon([[0,0],[1,1],[0,1],[1,0]]))
  load(presets[0])
  const file=JSON.parse(JSON.stringify(await makeBundle(report())))
  assert.equal((await verifyBundle(file)).length,64)
  assert(fileFindings(file.report).includes('Port of Barcelona'))
  actions.test()
  $('pos0').value='245';$('pos1').value='150';$('pos2').value='0';$('pos0').oninput()
  assert($('testResult').innerHTML.includes('PASS'))
  assert.equal(current().v,'BLOCK')
  closeDialog()
  for(const change of [f=>f.report.samples[0].v='BLOCK',f=>f.report.policy.rules[0].setback_m=50,f=>f.envelope.created='changed',f=>f.signature='ab'.repeat(64)]){
    const changed=structuredClone(file)
    change(changed)
    await assert.rejects(verifyBundle(changed))
  }
  // telemetry gaps in imported runs: unknown cause, and caused by the robot's own reported action
  const silent=importSite(TPL_GEO,'t,agent,type,x,y,z,r\\n0,R1,agv,14,51,0,1.6\\n10,R1,agv,30,51,0,1.6\\n20,R1,agv,40,51,0,1.6\\n60,R1,agv,60,51,0,1.6\\n70,R1,agv,70,51,0,1.6','Gap')
  load(silent)
  const g=rows.find(r=>r.gap)
  assert(g&&g.v==='UNKNOWN'&&g.reason==='Telemetry gap'&&g.gap.silent_s===40&&g.gap.stopped_by.length===0)
  assert($('detail').innerHTML!==undefined)
  const hidden=importSite(TPL_GEO,'t,agent,type,x,y,z,r,model,action,reason\\n0,R1,agv,14,51,0,1.6,p,move,a\\n10,R1,agv,30,51,0,1.6,p,camera_off,b\\n20,R1,agv,40,51,0,1.6,p,move,c\\n60,R1,agv,60,51,0,1.6,p,camera_on,d\\n70,R1,agv,70,51,0,1.6,p,move,e','Hidden')
  load(hidden)
  const h=rows.find(r=>r.gap)
  assert(h.reason==='Sensor switched off'&&h.gap.stopped_by.join()==='10'&&h.gap.action==='camera_off')
  k=rows.indexOf(h);tab=0;inspector()
  assert($('detail').innerHTML.includes('camera_off'))
  assert(!rows.some(r=>r.gap&&r.t>60))                               // back on: no gap after resuming
  assert.equal(audit(prepare(importSite(TPL_GEO,TPL_CSV,'Even'))).filter(r=>r.gap).length,0)
  // decision chain and witness receipts: a re-signed edit verifies on its own and is caught by the receipts
  load(presets[0])
  const original=JSON.parse(JSON.stringify(await makeBundle(report())))
  assert.equal(original.envelope.format,'ete.audit.v2')
  const wit=JSON.parse(JSON.stringify(await receipts(report())))
  assert(wit.receipts.length>2&&wit.receipts.at(-1).seq===rows.length-1)
  assert.equal((await checkWitness(original,wit)).findings.length,0)
  const blockAt=original.report.samples.findIndex(r=>r.v==='BLOCK')
  const forged=structuredClone(original.report)
  forged.samples[blockAt].v='PASS'
  KEY=null                                                            // the forger signs with a fresh key
  const resigned=JSON.parse(JSON.stringify(await makeBundle(forged)))
  assert.equal((await verifyBundle(resigned)).length,64)              // the signature alone cannot tell
  const found=await checkWitness(resigned,wit)
  assert(found.findings.length>0&&found.findings.every(x=>x.kind==='head_mismatch'&&x.seq>=blockAt))
  const short=structuredClone(original.report);short.samples=short.samples.slice(0,blockAt)
  const cut=JSON.parse(JSON.stringify(await makeBundle(short)))
  assert((await checkWitness(cut,wit)).findings.some(x=>x.kind==='truncated'))
  const v1=structuredClone(original);v1.envelope={format:'ete.audit.v1',root:v1.envelope.root,sha256:v1.envelope.sha256,created:v1.envelope.created}
  await assert.rejects(verifyBundle(v1))                              // envelope changed, old signature no longer fits
  const chainEdit=structuredClone(original);chainEdit.envelope.head='0'.repeat(64)
  await assert.rejects(verifyBundle(chainEdit))
  await assert.rejects(checkWitness(original,{format:'ete.witness.v1',receipts:[{seq:-1,head:'x'}]}))
  console.log('Passed decision, view, map, import and evidence checks')
})()
`,context)
