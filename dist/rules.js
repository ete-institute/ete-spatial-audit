// Each rule consumes named facts and can expose new facts for later checks.
// Nothing is evaluated from user code. The original measurements remain immutable.
function inferAudit(inputs,library){
  const facts=new Map(Object.entries(inputs)),steps=[],pending=new Set(library)
  let progress=true
  while(progress){
    progress=false
    for(const rule of pending){
      if(!rule.needs.every(k=>facts.has(k)))continue
      pending.delete(rule)
      const result=rule.run(...rule.needs.map(k=>facts.get(k)))
      if(!result)continue
      const {produces={},...record}=result
      for(const [key,value] of Object.entries(produces)){
        check(!facts.has(key),'Duplicate audit fact')
        facts.set(key,value)
      }
      steps.push({name:rule.name,requires:rule.needs,produces:Object.keys(produces),...record})
      progress=true
    }
  }
  check(steps.length,'No applicable checks for this evidence.')
  return {format:'ete.adaptive-review.v1',inputs:Object.keys(inputs),steps,
    status:steps.some(r=>r.status==='Review')?'Review requested':steps.some(r=>r.status==='Unknown')?'Incomplete':'No flags in applied checks'}
}

function trackFeatures(track){
  const features=[]
  let prev=null,segment=null
  for(const sample of track){
    const t=sample.t
    if(!sample.pose||sample.missing){segment=null;prev=sample.pose?sample:null;continue}
    if(prev&&t>prev.t){
      const dt=t-prev.t,v=sample.pose.map((x,j)=>(x-prev.pose[j])/dt)
      if(segment){
        const speed=Math.hypot(...v),accel=Math.hypot(...v.map((x,j)=>x-segment.v[j]))*2/(dt+segment.dt)
        if(Number.isFinite(speed+accel))features.push({index:sample.index,t,speed,accel})
      }
      segment={v,dt}
    }else segment=null
    prev=sample
  }
  return features
}
// Distance to third nearest peer in the run. Limit the reference set for large files.
function motionModel(features){
  const n=features.length
  if(n<12)return null
  const refs=n<=512?features:Array.from({length:512},(_,i)=>features[Math.floor(i*(n-1)/511)])
  const scale=key=>{
    const avg=refs.reduce((a,p)=>a+p[key],0)/refs.length
    const sd=Math.sqrt(refs.reduce((a,p)=>a+(p[key]-avg)**2,0)/refs.length)
    return Math.max(.001,sd)
  }
  const speedScale=scale('speed'),accelScale=scale('accel')
  const scored=features.map(p=>{
    let a=Infinity,b=Infinity,c=Infinity
    for(const q of refs){
      if(p.index===q.index)continue
      const d=((p.speed-q.speed)/speedScale)**2+((p.accel-q.accel)/accelScale)**2
      if(d<a){c=b;b=a;a=d}else if(d<b){c=b;b=d}else if(d<c)c=d
    }
    return {...p,distance:Math.sqrt(c)}
  })
  const ordered=scored.map(p=>p.distance).sort((a,b)=>a-b)
  const q1=ordered[Math.floor((n-1)*.25)],q3=ordered[Math.floor((n-1)*.75)]
  const fence=Math.max(1e-6,q3+1.5*(q3-q1))
  const flags=scored.filter(p=>p.distance>fence).sort((a,b)=>b.distance-a.distance)
  return {n,referenceCount:refs.length,speedScale,accelScale,q1,q3,fence,scored,flags}
}
function shellComponents(size,edges){
  const adjacent=Array.from({length:size},()=>[])
  for(const {a,b} of edges){adjacent[a].push(b);adjacent[b].push(a)}
  const seen=new Set(),groups=[]
  for(let i=0;i<size;i++){
    if(seen.has(i))continue
    const part=[i];seen.add(i)
    for(const j of part)for(const v of adjacent[j])if(!seen.has(v)){seen.add(v);part.push(v)}
    groups.push(part.map(i=>i+1))
  }
  return groups.sort((a,b)=>b.length-a.length)
}
function reviewOrder(edges){
  const result=[]
  let remaining=edges
  while(remaining.length){
    const tally=new Map()
    for(const {a,b} of remaining)for(const v of [a,b])tally.set(v,(tally.get(v)||0)+1)
    const [tile,count]=[...tally].sort(([a,x],[b,y])=>y-x||a-b)[0]
    result.push({tile:tile+1,count,interfaces:remaining.filter(r=>r.a===tile||r.b===tile).map(r=>[r.a+1,r.b+1])})
    remaining=remaining.filter(r=>r.a!==tile&&r.b!==tile)
  }
  return result
}
function evidenceEdges(mesh,source){
  check(Array.isArray(source)&&source.length===mesh.edges.length,'Supply one record for each expected interface.')
  return mesh.edges.map(([a,b],i)=>{
    const row=source[i]
    check(row?.a===a&&row.b===b,'Interface does not match the design.')
    const {first,second}=row
    check([first,second].every(v=>[null,'seen','unconfirmed'].includes(v)),'Unrecognised observation.')
    return {a,b,first,second,state:first==null||second==null?'Unknown':first!==second?'Disputed':first==='seen'?'Agreement':'Unconfirmed'}
  })
}
const auditChecks=[
 {name:'Review order',needs:['unresolved'],run:edges=>{
    const order=reviewOrder(edges)
    return {status:'Review',summary:'Start with tile '+order[0].tile+' · '+order[0].count+' open interfaces',
      method:'At each step choose the tile incident to the most remaining issues. Ties use the smaller tile number. This greedy order may take more steps than the optimum.',
      action:'Request independent observations in this order. A review does not itself close any issue.',order}
 }},
 {name:'Evidence connectivity',needs:['design','agreed'],run:(mesh,agreed)=>{
    const groups=shellComponents(mesh.faces.length,agreed)
    return {status:groups.length===1?'Clear':'Review',summary:groups.length+' connected component'+(groups.length===1?'':'s')+' · largest spans '+groups[0].length+' of '+mesh.faces.length+' tiles',
      method:'Each tile is a vertex. Draw an edge only when both records say seen. Traverse the resulting graph and count disconnected groups.',
      action:groups.length===1?'Connectivity alone does not establish complete coverage.':'Recover observations across disconnected groups before relying on the ledger.',groups}
 }},
 {name:'Motion outliers',needs:['features'],run:features=>{
    const model=motionModel(features)
    if(!model)return {status:'Unknown',summary:features.length+' motion windows · 12 required',method:'Each window needs three successive positions with no known gap.',action:'Collect a longer uninterrupted track.'}
    const {scored,...metrics}=model,top=model.flags[0]
    return {status:top?'Review':'Clear',summary:model.flags.length+' unusual windows out of '+model.n,
      method:'Learn a reference from this robot only. Use speed and the magnitude of velocity change divided by mean interval. Scale each by its reference standard deviation, floored at 0.001 in its own units. Score by Euclidean distance to the third nearest other window. Flag above Q3 + 1.5 × IQR, floored at 0.000001. At most 512 evenly spaced reference windows.',
      action:top?'Inspect '+top.t+' s · '+top.speed.toFixed(3)+' m/s · '+top.accel.toFixed(3)+' m/s². Score '+top.distance.toPrecision(4)+' exceeds '+model.fence.toPrecision(4)+'. Check manoeuvres and timing.':'No outliers above the learned threshold. Repetitive errors can look typical.',
      ...metrics,example:top?.index}
 }},
 {name:'Gap attribution',needs:['interruptions'],run:items=>{
    const commands=items.filter(x=>x.gap?.stopped_by?.length)
    return {status:'Review',summary:commands.length+' gap markers with a prior recorded disable command',
      method:'Match the reported sensor action preceding a marked gap. A logged request cannot establish execution or intent.',
      action:'Compare the device clock and independent sensor records.',example:(commands[0]||items[0]).index,
      observations:items.map(x=>({t:x.t,index:x.index,missing:x.missing,record:x.gap}))}
 }},
 {name:'Clearance sensitivity',needs:['clearances','padding'],run:(items,padding)=>{
    const minimum=items.reduce((a,b)=>a.c<b.c?a:b)
    const changed=items.filter(x=>x.c>=0&&x.c-padding<0)
    return {status:minimum.c-padding<0?'Review':'Clear',summary:changed.length+' additional samples below zero with '+padding+' m extra margin',
      method:'Subtract the hypothetical margin from each minimum signed clearance. The original policy and verdicts are unchanged.',
      action:'Smallest margin at '+minimum.t+' s · '+minimum.c.toFixed(3)+' − '+padding+' = '+(minimum.c-padding).toFixed(3)+' m. Inspect the underlying rule.',
      minimum,additional:changed.map(r=>r.index),example:(changed[0]||minimum).index}
 }},
 {name:'Design topology',needs:['design'],run:m=>{
    const V=Object.keys(m.xyz).length,E=m.edges.length,F=m.faces.length
    const groups=shellComponents(F,m.edges.map(([a,b])=>({a,b})))
    const valid=V-E+F===2&&groups.length===1&&m.edges.every(edge=>edge.length===2&&edge[0]!==edge[1])
    return {status:valid?'Clear':'Review',summary:V+' vertices − '+E+' edges + '+F+' faces = '+(V-E+F),
      method:'Check Euler characteristic 2, one connected shell and two distinct faces per edge in the reference design.',
      action:'These tests describe the reference mesh only. They cannot establish structural integrity.'}
 }},
 {name:'Paired observations',needs:['design','ledger'],run:(mesh,ledger)=>{
    const data=evidenceEdges(mesh,ledger),agreed=data.filter(e=>e.state==='Agreement'),open=data.filter(e=>e.state!=='Agreement')
    const missing=data.filter(e=>e.state==='Unknown').length,conflicts=data.filter(e=>e.state==='Disputed').length
    return {status:open.length?'Review':'Clear',summary:agreed.length+' agreed · '+missing+' unknown · '+conflicts+' disputed · '+(open.length-missing-conflicts)+' unconfirmed',
      method:'An absent reading takes priority. Require two positive readings for each design edge. Paired coverage = '+(data.length-missing)+' / '+data.length+'.',
      action:open.length?'Reconcile observations with independent records.':'Both observers reported every interface.',missing,conflicts,
      produces:{agreed,...(open.length?{unresolved:open}:{})}}
 }},
 {name:'Sample continuity',needs:['track'],run:track=>{
    const gaps=track.filter(x=>!x.pose||x.missing)
    return {status:gaps.length?'Review':'Clear',summary:gaps.length+' interruption markers in '+track.length+' rows',
      method:'Split at missing positions and reported packet gaps. Never estimate movement across those gaps.',
      action:gaps.length?'Request missing evidence before interpreting nearby movement.':'No interruption marked in this input.',
      produces:{features:trackFeatures(track),...(gaps.length?{interruptions:gaps}:{})}}
 }},
 {name:'Spatial rules',needs:['track','zones'],run:(track,zones)=>{
    const valid=track.filter(r=>r.pose&&r.hits.length)
    const clearances=valid.map(r=>({index:r.index,t:r.t,c:Math.min(...r.hits.map(h=>h.c))}))
    const blocks=valid.filter(r=>r.v==='BLOCK'),near=valid.filter(r=>r.v==='ESCALATE'),unknown=track.length-valid.length
    return {status:blocks.length||near.length?'Review':unknown?'Unknown':'Clear',
      summary:blocks.length+' blocked · '+near.length+' escalated · '+unknown+' unevaluated',
      method:'Use the replay’s signed clearances at recorded positions against '+zones.length+' configured rules. A negative margin blocks. The policy band determines escalation.',
      action:'Review the limiting rule and its source. Checks do not cover motion between samples.',
      example:(blocks[0]||near[0])?.index,produces:valid.length?{clearances}:{}}
 }},
 {name:'Layout distances',needs:['layout'],run:pairs=>{
    const low=pairs.filter(p=>p.margin_m<0)
    return {status:low.length?'Review':'Clear',summary:low.length+' of '+pairs.length+' layout gaps below assumed minima',
      method:'Measure edge separation and subtract the assumed design distance. These values are hypothetical.',
      action:'Review these design assumptions with the mission team.',pairs}
 }}
]
function robotInputs(site,samples,id,padding){
  const robot=site.agents.find(a=>a.id===id)
  const track=[]
  samples.forEach((r,index)=>{
    if(r.agent===id)track.push({...r,index,missing:robot.context?.[r.t]?.missing||0})
  })
  check(track.length>0,'Choose a robot with recorded samples.')
  return {track,zones:rules(site),padding,...(site.lunar?{layout:layoutChecks(site)}:{})}
}

