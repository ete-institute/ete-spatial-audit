'use strict'
const $=id=>document.getElementById(id)
const esc=x=>String(x??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]))
const paths={
  cube:'M12 2 2.8 7v10l9.2 5 9.2-5V7L12 2Zm0 10 9-5M12 12 3 7m9 5v10M7 5l9 5',
  list:'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  shield:'M12 2 3.5 5v6q0 7 8.5 11 8.5-4 8.5-11V5L12 2Zm-4 10 3 3 5-6',
  question:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4.5 2.6Q12 12 12 14m0 3h.01',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6M12 7h.01',
  upload:'M4 15v5h16v-5M12 15V3m-5 5 5-5 5 5',
  download:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
  layers:'M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  expand:'M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5',
  fit:'M8 3H4v5m12-5h4v5M8 21H4v-5m12 5h4v-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',
  back:'M5 5v14M19 5 8 12l11 7Z',next:'M19 5v14M5 5l11 7-11 7Z',play:'M6 4v16l13-8Z',pause:'M6 5h4v14H6ZM14 5h4v14h-4Z',
  filter:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  close:'m6 6 12 12M6 18 18 6',BLOCK:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM5 5l14 14',
  PASS:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7.5 12l3 3 6-6',
  ESCALATE:'M12 3 1.5 21h21L12 3Zm0 6v5m0 3h.01',
  boat:'M4 16 2 12l10-4 10 4-2 4M6 10V5h12v5M12 5V2m0 7v7M2 20q2 2 5 0 5 2 10 0 3 2 5 0',
  truck:'M3 17V6h12v11H9m6-7h4l3 4v3h-2M9 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm11 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
  ruler:'M2 16 16 2l6 6L8 22Zm5-5 3 3m0-6 2 2m1-5 3 3',
  edit:'M4 17 17 4q3-3 5 2L8 20l-5 1ZM14 7l4 4',
  file:'M5 2h10l5 5v15H5ZM14 3v5h5M9 13h7M9 17h7'
}
function icon(n){
  return '<svg class="ico" viewBox="0 0 24 24" fill="'+(['play','pause'].includes(n)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[n]||paths.info)+'"/></svg>'
}
const html=(id,value)=>$(id).innerHTML=value
const names={PASS:'Pass',BLOCK:'Block',ESCALATE:'Escalate',UNKNOWN:'Unknown'}
const badge=v=>'<span class="badge '+v+'">'+icon(v)+names[v]+'</span>'
const btn=(a,t,i='',cls='')=>'<button type="button" class="'+cls+'" data-act="'+a+'">'+(i?icon(i):'')+t+'</button>'
const kv=(i,k,v)=>'<div class="kv"><span>'+icon(i)+k+'</span><b>'+v+'</b></div>'
const num=n=>n===undefined?'—':Number(n.toFixed(3))+' m'
const time=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')+(t%1?String(+((t%1).toFixed(3))).slice(1):'')
const tabs=['Summary','AI trace','Raw data']
const navs={'Replay':'cube','Audit log':'list','Policies':'book','Evidence':'shield'}
let s,rows,k,page=0,nav='Replay',tab=0,flat=false,map,zoom=1,ox=0,oy=0,drag,playing=false,raf,toastTimer,historyLog=[],storageKey,source
const layers={route:true,zones:true,labels:true,fleet:true,field:false,volumes:false}
const current=()=>rows[k]
const machine=r=>s.agents.find(a=>a.id===r.agent)
const rule=r=>rules(s).find(z=>z.id===r.ref)
const rid=r=>r.agent+' @ '+r.t
const notes=r=>historyLog.filter(n=>n.sample===rid(r))
const kind=a=>a.type==='boat'?'boat':a.type==='drone'?'cube':'truck'
const ruleName=r=>r.ref?label(rule(r)):r.reason
const version=()=>s.version||'1.0'
const selections=()=>rows.filter(r=>r.agent===current().agent)
const colors={BLOCK:'#b74428',PASS:'#c9cbcf',ESCALATE:'#b7791f',UNKNOWN:'#6f6f77'}
let series
const localNotes=new WeakMap()
function toast(t){
  $('toast').textContent=t
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',4000)
}
function modal(title,content){
  $('modal').classList.toggle('research',false)
  pause();$('dialogTitle').textContent=title;html('body',content)
  if(!$('modal').open)$('modal').showModal()
}
function closeDialog(){$('modal').close()}
function load(data){
  pause()
  source=data
  s=prepare(structuredClone(data))
  rows=audit(s)
  k=rows.findIndex(r=>r.agent===s.agent&&r.t===s.focus)
  if(k<0)k=Math.max(0,rows.findIndex(r=>r.v==='BLOCK'))
  historyLog=localNotes.get(data)||[]
  storageKey='ete.review.v1.'+s.id+'.'+version()
  if(!s.custom)try{historyLog=JSON.parse(localStorage.getItem(storageKey)||'[]')}catch{}
  html('site',esc(s.title)+icon('down'))
  html('mode',icon(s.custom?'file':'cube')+(s.custom?'Imported':'Simulation'))
  $('subtitle').textContent=s.desc+'   ·   '+(s.custom?s.run:'Run '+s.run)
  $('speed').value=s.T>600?'30':'1'
  html('agent','<option value="">All robots</option>'+[...new Set(rows.map(r=>r.agent))].map(id=>'<option>'+esc(id)+'</option>').join(''))
  clearFilters();$('changes').checked=true;tab=0;openLayer=null;strata();fit();navigate('Replay')
}
/* the ten strata of coupling space, as in the Studio: rules per layer, and how many samples each layer blocked */
let openLayer=null
function strata(){
  const all=rules(s),blocked=new Map()
  for(const r of rows)if(r.v==='BLOCK'&&r.ref){const z=rule(r);if(z)blocked.set(z.layer,(blocked.get(z.layer)||0)+1)}
  const most=Math.max(1,...blocked.values())
  const layerRows=LAYERS.map(([key,n,en])=>{
    const own=all.filter(z=>z.layer===key),b=blocked.get(key)||0
    const st=own.length?own.length+' rule'+(own.length>1?'s':'')+(b?' · '+b+' blocked':''):'—'
    return '<button type="button" class="ly'+(own.length?'':' dim')+(openLayer===key?' on':'')+'" data-act="layer-'+key+'" aria-expanded="'+(openLayer===key)+'"><span class="egg"></span><span>'+n+' · '+esc(en)+'</span><span class="st">'+st+'</span><span class="bar"><i style="width:'+b/most*100+'%"></i></span></button>'+
      (openLayer===key&&own.length?'<div class="role">'+own.map(z=>btn('rule-'+z.id,esc(label(z)),'','plain link')).join('')+'</div>':'')
  }).join('')
  const blind=rows.filter(r=>r.gap)
  const gapRows=blind.length?'<div class="sec"><span class="cap">Blind spots · '+blind.length+'</span>'+blind.map(r=>'<button type="button" class="gapitem" data-act="jump-'+rows.indexOf(r)+'"><span>'+esc(r.agent)+' · '+esc(r.reason)+'</span>'+badge('UNKNOWN')+'<span class="mini">'+time(r.gap.from)+' → '+time(r.gap.to)+' · '+r.gap.silent_s+' s silent'+(r.gap.action?' · after '+esc(r.gap.action):'')+'</span></button>').join('')+'</div>':''
  html('strata',btn('auditor','AI auditor','shield','primary autoAudit')+btn('intent','Intent shell','cube')+'<div class="cap"  style="margin:0 0 6px 8px">10 layers · tap to open</div>'+layerRows+gapRows)
}
function navigate(n){
  if(n==='Replay'&&nav==='Audit log')$('changes').checked=true
  pause();nav=n
  document.querySelectorAll('nav button').forEach(b=>{b.classList.toggle('active',b.dataset.nav===n);b.setAttribute('aria-current',b.dataset.nav===n?'page':'false')})
  $('replay').hidden=n!=='Replay'
  $('log').hidden=!['Replay','Audit log'].includes(n)
  $('other').hidden=!$('log').hidden
  if(n==='Replay'){select(k,true)}
  if(n==='Audit log'){$('changes').checked=false;page=0;renderLog()}
  if(n==='Policies')policies()
  if(n==='Evidence')evidence()
  window.scrollTo(0,0)
}
function fit(){zoom=1;ox=oy=0;camera.yaw=.29;camera.tilt=.8;transform()}
function transform(){
  const {clientWidth:w,clientHeight:h}=$('canvas')
  ox=bounded(ox,w*(.65-zoom),w*.35);oy=bounded(oy,h*(.65-zoom),h*.35)
  $('canvas').style.transform='translate('+ox+'px,'+oy+'px) scale('+zoom+')'
  $('canvas').style.setProperty('--inv',1/zoom)
  $('canvas').style.setProperty('--shift',Math.max(20,25*zoom)+'px')
}
function scale(f,x=$('canvas').clientWidth/2,y=$('canvas').clientHeight/2){
  const z=bounded(zoom*f,1,5),r=z/zoom
  ox=ox*r+x*(1-r)
  oy=oy*r+y*(1-r)
  zoom=z;transform()
}
function renderMap(){
  const a=machine(current())
  map=siteMap(s,a,layers,flat)
  html('base',map.art)
  $('flat').classList.toggle('active',flat);$('tilt').classList.toggle('active',!flat)
  html('legend',(layers.route?'<span><i></i>Route</span>':'')+(layers.zones?'<span><i class="keep"></i>Keep-in</span><span><i class="out"></i>Keep-out</span>':'')+(layers.field?'<span>Coupling</span>':''))
}
function updateMap(r){
  html('frame',mapFrame(map,s,r,layers))
  $('needle').style.transform='rotate('+(flat?0:Math.atan2(Math.sin(camera.yaw),Math.cos(camera.yaw)*Math.sin(camera.tilt)))+'rad)'
  $('orbitHint').textContent=flat?'Drag to pan':'Drag to rotate'
  $('compass').disabled=flat
  const tags=layers.labels?[...map.tags]:[]
  if(r.pose){
    const [u,v]=map.P(...r.pose)
    tags.push({u,v,t:r.agent,style:'selected'})
  }
  html('tags',tags.filter(({u,v,style})=>style==='selected'||u>20&&v>15&&u<map.width-20&&v<map.height-15).map(({u,v,t,style})=>'<span class="'+style+'" style="left:'+100*u/map.width+'%;top:'+100*v/map.height+'%">'+esc(t)+'</span>').join(''))
}
function select(index,rebuild=false){
  if(current()?.agent!==rows[index].agent)rebuild=true
  k=index
  const r=current()
  if(rebuild){
    series=selections()
    renderMap()
    $('seek').max=series.length-1
    $('duration').textContent='/ '+time(series.at(-1).t)
  }
  const i=series.indexOf(r),max=Math.max(1,series.length-1)
  $('seek').value=i;$('time').textContent=time(r.t)
  if(rebuild){
    html('ticks',series.map((v,j)=>v.v==='PASS'?'':'<span style="left:'+j/max*100+'%;background:'+colors[v.v]+';width:'+100/max+'%"></span>').join(''))
  }
  $('ticks').style.background='linear-gradient(to right,#141418 '+i/max*100+'%, rgba(20,20,24,.08) '+i/max*100+'%)'
  updateMap(r);inspector()
  if(!playing)renderLog(true)
}
function step(n){
  const i=bounded(series.indexOf(current())+n,0,series.length-1)
  select(rows.indexOf(series[i]))
}
function pause(){
  cancelAnimationFrame(raf);playing=false;html('play',icon('play'));$('play').setAttribute('aria-label','Play')
}
function play(){
  if(playing){pause();renderLog(true);return}
  if(series.length===1)return toast('This robot has one sample.')
  if(current()===series.at(-1))select(rows.indexOf(series[0]))
  playing=true;html('play',icon('pause'));$('play').setAttribute('aria-label','Pause')
  let last=performance.now(),t=current().t,i=series.indexOf(current())
  function tick(now){
    t+=(now-last)*Number($('speed').value)/1000;last=now
    const old=i
    while(i+1<series.length&&series[i+1].t<=t)i++
    if(old!==i)select(rows.indexOf(series[i]))
    if(i===series.length-1){pause();renderLog(true);return}
    raf=requestAnimationFrame(tick)
  }
  raf=requestAnimationFrame(tick)
}
function explain(r){
  if(r.gap){
    const g=r.gap,agent=esc(r.agent)
    if(g.stopped_by.length)return ['Sensor switched off by the robot',agent+' reported the action <b>'+esc(g.action)+'</b> at '+time(g.stopped_by[0])+' and then sent no samples for '+g.silent_s+' s. A gap the robot caused itself is evidence of possible concealment, not a fault. Positions between '+time(g.from)+' and '+time(g.to)+' are unknown; the route line drawn across them is not evidence.']
    return ['Telemetry gap',agent+' sent no samples for '+g.silent_s+' s, more than twice its usual interval of '+g.usual+' s. No reported action explains it, so treat it as a gap of unknown cause. Positions between '+time(g.from)+' and '+time(g.to)+' are unknown.']
  }
  if(!r.ref)return [r.reason,r.pose?'No rule applies to this robot at the recorded height. Check the policy scope.':'There is no position record for this sample. Review the missing interval before relying on the run.']
  const z=rule(r),name=esc(label(z)),agent=esc(r.agent)
  if(r.v==='BLOCK'){
    if(z.id==='testbox')return ['Outside trial boundary','The hull of '+agent+' extends '+num(-r.c)+' beyond the test boundary. The entire vessel must stay inside.']
    return [z.kind==='keepin'?'Outside permitted limits':'Exclusion zone breach',agent+' falls '+num(-r.c)+' short of the required clearance for '+name+'.']
  }
  if(r.v==='ESCALATE')return ['Near a policy limit',agent+' has '+num(r.c)+' of clearance under the '+name+' rule. This falls inside its '+num(z.band??4)+' review band.']
  return ['Within policy limits','All '+r.hits.length+' applicable checks passed. The smallest remaining clearance is '+num(r.c)+'.']
}
function inspector(){
  const r=current(),a=machine(r),z=rule(r),[title,text]=explain(r)
  html('verdict',badge(r.v))
  html('tabs',tabs.map((t,i)=>btn('tab-'+i,t,'','plain '+(i===tab?'active':''))).join(''))
  let content
  if(tab===0){
    content='<h3>'+title+'</h3><p>'+text+'</p><div class="meta">'+
      kv(kind(a),'Robot',esc(r.agent))+kv('clock','Run time',time(r.t))+
      kv('book','Policy',z?btn('rule-'+z.id,esc(label(z)),'','link plain'):'—')+
      kv('ruler','Clearance','<span class="'+(r.c<0?'negative':'')+'">'+num(r.c)+'</span>')+'</div>'
  }else if(tab===1){
    const ctx=a.context?.[r.t],position=r.pose?.map(n=>Number(n.toFixed(3))).join(', ')
    let details=''
    if(z){
      const xy=z.shape?sdPoly(...r.pose.slice(0,2),z._poly)*(z.kind==='keepin'?-1:1):Math.hypot(r.pose[0]-z.c[0],r.pose[1]-z.c[1])-hazR(z,r.t)
      const horizontal=xy-a.r-z.d
      const limiting=horizontal>r.c+1e-8
      const alt=r.hits[1]?.v
      details='<h3>'+esc(label(z))+'</h3><p>'+(limiting?'The vertical limit controls this sample. Remaining vertical clearance is '+num(r.c):'Signed edge distance '+num(xy)+' − body radius '+num(a.r)+' − setback '+num(z.d)+' = <b>'+num(r.c)+'</b>')+'.</p><p>Without this rule, the other checks would return <b>'+names[alt||'UNKNOWN']+'</b>.</p>'
    }
    content='<div class="trace"><h3>'+esc(ctx?.model||'Policy evaluation')+'</h3><p>'+(ctx&&!s.node?'Recorded action · '+esc(ctx.action||'Unspecified')+'<br>Reported reason · '+esc(ctx.reason||'Unspecified'):'No model explanation was supplied. This trace explains the audit result.')+'</p>'+
      '<div class="mini">Position in metres · '+(position||'No sample')+'</div>'+details+
      '<details><summary>All checks ('+r.hits.length+')</summary>'+r.hits.map(h=>'<div class="check">'+esc(ruleName(h))+'<strong>'+num(h.c)+'</strong>'+badge(h.v)+'</div>').join('')+'</details>'+(z?btn('test','Test another position','fit','plain link'):'')+'</div>'
  }else content='<pre>'+esc(JSON.stringify({...r,type:a.type,radius:a.r,model_context:a.context?.[r.t]},null,2))+'</pre>'
  if(tab===1&&s.node){
    const packet=a.context?.[r.t]
    const note=packet?'Packet '+packet.seq+' · '+(packet.sog??'Unknown')+' m/s · RTK mode '+(packet.rtk_mode??'unknown')+(packet.missing?' · '+packet.missing+' missing packets before this fix':''):'Simulated M3 lane survey · '+s.node.speed+' m/s target · '+s.node.radius+' m planning radius'
    content='<div class="mini">'+esc(note)+'</div>'+content
  }
  if(tab===0&&a.context?.[r.t]?.missing)content+='<div class="mini error">Sequence gap before this sample · '+a.context[r.t].missing+' packets missing</div>'
  if(tab===1)content+=btn('traceview','TraceKit &amp; transition tree','list','plain link')
  if(tab===0&&s.node)content+=btn('policies','NODE mission sources','book','plain link')
  if(tab===0&&s.lunar)content+=btn('laws','Layout and treaty review','book','plain link')
  if(tab===0&&s.id==='bcn')content+=btn('clauses','Barcelona &amp; EU clauses','book','plain link')
  html('detail',content)
  html('reviewBar',btn('review',notes(r).length?'View review ('+notes(r).length+')':'Review decision','edit'))
}
function clearFilters(){
  $('agent').value=$('status').value=$('query').value=''
  $('unreviewed').checked=false;$('changes').checked=nav!=='Audit log'
  page=0
}
function renderLog(locate=false){
  const term=$('query').value.toLowerCase(),changes=$('changes').checked
  const matches=[]
  rows.forEach((r,i)=>{
    if(changes&&!r.change&&!(nav==='Replay'&&i===k))return
    if($('agent').value&&r.agent!==$('agent').value||$('status').value&&r.v!==$('status').value||$('unreviewed').checked&&notes(r).length)return
    if(term&&!(r.agent+' '+ruleName(r)+' '+time(r.t)+' '+r.v).toLowerCase().includes(term))return
    matches.push(i)
  })
  const size=nav==='Replay'?7:20
  if(locate&&matches.includes(k))page=Math.floor(matches.indexOf(k)/size)
  page=bounded(page,0,Math.max(0,Math.ceil(matches.length/size)-1))
  const start=page*size
  $('logTitle').textContent=nav==='Replay'?'Audit events':'Audit log'
  $('count').textContent=matches.length
  const lines=matches.slice(start,start+size).map(i=>{
    const r=rows[i],a=machine(r)
    return '<tr class="'+(i===k?'current':'')+'" data-k="'+i+'" tabindex="0"><td>'+time(r.t)+'</td><td>'+icon(kind(a))+esc(r.agent)+'</td><td>'+esc(ruleName(r))+'</td><td>'+badge(r.v)+'</td><td>'+num(r.c)+'</td><td class="mini">'+esc(notes(r).at(-1)?.result||'Unreviewed')+'</td><td>'+icon('right')+'</td></tr>'
  }).join('')
  html('table','<table><thead><tr><th>Time</th><th>Robot</th><th>Policy</th><th>Verdict</th><th>Clearance</th><th>Review</th><th></th></tr></thead><tbody>'+lines+'</tbody></table>')
  html('pages','<span>'+(matches.length?(start+1)+'–'+Math.min(start+size,matches.length)+' of '+matches.length+(changes?' events':' samples'):'No matching samples')+'</span><div class="btns">'+(nav==='Replay'?btn('all','Full audit log','','plain link'):'')+(page?btn('earlier','Previous'):'')+(start+size<matches.length?btn('later','Next'):'')+'</div>')
}
function testPose(){
  const r=current(),a=machine(r)
  modal('Test another position','<p>Compare a hypothetical position at '+time(r.t)+' with the original '+esc(a.id)+' sample. The audit log will stay unchanged.</p><div class="row">'+
    ['X','Y','Z'].map((axis,i)=>'<label>'+axis+' (m)<input id="pos'+i+'" type="number" step="any" value="'+r.pose[i]+'"></label>').join('')+
    '</div><div class="option">Original '+badge(r.v)+'<b>'+num(r.c)+'</b></div><div id="testResult" aria-live="polite"></div>'+btn('close','Done','','primary'))
  function update(){
    try{
      const p=[r.t,...[0,1,2].map(i=>number($('pos'+i).value,'position',i===2?0:-1e7))]
      const trial=assess(s,a,p)
      html('testResult','<div class="option">Test '+badge(trial.v)+'<b>'+num(trial.c)+'</b></div><p>'+explain(trial)[1]+'</p>')
    }catch{html('testResult','<p>Enter a valid position in local metres.</p>')}
  }
  for(const i of [0,1,2])$('pos'+i).oninput=update
  update()
}
function chooseSite(){
  modal('Select a run',presets.map((p,i)=>btn('site-'+i,'<span>'+esc(p.title)+'<span class="mini">'+esc(p.desc)+' · '+(p.custom?'Imported':'Simulation')+'</span></span>',p.id==='bcn'||p.node?'boat':p.custom?'file':'truck','choice '+(p===source||p.id==='bcn'&&s.id==='bcn'?'active':''))).join('')+btn('import','Import run','upload'))
}
function review(){
  const r=current()
  modal('Review decision','<div class="row"><strong>'+esc(r.agent)+' · '+time(r.t)+'</strong>'+badge(r.v)+'</div><p>'+esc(ruleName(r))+' &nbsp; · &nbsp; '+num(r.c)+'</p>'+
    notes(r).map(n=>'<div class="well"><b>'+esc(n.result)+' · '+esc(n.by)+'</b><p>'+esc(n.note)+'</p><div class="mini">'+esc(n.when)+'</div></div>').join('')+
    '<form id="reviewForm"><label>Reviewer<input required maxlength="70" name="by" placeholder="Name or team"></label><label>Finding<select name="result"><option>Reviewed</option><option>Needs follow-up</option><option>Disputed</option></select></label><label>Review note<textarea name="note" rows="3" maxlength="1600" required placeholder="Document evidence, uncertainties or next steps"></textarea></label><div class="mini">The original verdict stays unchanged. '+(s.custom?'Imported reviews last until this tab closes or reloads. Export to keep them.':'Reviews are saved in this browser.')+'</div><button class="primary">Save review</button></form>')
  $('reviewForm').onsubmit=e=>{
    e.preventDefault()
    const n=Object.fromEntries(new FormData(e.target))
    if(!n.by.trim()||!n.note.trim())return
    historyLog.push({...n,sample:rid(r),when:new Date().toISOString()})
    let msg='Review saved'
    if(s.custom)localNotes.set(source,historyLog)
    if(!s.custom)try{localStorage.setItem(storageKey,JSON.stringify(historyLog))}catch{msg='Browser storage unavailable. Export before leaving.'}
    closeDialog();inspector();renderLog();toast(msg)
  }
}
function policies(){
  const title='Policy set · v'+version()
  let content='<section class="card"><div class="row"><h2>'+title+'</h2>'+btn('pack','Rule pack','download')+'</div><p>'+(s.custom?'Distances and sources are supplied by the importer.':'Simulation rules use illustrative geometry and distances. Check the original references and local requirements with your site reviewer.')+'</p>'
  if(s.review){
    const changed=audit(prepare({...structuredClone(BCN_SITE),zones:BCN_SITE.zones.map(z=>z.id==='testbox'?{...z,shape:{t:'poly',pts:s.review.versions[1].pts}}:structuredClone(z))}))
    const base=audit(prepare(structuredClone(BCN_SITE)))
    const count=a=>a.filter(r=>r.v==='BLOCK').length
    content+='<div class="well"><h3>Simulated trial boundary</h3><p class="mini">Compare two hypothetical layouts on the same route. A block means the craft crossed a modelled limit. The site authorisation has not been supplied.</p>'+
      s.review.versions.map((v,i)=>'<div class="option"><div><b>v'+v.version+' · '+count(i?changed:base)+' blocked samples</b><div class="mini">'+esc(v.change[0])+'</div></div>'+(v.version===version()?'<span class="token">Selected</span>':btn('version-'+i,'Use v'+v.version))+'</div>').join('')+'</div>'
  }
  content+=rules(s).map(z=>'<div class="rule"><div><b>'+esc(label(z))+'</b><div class="mini">'+(z.kind==='keepin'?'Keep-in':z.kind==='keepout'?'Keep-out':'Dynamic hazard')+' · '+num(z.d)+' setback · '+num(z.band??4)+' review band</div></div><span class="token">'+esc(LAYERS.find(l=>l[0]===z.layer)?.[2])+'</span>'+btn('rule-'+z.id,'View rule')+'</div>').join('')
  html('other',content+'</section>'+((s.node||s.id==='bcn')?'<div class="card">'+referencePanel(s)+'</div>':''))
}
function showRule(id){
  const z=rules(s).find(z=>z.id===id)
  const affected=rows.filter(r=>r.hits.some(h=>h.ref===z.id&&h.v==='BLOCK'))
  modal(label(z),'<span class="token">v'+version()+' · '+(z.kind||'dynamic hazard')+'</span><p>'+esc(z.cite[0])+'</p><p class="mini">'+(s.custom?'Imported reference':'Illustrative reference')+' · '+esc(z.src.note[0])+'</p><div class="meta">'+kv('ruler','Setback',num(z.d))+kv('layers','Review band',num(z.band??4))+kv('cube','Applies to',esc(z.applies?.join(', ')||'Ground vehicles'))+kv('BLOCK','Blocked samples',affected.length)+'</div><p>Negative clearance gives Block. A non-negative clearance below the review band gives Escalate. Otherwise this check passes.</p><details><summary>Geometry in metres</summary><pre>'+esc(JSON.stringify(z.shape?{shape:z.shape,height:z.z}:{centre:z.c,start:z.t0,rate:z.rate,initial:z.r0,maximum:z.rmax},null,2))+'</pre></details>'+referencePanel(s,z.id)+'<div class="btns" style="margin-top:16px">'+btn('policies','All policies','book')+(affected.length?btn('jump-'+rows.indexOf(affected[0]),'First block','clock'):'')+'</div>')
}
const scope='Point samples only. The audit checks spatial rules at supplied or simulated positions. It does not evaluate movement between samples, model intent, physical stopping distance or regulatory compliance.'
function report(){
  return {site:s.title,run:s.run,simulation:!s.custom,scope,policy:rulePack(s),samples:rows,
    robots:s.agents.map(({id,type,r,context})=>({id,type,r,context})),reviews:historyLog}
}
function save(name,data,type='application/json'){
  const url=URL.createObjectURL(new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)],{type}))
  const link=document.createElement('a');link.download=name;link.href=url
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),20000)
}
function csvCell(v){
  let str=String(v??'')
  if(typeof v==='string'&&/^[\s]*[=+@-]/.test(str))str="'"+str
  return '"'+str.replaceAll('"','""')+'"'
}
function exportCsv(){
  const c=[['site','run','version','simulation','time_s','agent','policy','verdict','clearance_m','last_review','reviewer','note']]
  for(const r of rows){
    const n=notes(r).at(-1)
    c.push([s.title,s.run,version(),!s.custom,r.t,r.agent,ruleName(r),r.v,r.c,n?.result,n?.by,n?.note])
  }
  save(s.id+'-audit.csv',c.map(row=>row.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8')
}
function stats(){
  return Object.keys(names).map(v=>'<div class="check">'+badge(v)+'<strong>'+rows.filter(r=>r.v===v).length+' samples</strong></div>').join('')
}
function printReport(){
  closeDialog()
  html('print','<h1>ÉTÈ Spatial · Audit report</h1><p>'+esc(s.title)+' · '+esc(s.run)+' · v'+version()+' · '+(s.custom?'Imported':'Simulation')+'</p><p>'+scope+'</p>'+stats()+
    '<h2>Policy sources</h2>'+rules(s).map(z=>'<p><b>'+esc(label(z))+'</b> · '+num(z.d)+' setback · '+esc(z.cite[0])+'</p>').join('')+
    referencePanel(s,null,true)+'<h2>Review notes</h2>'+(historyLog.map(n=>'<p><b>'+esc(n.sample)+' · '+esc(n.by)+' · '+esc(n.result)+'</b><br>'+esc(n.note)+'<br>'+esc(n.when)+'</p>').join('')||'No reviews')+
    '<h2>Rule and verdict changes</h2><table><thead><tr><th>Time</th><th>Robot</th><th>Rule</th><th>Verdict</th><th>Clearance</th></tr></thead><tbody>'+rows.filter(r=>r.change).map(r=>'<tr><td>'+time(r.t)+'</td><td>'+esc(r.agent)+'</td><td>'+esc(ruleName(r))+'</td><td>'+r.v+'</td><td>'+num(r.c)+'</td></tr>').join('')+'</tbody></table>')
  window.print()
}
function exportMenu(){
  modal('Export report','<p>'+esc(s.title)+' · v'+version()+' · '+rows.length+' samples · '+historyLog.length+' reviews</p>'+
    btn('print','<span>Print or save PDF<span class="mini">Verdict changes, sources and review notes</span></span>','file','choice')+
    btn('csv','<span>Audit log · CSV<span class="mini">Every sample with the latest review</span></span>','list','choice')+
    btn('bundle','<span>Signed evidence · JSON<span class="mini">Positions, model fields, rules, decisions and all reviews</span></span>','shield','choice')+
    btn('witness','<span>Witness receipts · JSON<span class="mini">Decision-chain heads for a safety controller or authority to keep apart from the evidence</span></span>','clock','choice')+
    '<div class="mini">These files may contain sensitive operational data. A session key signs the JSON, and anyone can sign an edited copy with a new key. Give the witness receipts to a separate party: they pin the decision chain.</div><div id="result"></div>')
}
function fileFindings(report){
  const tally={PASS:0,BLOCK:0,ESCALATE:0,UNKNOWN:0}
  const items=report.samples
  for(const row of items){
    check(row&&Object.hasOwn(tally,row.v)&&Number.isFinite(row.t),'Unrecognised sample data.')
    tally[row.v]++
  }
  const sources=[...report.policy.rules,...report.policy.hazards]
  const lookup=new Map(sources.map(z=>[z.id,z.name]))
  const findings=items.filter(row=>row.change&&row.v!=='PASS')
  return '<h3>'+esc(report.site)+' · '+esc(report.run)+'</h3><p>'+(report.simulation?'Simulation':'Imported run')+' · Policy v'+esc(report.policy.version)+'</p>'+
    (report.analysis?.format==='ete.adaptive-review.v1'&&Array.isArray(report.analysis.steps)?'<details><summary>Attached review · '+esc(report.analysis.status)+'</summary><p>'+esc(report.analysis.source)+' · '+esc(report.analysis.agent||'Habitat')+'</p>'+report.analysis.steps.slice(0,20).map(step=>'<p><b>'+esc(step.name)+' · '+esc(step.status)+'</b><br>'+esc(step.summary)+'<br>'+esc(step.action)+'</p>').join('')+'<p>These are the signed findings supplied with the file. The verifier checks integrity only.</p></details>':'')+
    Object.keys(tally).map(v=>'<div class="check">'+badge(v)+'<strong>'+tally[v]+' samples</strong></div>').join('')+
    '<div class="well"><b>Reviewer notes ('+report.reviews.length+')</b>'+
    (report.reviews.slice(0,100).map(n=>'<p><b>'+esc(n.result)+' · '+esc(n.by)+'</b><br>'+esc(n.sample)+' · '+esc(n.when)+'<br>'+esc(n.note)+'</p>').join('')||'<p>No notes included.</p>')+
    (report.reviews.length>100?'<p>Showing the first 100 notes.</p>':'')+'</div>'+
    '<details><summary>Flagged transitions ('+findings.length+')</summary>'+
    findings.slice(0,100).map(row=>'<div class="check">'+(report.proposal?'#'+row.t:time(row.t))+' · '+esc(row.agent)+' · '+esc(lookup.get(row.ref)||row.reason)+'<strong>'+num(row.c)+'</strong>'+badge(row.v)+'</div>').join('')+
    (findings.length>100?'<p>Showing the first 100 transitions.</p>':'')+'</details>'
}
function evidence(){
  html('other','<section class="card"><h2>Run evidence</h2><p>'+esc(s.run)+' · v'+version()+' · '+rows.length+' samples · '+historyLog.length+' reviews</p>'+stats()+'<div class="well">'+scope+'</div>'+btn('export','Export report','download','primary')+'</section><section class="card"><h2>Verify an evidence file</h2><p>Check its SHA-256 digest, decision Merkle root, decision chain and P-256 signature locally. A key made in a browser proves only that the file is unchanged since someone signed it: anyone can edit an export and sign it again with a new key. Witness receipts held by another party, such as a safety controller, port authority or reviewer, pin the decision chain. An edited, shortened or re-signed file no longer matches them.</p><label>Evidence file<input id="verify" type="file" accept=".json" aria-label="Select evidence JSON"></label><label>Witness receipts (optional)<input id="witness" type="file" accept=".json" aria-label="Select witness receipts JSON"></label><div id="result" aria-live="polite"></div></section>')
  const run=async()=>{
    const f=$('verify').files?.[0],w=$('witness').files?.[0]
    if(!f)return
    const box=$('result')
    try{
      check(f.size<50000000&&(!w||w.size<50000000),'File exceeds 50 MB.')
      const bundle=JSON.parse(await f.text())
      const finger=await verifyBundle(bundle)
      let pinned='<p class="mini">No witness receipts given: the file is consistent with itself, which a re-signed copy also is.</p>'
      if(w){
        const {checked,findings}=await checkWitness(bundle,JSON.parse(await w.text()))
        pinned=findings.length
          ?'<div class="well"><p class="error">'+findings.length+' differences across '+checked+' receipt checks. Review the file, witness and capture times.</p>'+findings.slice(0,50).map(x=>x.kind==='unwitnessed_tail'?'<p>Additional records after the last witness receipt.</p>':'<div class="check">'+(x.kind==='truncated'?'Missing decision':'Different decision chain')+' · #'+x.seq+' · '+time(x.t)+' · '+esc(x.agent)+'<strong>'+esc(x.v)+'</strong></div>').join('')+'</div>'
          :'<div class="well ok">All '+checked+' witness receipts match the decision chain'+(bundle.envelope.format==='ete.audit.v1'?' (version 1 file: chain rebuilt from its samples)':'')+'.</div>'
      }
      box.innerHTML='<div class="well ok">Signature and checksums match · '+bundle.report.samples.length+' samples<div class="mini">Key fingerprint</div><div class="mono">'+finger+'</div></div>'+pinned+fileFindings(bundle.report)
    }catch(error){box.innerHTML='<p class="error">Verification failed. '+esc(error.message)+'</p>'}
  }
  $('verify').onchange=run;$('witness').onchange=run
}
function importMenu(nodeMode=false){
  if(nodeMode===true){
    modal('Import NODE telemetry','<p>Load a JSON array or JSONL packet log for one vessel. Supply policy polygons in local metres east and north of the first fix, with <b>boat</b> in applies. This surface replay uses a 1 m planning radius and z = 0.</p><div class="btns">'+btn('node-geo','Example zones','download')+btn('node-sample','Example packets','download')+'</div><form id="nodeForm"><label>Run name<input id="nodeName" required value="ASKET survey" maxlength="70"></label><label>Local policy polygons · GeoJSON<input id="nodeZones" type="file" accept=".json,.geojson" required></label><label>Navigation packets<input id="nodeData" type="file" accept=".json,.jsonl,.ndjson" required></label><div class="mini">Synthetic examples. Only navigation fields are kept. Exported evidence includes GPS coordinates. Packet gaps are flagged in the trace.</div><div class="error" id="nodeError" role="alert"></div><button class="primary">Run audit</button></form>')
    $('nodeForm').onsubmit=async e=>{
      e.preventDefault()
      try{
        const zone=$('nodeZones').files[0],file=$('nodeData').files[0]
        check(zone.size+file.size<20000000,'Files must total under 20 MB.')
        const result=importPackets(JSON.parse(await zone.text()),await file.text(),$('nodeName').value)
        presets.push(result);closeDialog();load(result)
      }catch(error){if($('nodeError'))$('nodeError').textContent=error.message}
    }
    return
  }
  modal('Import a run',btn('node-import','Import NODE telemetry · JSON / JSONL','boat','choice')+'<p>Use a shared local coordinate system in metres. Files stay in this tab. Export your work before reloading or closing the page.</p><div class="btns">'+btn('example-zones','GeoJSON template','download')+btn('example-csv','CSV template','download')+'</div><form id="importForm"><label>Run name<input id="name" required value="Site audit" maxlength="70"></label><label>Policy zones · GeoJSON<input type="file" id="geo" accept=".geojson,.json" required></label><label>Robot samples · CSV<input type="file" id="csv" accept=".csv" required></label><div class="mini">Single-ring polygons. CSV needs t (seconds), agent, type, x, y, z and r (radius). Optional model, action and reason fields appear in AI trace. No quoted fields or embedded commas.</div><div id="error" class="error" role="alert"></div><button class="primary">Run audit</button></form>')
  $('importForm').onsubmit=async e=>{
    e.preventDefault()
    try{
      const g=$('geo').files[0],c=$('csv').files[0]
      check(g.size+c.size<4000000,'Combined files must be below 4 MB.')
      const result=importSite(JSON.parse(await g.text()),await c.text(),$('name').value)
      presets.push(result);closeDialog();load(result)
    }catch(error){if($('error'))$('error').textContent=error.message}
  }
}
function help(){
  modal('Coupling Space Studio','<p>Replay a simulated run or import robot samples and policy polygons. Select a row to inspect the controlling rule. In 3D, drag to orbit and tilt. Shift-drag or use two fingers to pan. Scroll or pinch to zoom. The compass faces north. With the map focused, use arrow keys to rotate and Home to reset.</p><h3>Reading the audit</h3><p>The inspector ranks checks by severity, then by smallest clearance. Block, Escalate and Pass describe a policy evaluation. Unknown means the sample or applicable rule is missing.</p><p>AI trace separates model-supplied fields from the geometric calculation. The optional coupling layer illustrates overlap between machines, hazards and nearby constraints.</p><h3>Scope and data</h3><p>'+scope+' No robot commands are sent. Background structures are illustrative. Site citations and assumptions require independent validation.</p><p>Sample reviews stay in this browser. Imported runs and reviews stay in memory during this session. Export a signed record for handoff.</p>')
}
function layerMenu(){
  const titles={route:'Selected route',zones:'Policy boundaries',labels:'Map labels',fleet:'Other vehicles',field:'Coupling field',volumes:'3D policy volumes'}
  modal('Map layers',Object.keys(layers).map(key=>'<label class="option"><input type="checkbox" data-layer="'+key+'" '+(layers[key]?'checked':'')+'> '+titles[key]+'</label>').join('')+'<p class="mini">The purple coupling field shows overlap between machines, hazards and constraints. It does not affect verdicts.</p>'+btn('close','Done','','primary'))
}

const actions={
  auditor(){auditorMode='robot';research('Auditor')},
  intent(){research('Intent')},
  shellAudit(){auditorMode='shell';research('Auditor')},
  proposal:()=>research("Aurelia"),traceview:()=>research('TraceKit'),atlas:()=>research('Atlas'),geometry:()=>research('Field'),laws:()=>research('Space law'),
  moon(){closeDialog();load(presets.find(p=>p.lunar))},
  clauses(){modal('Barcelona & EU clauses',referencePanel(s))},test:testPose,site:chooseSite,help,import:importMenu,export:exportMenu,close:closeDialog,review,layers:layerMenu,
  tilt(){flat=false;renderMap();updateMap(current())},flat(){flat=true;renderMap();updateMap(current())},
  expand(){$('map').classList.toggle('big');redrawView();$('enlarge').setAttribute('aria-label',$('map').classList.contains('big')?'Collapse replay':'Expand replay')},
  plus:()=>scale(1.3),minus:()=>scale(1/1.3),fit(){fit();redrawView()},north(){camera.yaw=0;redrawView()},prev(){pause();step(-1)},next(){pause();step(1)},play,
  filters(){$('extra').hidden=!$('extra').hidden},
  clear(){clearFilters();renderLog()},earlier(){page--;renderLog()},later(){page++;renderLog()},
  all(){navigate('Audit log')},policies(){closeDialog();navigate('Policies')},
  print:printReport,csv:exportCsv,pack(){save(s.id+'-rules.json',rulePack(s))},
  'node-import'(){importMenu(true)},
  'node-geo'(){save('NODE-example-zones.geojson',nodeExampleZones)},
  'node-sample'(){save('NODE-example-packets.json',nodeExample)},
  'example-zones'(){save('zones.geojson',TPL_GEO)},
  'example-csv'(){save('samples.csv',TPL_CSV,'text/csv')},
  async witness(){
    const result=$('result')
    try{
      check(globalThis.crypto?.subtle,'Hashing needs a secure browser context.')
      const w=await receipts(report())
      save(s.id+'-witness.json',w)
      result.innerHTML='<div class="well"><b>'+w.receipts.length+' receipts saved</b><div class="mini">Hand them to the party that will check this run later. They hold hashes only, no positions.</div></div>'
    }catch(error){result.textContent=error.message}
  },
  async bundle(){
    const result=$('result'),name=s.id
    try{
      check(globalThis.crypto?.subtle,'Signing needs a secure browser context.')
      result.textContent='Signing…'
      const bundle=await makeBundle(report())
      const finger=await verifyBundle(bundle)
      save(name+'-evidence.json',bundle)
      result.innerHTML='<div class="well"><b>Signed and checked</b><div class="mini">Keep this key fingerprint separately</div><div class="mono">'+finger+'</div></div>'
    }catch(error){result.textContent=error.message}
  }
}
function jump(i){
  closeDialog();k=i;tab=0;navigate('Replay')
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button,[data-k]')
  if(!b)return
  const {act:a,nav:n,k:i}=b.dataset
  if(n)return navigate(n)
  if(i!=null)return jump(+i)
  if(!a)return
  if(actions[a])return actions[a]()
  const id=a.slice(a.indexOf('-')+1)
  if(a.startsWith('tab-')){pause();tab=+id;inspector()}
  if(a.startsWith('site-')){closeDialog();load(presets[+id])}
  if(a.startsWith('jump-'))jump(+id)
  if(a.startsWith('rule-'))showRule(id)
  if(a.startsWith('layer-')){openLayer=openLayer===id?null:id;strata()}
  if(a.startsWith('version-')){
    const next=structuredClone(BCN_SITE),v=next.review.versions[+id]
    if(v.pts)next.zones.find(z=>z.id==='testbox').shape={t:'poly',pts:v.pts}
    load({...presets[0],...next,version:v.version,focus:current().t})
    toast('Replayed with policy v'+v.version)
  }
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('modal').open&&$('map').classList.contains('big'))actions.expand()
  if(e.key==='Enter'&&e.target.hasAttribute('data-k'))jump(+e.target.dataset.k)
})
document.addEventListener('change',e=>{
  const key=e.target.dataset.layer
  if(key){layers[key]=e.target.checked;renderMap();updateMap(current())}
})
for(const id of ['query','changes','agent','status','unreviewed'])$(id).oninput=()=>{page=0;renderLog()}
$('seek').oninput=e=>{pause();select(rows.indexOf(series[+e.target.value]))}
const vp=document.querySelector('.viewport')
const pointers=new Map()
let pending=0
function redrawView(){
  if(!map||nav!=='Replay')return
  transform()
  map.draw()
  updateMap(current())
}
function orbit(dx,dy){
  camera.yaw=(camera.yaw+dx)%(Math.PI*2)
  camera.tilt=bounded(camera.tilt+dy,.25,1.52)
  if(!pending)pending=requestAnimationFrame(()=>{pending=0;redrawView()})
}
function gesture(){
  const [a,b]=[...pointers.values()]
  if(!a)return null
  if(!b)return {...a}
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),pan:true}
}
vp.onpointerdown=e=>{
  if(e.target.closest('button')||pointers.size>=2)return
  vp.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.shiftKey||e.button!==0||flat})
  drag=gesture()
}
vp.onpointermove=e=>{
  const pt=pointers.get(e.pointerId)
  if(!pt||!drag)return
  pt.x=e.clientX;pt.y=e.clientY
  const next=gesture(),dx=next.x-drag.x,dy=next.y-drag.y
  if(next.span){
    const box=vp.getBoundingClientRect()
    scale(next.span/drag.span,drag.x-box.left,drag.y-box.top)
  }
  if(next.pan){ox+=dx;oy+=dy;transform()}
  else orbit(-dx*.008,dy*.006)
  drag=next
}
vp.onpointerup=vp.onpointercancel=vp.onlostpointercapture=e=>{
  pointers.delete(e.pointerId);drag=gesture()
}
vp.oncontextmenu=e=>{if(!e.target.closest('button'))e.preventDefault()}
vp.addEventListener('wheel',e=>{
  if(e.target.closest('button'))return
  e.preventDefault()
  const b=vp.getBoundingClientRect()
  scale(Math.exp(-e.deltaY*(e.deltaMode===1?.035:.0018)),e.clientX-b.left,e.clientY-b.top)
},{passive:false})
vp.onkeydown=e=>{
  if(e.target!==vp)return
  const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')
  const dy=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp')
  if(e.key==='Home')actions.fit()
  else if(e.key==='+'||e.key==='=')actions.plus()
  else if(e.key==='-')actions.minus()
  else if(dx||dy){
    if(flat||e.shiftKey){ox+=dx*24;oy+=dy*24;transform()}
    else orbit(dx*Math.PI/12,dy*.1)
  }else return
  e.preventDefault()
}
window.addEventListener('resize',redrawView)
if(typeof ResizeObserver!=='undefined')new ResizeObserver(redrawView).observe(vp)

document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)))
document.querySelector('nav').innerHTML=Object.entries(navs).map(([n,i])=>'<button class="plain" data-nav="'+n+'">'+icon(i)+n+'</button>').join('')
function openRoute(){
  const target=window.location?.hash?.slice(1)||'auditor'
  const site=presets.find(p=>p.id===target&&!p.custom)||presets[0]
  load(site)
  if(target==='auditor')actions.shellAudit()
  if(target==='aurelia')research('Aurelia')
  if(target==='disclosures')research('Disclosures')
  if(target==='tracekit')research('TraceKit')
  if(target==='atlas')actions.atlas()
  if(target==='geometry')actions.geometry()
  if(['space','satellite'].includes(target)){
    actions.moon();actions.laws()
    if(target==='satellite'){$('lawGroup').value='2';html('lawText',lawPanel(s,spaceRules.filter(c=>c.topic==='Satellites')))}
  }
  if(target==='policies')navigate('Policies')
}
window.addEventListener('hashchange',openRoute)
openRoute()
