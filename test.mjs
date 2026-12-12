import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const read=name=>readFileSync(new URL('./dist/'+name,import.meta.url),'utf8')
const doc=read('index.html')
const elements=new Map()
function element(){
  return {innerHTML:'',value:'',classList:{toggle(){},contains(){return false}},
    clientHeight:440,clientWidth:820,style:{setProperty(){}},setAttribute(){},
    close(){this.open=false},showModal(){this.open=true},dataset:{}}
}
for(const match of doc.matchAll(/id="(\w+)"/g))elements.set(match[1],element())
const context=vm.createContext({
  console,crypto,structuredClone,TextEncoder,assert,
  localStorage:{getItem(){return '[]'}},cancelAnimationFrame(){},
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
for(const name of ['core.js','map.js','app.js'])vm.runInContext(read(name),context,{filename:name})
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
    assert.equal(current().v,'BLOCK')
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
  console.log('Passed decision, view, map, import and evidence checks')
})()
`,context)