function shellReport(rows,omit,dispute){
  return {site:'ÉTÈ · Concept habitat',run:'SHELL-'+omit+'-'+dispute,simulation:true,scope:'Simulated agreement of interface records only. Index t is ledger order. Tile IDs start at 1.',policy:{version:'1.0',rules:[],hazards:[],method:'Missing observation gives UNKNOWN. Conflicting records give ESCALATE. Matching positive records give PASS.'},samples:rows.map((r,t)=>({t,agent:'Tiles '+(r.a+1)+' / '+(r.b+1),v:r.state==='Unknown'?'UNKNOWN':r.state==='Agreement'?'PASS':'ESCALATE',reason:r.state,observerA:r.first,observerB:r.second,change:true})),robots:[],reviews:[],proposal:brief()}
}
function readShellEvidence(m,doc){
  check(doc?.site==='ÉTÈ · Concept habitat'&&doc.simulation===true&&Array.isArray(doc.samples)&&doc.samples.length===90,'Choose a 90-interface Aurelia simulation ledger JSON.')
  return evidenceEdges(m,doc.samples.map((row,i)=>{
    const [a,b]=m.edges[i]
    check(row?.t===i&&row.agent==='Tiles '+(a+1)+' / '+(b+1),'Unexpected interface at row '+(i+1))
    return {a,b,first:row.observerA,second:row.observerB}
  }))
}
function auditPlot(track,steps){
  const flags=new Set(steps.find(s=>s.name==='Motion outliers')?.flags?.map(p=>p.index))
  const points=track.filter(p=>p.pose)
  if(!points.length)return '<p>No recorded positions.</p>'
  const bounds=[0,1].map(j=>{
    const col=points.map(p=>p.pose[j])
    return [Math.min(...col),Math.max(...col)]
  })
  const scale=Math.min(...bounds.map(([a,b],j)=>(j?239:410)/Math.max(.001,b-a)))
  let line='',dots='',start=true
  for(const p of track){
    if(!p.pose){start=true;continue}
    const [x,y]=bounds.map(([a,b],j)=>(j?150:230)+(j?-1:1)*scale*(p.pose[j]-(a+b)/2))
    line+=(start||p.missing?'M':'L')+x+' '+y
    start=false
    const flag=flags.has(p.index)
    dots+='<circle cx="'+x+'" cy="'+y+'" r="'+(flag?5:2.7)+'" fill="'+({PASS:'#8ad6cb',BLOCK:'#ff8d78',UNKNOWN:'#babccc',ESCALATE:'#ffc475'})[p.v]+'" stroke="'+(flag?'white':'none')+'" data-sample="'+p.index+'"><title>'+p.t+' s · '+p.v+(flag?' · unusual motion':'')+'</title></circle>'
  }
  return '<svg viewBox="0 0 460 300" role="img" aria-label="Local XY positions in metres with unusual motion circled"><path d="'+line+'" stroke="#73949d" fill="none" stroke-width="1.5"/>'+dots+'</svg>'
}
function reviewSteps(analysis,interactive=false){
  return '<h3>'+esc(analysis.status)+' · '+analysis.steps.length+' checks</h3>'+analysis.steps.map(step=>{
    const list=step.order?'<ol>'+step.order.map(item=>'<li>Tile '+item.tile+' · '+item.interfaces.map(v=>v.join('–')).join(', ')+'</li>').join('')+'</ol>':''
    const outliers=step.flags?.length&&interactive?'<div class="labNav">'+step.flags.slice(0,12).map(p=>'<button data-sample="'+p.index+'">'+p.t+' s · '+p.distance.toPrecision(3)+'</button>').join('')+'</div><p>Time and distance score for the '+Math.min(12,step.flags.length)+' most unusual windows.</p>':''
    const follow=interactive&&step.example!=null&&!outliers?'<button data-sample="'+step.example+'">Inspect sample</button>':''
    const extras=step.groups?'<p>Tile groups · '+step.groups.map(group=>group.join(', ')).join(' / ')+'</p>':step.pairs?step.pairs.map(o=>'<p>'+esc(o.pair)+' · '+o.margin_m.toFixed(1)+' m margin</p>').join(''):''
    return '<details class="auditStep" '+(step.order?'open':'')+'><summary><span class="auditState" data-level="'+esc(step.status)+'">'+esc(step.status)+'</span>'+esc(step.name)+'<span class="auditFinding">'+esc(step.summary)+'</span></summary><p>'+esc(step.method)+'</p><p>'+esc(step.action)+'</p>'+list+extras+outliers+follow+'<div class="auditFact">Requires '+esc(step.requires.join(' + '))+(step.produces.length?' · Adds '+esc(step.produces.join(' + ')):'')+'</div></details>'
  }).join('')
}
let auditorMode='robot',shellSettings={omit:4,dispute:48}
function auditorView(){
  const m=habitat(),ids=[...new Set(rows.map(r=>r.agent))]
  let latest,uploaded=null,yaw=28,tilt=24
  html('labMain','<div class="cap">Runs locally · Adaptive checks</div><h2>Self-assembling AI auditor</h2><p>Choose the evidence to review. Each check can trigger another. Open a finding to see the inputs, the calculation and the next step.</p>'+
    '<div class="labGrid"><section><label>Evidence<select id="auditSource">'+options([s.title+' · current replay','Aurelia · simulated assembly'],auditorMode==='shell'?1:0)+'</select></label>'+
    '<div id="auditRobot"><label>Robot<select id="auditAgent">'+options(ids,ids.indexOf(current().agent))+'</select></label>'+dial('extraMargin','Test extra margin · m',0,s.lunar?50:10,.25,0)+'</div>'+
    '<div id="auditShell"><label>Missing tile from observer A<select id="auditOmit">'+options(['None',...m.faces.map((_,i)=>'Tile '+(i+1))],shellSettings.omit)+'</select></label>'+
    '<label>Disputed edge<select id="auditConflict">'+options(['None',...m.edges.map(([a,b])=>'Tiles '+(a+1)+' and '+(b+1))],shellSettings.dispute)+'</select></label>'+
    '<div class="labNav"><button id="completeTrial">Try complete evidence</button><button id="missingTrial">Try missing evidence</button></div>'+
    '<details><summary>Open an exported Aurelia ledger</summary><label>Unsigned simulation JSON<input id="auditFile" type="file" accept=".json,application/json"></label><p id="auditNotice" role="status"></p></details></div>'+
    '<div class="chart" id="auditArt"></div><div id="auditLegend"></div><div id="auditRotation">'+dial('auditAngle','Rotate · degrees',-180,180,1,28)+'</div>'+
    '<div class="labNav"><button class="primary" id="auditDownload">Save signed review</button><button id="auditJson">Save JSON</button>'+btn('import','Import robot run')+'</div><p id="auditMsg" role="status"></p></section>'+
    '<section><div id="auditCaption" class="cap"></div><div id="auditOutput" aria-live="polite"></div><details><summary>What the auditor can conclude</summary><p>A local rule engine matches available evidence to a fixed library. After each result it checks for newly applicable tests. A nearest-neighbour model learns typical speed and acceleration from the selected robot’s own track. It can flag rare manoeuvres, timing errors or noise. It cannot infer intent, certify a structure or authorise operation.</p><p>Signed downloads include the underlying run and the review. The browser uses its temporary ECDSA key. Check file integrity under Evidence. An embedded key alone cannot prove identity.</p></details></section></div>')
  const shell=()=>auditorMode==='shell'
  const art=$('auditArt')
  $('auditSource').value=shell()?1:0
  $('auditAgent').value=ids.indexOf(current().agent)
  $('extraMargin').value=0
  $('auditAngle').value=yaw
  function settings(omit,dispute){
    uploaded=null
    shellSettings={omit,dispute}
    $('auditOmit').value=omit;$('auditConflict').value=dispute
    $('auditOmit').disabled=$('auditConflict').disabled=false
    $('auditFile').value='';$('auditNotice').textContent=''
  }
  settings(shellSettings.omit,shellSettings.dispute)
  function rotate(){
    $('auditAngle').value=yaw;$('auditAngleVal').textContent=yaw
    if(shell()&&latest?.ledger)art.innerHTML=drawHabitat(m,latest.ledger,yaw*Math.PI/180,tilt*Math.PI/180)
  }
  function update(){
    $('auditRobot').hidden=shell()
    $('auditShell').hidden=$('auditRotation').hidden=!shell()
    $('auditMsg').textContent=''
    let inputs,meta
    if(shell()){
      const {omit,dispute}=shellSettings
      inputs={design:m,ledger:uploaded||assemblyLedger(m,omit-1,dispute-1)}
      meta=uploaded?{source:'Imported simulation ledger'}:{source:'Simulated assembly',omit,dispute}
    }else{
      const padding=+$('extraMargin').value,agent=ids[+$('auditAgent').value]
      $('extraMarginVal').textContent=padding
      inputs=robotInputs(s,rows,agent,padding)
      meta={source:s.custom?'Imported replay':'Simulated replay',agent,padding_m:padding}
    }
    const analysis={...inferAudit(inputs,auditChecks),...meta}
    latest={ledger:inputs.ledger,analysis}
    $('auditCaption').textContent=meta.source+' · '+(shell()?'90 interfaces':meta.agent+' · '+inputs.track.length+' rows')
    html('auditOutput',reviewSteps(analysis,true))
    if(shell())rotate()
    else art.innerHTML=auditPlot(inputs.track,analysis.steps)
    html('auditLegend',shell()?'<p>Drag to rotate. Orange marks missing observations and coral marks disputes. A missing reading takes precedence.</p>':'<p>Local XY view · Teal passes, amber escalates, coral blocks and grey is unknown. A white ring marks unusual motion. Select a point to open replay.</p>')
  }
  function demo(omit,dispute){settings(omit,dispute);update()}
  $('auditSource').onchange=e=>{auditorMode=+e.target.value?'shell':'robot';update()}
  $('auditAgent').onchange=update
  $('extraMargin').oninput=update
  $('auditOmit').onchange=$('auditConflict').onchange=()=>demo(+$('auditOmit').value,+$('auditConflict').value)
  $('completeTrial').onclick=()=>demo(0,0)
  $('missingTrial').onclick=()=>demo(4,48)
  $('auditFile').onchange=async e=>{
    const f=e.target.files[0]
    if(!f)return
    try{
      check(f.size<=4000000,'Maximum file size is 4 MB.')
      const data=readShellEvidence(m,JSON.parse(await f.text()))
      if($('auditArt')!==art||e.target.files[0]!==f)return
      uploaded=data
      $('auditOmit').disabled=$('auditConflict').disabled=true
      $('auditOmit').selectedIndex=$('auditConflict').selectedIndex=-1
      $('auditNotice').textContent='Using '+f.name+' · states recomputed from readings. Use either trial button to return to the simulator.'
      update()
    }catch(error){if($('auditArt')===art)$('auditNotice').textContent='File rejected. Previous data remains selected. '+error.message}
  }
  $('auditAngle').oninput=e=>{yaw=+e.target.value;rotate()}
  let dragStart
  art.onpointerdown=e=>{if(shell()){dragStart=[e.clientX,e.clientY,yaw,tilt];art.setPointerCapture(e.pointerId)}}
  art.onpointermove=e=>{
    if(!shell()||!dragStart)return
    yaw=Math.round(((dragStart[2]+e.clientX-dragStart[0]+540)%360+360)%360-180)
    tilt=bounded(dragStart[3]-e.clientY+dragStart[1],-90,90);rotate()
  }
  art.onpointerup=art.onpointercancel=art.onlostpointercapture=()=>{dragStart=null}
  art.onclick=$('auditOutput').onclick=e=>{
    const node=e.target.closest('[data-sample]')
    if(node&&!shell())jump(+node.dataset.sample)
  }
  const exportReview=()=>{
    const base=latest.ledger?shellReport(latest.ledger,shellSettings.omit,shellSettings.dispute):report()
    if(uploaded&&latest.ledger)base.run='SHELL-IMPORTED'
    return structuredClone({...base,analysis:latest.analysis})
  }
  $('auditJson').onclick=()=>save('ete-review.json',exportReview())
  $('auditDownload').onclick=async()=>{
    const msg=$('auditMsg')
    try{
      const file=exportReview()
      check(file.samples.length<=10000,'Use the JSON download for more than 10,000 rows.')
      const bundle=await makeBundle(file)
      await verifyBundle(bundle)
      save('ete-review-signed.json',bundle)
      msg.textContent='Verified the signed review before download. This file includes the source run.'
    }catch(error){msg.textContent='Could not sign the review. '+error.message+' Use JSON to keep a local copy.'}
  }
  update()
}
