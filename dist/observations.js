// Public, dated observations. Grouping and angles are editorial choices.
const publicSources={
 itu:['ITU · Global Connectivity Report 2025','https://www.itu.int/itu-d/reports/statistics/2025/11/17/gcr-2025-chapter-3/'],
 repair:['ITU · Submarine cable resilience','https://www.itu.int/en/mediacentre/backgrounders/Pages/submarine-cable-resilience.aspx'],
 cargo:['Port de Barcelona · 2025 annual report','https://www.portdebarcelona.cat/sites/default/files/content/file/2026/10/07/98/port_2025_en.pdf#page=75'],
 base:['Port de Barcelona · 2023 baseline','https://www.portdebarcelona.cat/sites/default/files/content/file/2024/04/15/98/portbcntrafic_202403_en.pdf#page=4'],
 shore:['Port de Barcelona · Nexigen','https://www.portdebarcelona.cat/en/sustainability/environmental-sustainability/energy-transition/electrical-supply-ships'],
 g1:['NVIDIA · G1 Factory Benchmark · Apache 2.0','https://huggingface.co/datasets/nvidia/G1-Factory-Benchmark'],
 bmw:['BMW Group · Spartanburg pilot','https://www.bmwgroup.com/en/news/general/2026/humanoid-robot-in-leipzig.html'],
 ifr:['IFR · World Robotics 2025','https://ifr.org/img/worldrobotics/Executive_Summary_WR_2025_Industrial_Robots.pdf#page=4'],
 node:['NODE Engineering Club · Nav2 · '+NODE_REV.slice(0,8),nodeSources.nav2+'#L54'],
 mission:['NODE Engineering Club · mission draft v0.2',nodeSources.mission]
}
const topics=[
 ['Subsea','Global telecom systems',[
  ['Extent','1.4 million km','ITU reported over 500 operational systems carrying over 99% of international data flows in 2025.','itu'],
  ['Build','Nearly 200,000 km','Estimated new submarine cable installed worldwide in 2024. The total includes no route information here.','repair'],
  ['Repairs','Over 170','Repairs reported globally in 2025. A repair count alone gives no local failure rate or cause.','repair']]],
 ['Port','Barcelona',[
  ['Cargo','3,726,624 TEU','2025 container volume. TEU counts twenty-foot equivalent units.','cargo'],
  ['Baseline','3,280,140 TEU','2023 full-year volume in the March 2024 statistical report.','base'],
  ['Power','3,000 m','Medium-voltage cable installed for shore power at BEST. This is electricity distribution, separate from telecoms.','shore']]],
 ['Humanoid','Factory automation',[
  ['G1','43 state channels','Simulated benchmark. The preview also lists 43 action values per frame.','g1'],
  ['Handling','Over 90,000 components','BMW reports parts moved during its 2025 Figure AI pilot at Spartanburg.','bmw'],
  ['Activity','About 1.2 million steps','BMW also reports about 1,250 hours in that pilot. Steps include activity beyond parts handling.','bmw']]],
 ['Robotics','Industrial robots worldwide',[
  ['Stock','4,663,698 units','IFR estimate of industrial robots operating in 2024.','ifr'],
  ['Installs','542,076 units','Annual installations for 2024. Retirements prevent direct conversion of installations to stock growth.','ifr'],
  ['Prior','541,302 units','Annual installations for 2023. The global category covers many designs.','ifr']]],
 ['Marine','NODE · ASKET 2.0',[
  ['Control',nodeSources.controllerHz+' Hz','Controller frequency in the pinned Nav2 configuration. Actual timing requires telemetry.','node'],
  ['Radius',nodeSources.radius+' m','Costmap radius for planning. Confirm physical dimensions separately.','node'],
  ['Survey','10–40 m','Proposed lane spacing for the survey. Site geometry in replay is illustrative.','mission']]]
]
const portSeries=[3280140,3889089,3726624],robotSeries=[541302,542076]
// Derived numeric excerpt only, episode 0, frames 0–9, teleop.navigate_command[0].
const commandSeries=[0,0,0,0,0,0.09364604949951172,0.3194677531719208,0.4422589838504791,0.4843287467956543,0.49490341544151306]
const pct=(x,y)=>(100*(y-x)/x).toFixed(2)+'%'
const titles=['Auditor','Intent','Atlas','TraceKit','Field','Tether','Motion','Space law','Pilots','Disclosures','Aurelia']
let labTab='Atlas',degree=1.1,choice=2,comparison=5,focusNode=0
function research(tab){
  labTab=tab
  modal('Physical AI · Research studio','<div class="labNav">'+titles.map((n,i)=>'<button data-study="'+i+'" aria-pressed="'+(tab===n)+'">'+n+'</button>').join('')+'</div><div id="labMain"></div>')
  $('modal').classList.toggle('research',true)
  $('modal').scrollTop=0
  if(tab==='Auditor')auditorView()
  else if(tab==='Intent')intentView()
  else if(tab==='Atlas')atlas()
  else if(tab==='TraceKit')traceLens()
  else if(tab==='Space law')lawView()
  else if(tab==='Disclosures')disclosureView()
  else if(tab==='Aurelia')proposalView()
  else if(tab==='Pilots')pilots()
  else geometry(tab)
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-study],[data-point]')
  if(!b)return
  if(b.dataset.study!=null)research(titles[+b.dataset.study])
  else{choice=+b.dataset.point;atlas()}
})
function dial(id,label,min,max,step,v){
  return '<label>'+label+' <output id="'+id+'Val">'+v+'</output><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"></label>'
}
function options(list,index){
  return list.map((n,i)=>'<option value="'+i+'" '+(index===i?'selected':'')+'>'+esc(n)+'</option>').join('')
}
function graphPoints(scale){
  const nodes=[{x:0,y:0,name:'Physical AI',parent:-1,group:-1}]
  function point(name,group,parent,angle,depth,record){
    const r=Math.tanh(depth*scale/2)
    nodes.push({x:r*Math.cos(angle),y:r*Math.sin(angle),name,group,parent,record})
  }
  topics.forEach(([name,,records],g)=>{
    const a=2*Math.PI*g/topics.length-Math.PI/2,p=nodes.length
    point(name,g,0,a,1)
    records.forEach((v,i)=>point(v[0],g,p,a+(i-1)*.39,2,v))
  })
  return nodes
}
function hyp(a,b){
  const q=p=>1-p.x*p.x-p.y*p.y
  return Math.acosh(1+2*((a.x-b.x)**2+(a.y-b.y)**2)/(q(a)*q(b)))
}
// Complex disk isometry (z-a)/(1-conj(a)z). Sample a radial segment in the translated disk.
function centerDisk(p,a){
  const u=p.x-a.x,v=p.y-a.y,c=1-a.x*p.x-a.y*p.y,d=a.y*p.x-a.x*p.y
  return {x:(u*c+v*d)/(c*c+d*d),y:(v*c-u*d)/(c*c+d*d)}
}
function diskGraph(nodes){
  const pos=nodes.map(p=>centerDisk(p,nodes[focusNode]))
  const xy=p=>[260+237*p.x,260+237*p.y]
  let paths='',marks=''
  pos.forEach((p,i)=>{
    const item=nodes[i],sel=i===choice,col=sel?'#fcaa62':i===comparison?'#eada82':'#89dfd2'
    if(i){
      const a=pos[item.parent],q=centerDisk(p,a)
      const curve=Array.from({length:31},(_,j)=>xy(centerDisk({x:q.x*j/30,y:q.y*j/30},{x:-a.x,y:-a.y})))
      paths+='<polyline points="'+curve.join(' ')+'" fill="none" stroke="'+col+'" opacity=".65" stroke-width="'+(sel?3:1.4)+'"/>'
    }
    const [x,y]=xy(p)
    marks+='<g data-point="'+i+'"><title>'+item.name+'</title><circle cx="'+x+'" cy="'+y+'" r="'+(sel?9:item.record?5:7)+'" fill="'+col+'"/><circle cx="'+x+'" cy="'+y+'" r="13" fill="transparent"/>'
    if(!focusNode||sel||!i||i===comparison||item.parent===focusNode)marks+='<text x="'+bounded(x,42,478)+'" y="'+(y+(p.y<-.68?20:-13))+'" text-anchor="middle" fill="#fff">'+item.name+'</text>'
    marks+='</g>'
  })
  return '<svg viewBox="0 0 520 520" class="disk" role="img" aria-label="Poincaré disk of five infrastructure topics and their observations"><circle cx="260" cy="260" r="237" fill="#142e3d" stroke="#799ca8"/>'+paths+marks+'</svg>'
}
function trend(values,labels){
  const hi=Math.max(...values),lo=Math.min(...values),xy=values.map((v,i)=>[41+310*i/(values.length-1),97-76*(v-lo)/(hi-lo||1)])
  return '<svg viewBox="0 0 392 141" class="trend" role="img" aria-label="'+esc(values.join(', '))+'"><path d="M41 21H351 M41 59H351 M41 97H351" stroke="#d4e0e0"/><polyline points="'+xy.join(' ')+'" stroke="#177768" stroke-width="2.5" fill="none"/>'+xy.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="#177768"/><text x="'+x+'" y="122" text-anchor="middle">'+labels[i]+'</text>').join('')+'</svg>'
}
function observation(g){
  if(g===1||g===3){
    const vals=g===1?portSeries:robotSeries
    return '<h3>'+(g===1?'Container throughput · TEU':'New installations · units')+'</h3>'+trend(vals,vals.map((_,i)=>2023+i))+'<p>'+vals.map((v,i)=>v.toLocaleString('en-US')+(i?' ('+pct(vals[i-1],v)+')':'')).join(' · ')+'</p><p>Change = 100 × (new − prior) / prior. The vertical scale spans the observed range.</p>'
  }
  if(g===2){
    const changes=commandSeries.slice(1).map((v,i)=>v-commandSeries[i]),i=changes.indexOf(Math.max(...changes))
    return '<h3>G1 · Simulated navigation command</h3>'+trend(commandSeries,commandSeries.map((_,i)=>i))+'<p>Episode 0, frames 0–9. The first nonzero value is at frame '+commandSeries.findIndex(v=>v!==0)+'. The largest step is +'+changes[i].toFixed(4)+' between frames '+i+' and '+(i+1)+'.</p><p>First component of teleop.navigate_command, range 0–0.495. Commands alone cannot establish motion or intent. BMW describes a separate robot.</p>'
  }
  if(g===4)return '<h3>Nominal interval</h3><p>1 / '+nodeSources.controllerHz+' Hz = '+1000/nodeSources.controllerHz+' ms between control cycles. Validate timing against recorded timestamps.</p>'
  return '<h3>Interpreting the counts</h3><p>Network length, annual additions and annual repairs describe three different populations. Estimating reliability needs matching periods and exposure in cable-km-years.</p>'
}
function atlas(){
  const nodes=graphPoints(degree),p=nodes[choice],q=nodes[comparison],g=p.group<0?0:p.group
  const names=nodes.map(n=>(n.record?topics[n.group][0]+' / ':'')+n.name)
  const links=[...new Set(topics[g][2].map(r=>r[3]))].map(id=>sourceLink(publicSources[id][1],publicSources[id][0]))
  const r=p.record||topics[g][2][0]
  html('labMain','<div class="labGrid"><section><div class="chart">'+diskGraph(nodes)+'</div><div class="labNav"><button id="recentre">Centre selection</button><button id="resetDisk">Reset disk</button></div>'+dial('spacing','Depth spacing',.7,1.35,.05,degree)+'<p>Orange marks your selection. Gold marks the comparison. Branches show how we grouped the sources. They imply no physical connections or geographic coordinates.</p></section>'+
    '<section><div class="cap">Public data · snapshot · 12 Dec 2026</div><h2>'+topics[g][1]+'</h2><label>Inspect<select id="pick">'+options(names,choice)+'</select></label><div class="labMetric">'+r[1]+'</div><p>'+r[2]+'</p><div class="labNav">'+topics[g][2].map((v,j)=>'<button data-point="'+(g*4+j+2)+'">'+v[0]+'</button>').join('')+'</div>'+observation(g)+'<div>'+links.join(' · ')+'</div>'+
    '<hr><label>Compare with<select id="compare">'+options(names,comparison)+'</select></label><h3>Hyperbolic distance · '+hyp(p,q).toFixed(3)+'</h3><p>Unitless, determined by the selected depth spacing and branch angles. Nearby nodes share a position in this catalogue. Changing the layout can change their distance.</p><details><summary>Show calculation</summary><p>r = tanh(depth × spacing / 2). We use five equal angular sectors with leaf offsets of ±0.39 radians. In curvature −1, d = acosh(1 + 2‖u−v‖² / ((1−‖u‖²)(1−‖v‖²))).</p><p>u = '+[p.x,p.y].map(x=>x.toFixed(4)).join(', ')+' · v = '+[q.x,q.y].map(x=>x.toFixed(4)).join(', ')+'</p>'+sourceLink('https://arxiv.org/abs/1705.08039','Nickel & Kiela · Poincaré embeddings')+'</details><button id="atlasSave">Download dataset &amp; model</button></section></div>')
  $('pick').onchange=e=>{choice=+e.target.value;atlas()}
  $('compare').onchange=e=>{comparison=+e.target.value;atlas()}
  $('spacing').oninput=e=>{degree=+e.target.value;$('spacingVal').textContent=degree;document.querySelector('.chart').innerHTML=diskGraph(graphPoints(degree))}
  $('spacing').onchange=atlas
  $('recentre').onclick=()=>{focusNode=choice;atlas()}
  $('resetDisk').onclick=()=>{focusNode=0;degree=1.1;atlas()}
  $('atlasSave').onclick=()=>save('ete-public-atlas.json',{snapshot:'2026-12-12',sources:publicSources,topics,series:{portTEU_2023_25:portSeries,installations_2023_24:robotSeries,G1_episode_0_first_command_channel:commandSeries},layout:'Editorial Poincare disk, curvature -1. No geographic or operational connections.',nodes,degree,choice,comparison,distance:hyp(p,q)})
}

// Preserve independent evidence channels. A supplied summary cannot authenticate itself.
function parseTrace(data){
  if(Array.isArray(data.checks)&&Number.isInteger(data.exit_code)){
    return [{case:'TraceKit CLI report',bundle:data.exit_code===0?'pass':'review',checks:data.checks,findings:[]}]
  }
  check(data.format==='ete.trace-summary.v1'&&Array.isArray(data.runs)&&data.runs.length>0&&data.runs.length<=500,'Expected a TraceKit verify JSON or ÉTÈ summary.')
  return data.runs
}
function traceReport(data){
  const runs=parseTrace(data)
  let count=0,gapN=0,disputed=0
  const lines=runs.map(r=>{
    check(Array.isArray(r.checks)&&r.checks.length<200&&Array.isArray(r.findings),'Invalid report structure.')
    const pass=r.bundle==='pass'&&['signatures','run chain','inclusion'].every(key=>r.checks.some(c=>c.check===key))&&r.checks.every(c=>c.status==='pass')
    const conflict=r.findings.length||r.matches===false||r.links===false||r.corroborated===false
    if(pass)count++
    if(conflict)disputed++
    if(r.gaps?.length)gapN++
    return '<details><summary>'+esc(r.case)+' · '+(pass?'reported pass':r.bundle==='absent'?'bundle absent':'review')+(conflict?' · discrepancy':'')+(r.gaps?.length?' · sensor gap':'')+'</summary>'+
      (r.events!=null?'<p>'+esc(r.events)+' entries · links '+esc(r.links)+' · bundle matches '+esc(r.matches??'unknown')+'</p>':'')+
      r.findings.map(f=>'<p>'+esc(f.kind)+' · sequence '+esc(f.sequence??'unknown')+'</p>').join('')+
      (r.gaps||[]).map(g=>'<p>'+esc(g.sensor)+' · '+esc(g.silent_s)+' s · '+(g.stopped_by.length?'earlier disable command #'+esc(g.stopped_by.join(', ')):'cause unknown')+'</p>').join('')+
      '<p>'+r.checks.map(c=>esc(c.check)+' '+esc(c.status)).join(' · ')+'</p>'+(r.sha256?'<p>Bundle SHA-256 · '+esc(r.sha256)+'</p>':'')+'</details>'
  })
  return '<h3>'+count+' / '+runs.length+' reported passes</h3><p>'+disputed+' with recorded cross-check discrepancies · '+gapN+' with reported sensor gaps. Missing checks remain unknown.</p>'+lines.join('')
}
function patterns(items){
  const tally={},transitions=new Map()
  let prev
  for(const r of items){
    tally[r.v]=(tally[r.v]||0)+1
    if(prev){
      const name=prev.v+' → '+r.v
      transitions.set(name,(transitions.get(name)||0)+1)
    }
    prev=r
  }
  return {tally,transitions:[...transitions].sort((a,b)=>b[1]-a[1])}
}
function traceLens(){
  const item=current(),items=selections(),d=patterns(items)
  const heights=items.map((_,i)=>Math.floor(i*480/items.length))
  const strips=Array.from(new Set(heights)).map((x,i)=>{
    const start=Math.ceil(x*items.length/480),end=Math.ceil((x+1)*items.length/480)
    const group=items.slice(start,end),row=group.sort((a,b)=>(RANK[b.v]??3)-(RANK[a.v]??3))[0]
    return '<rect width="'+Math.ceil(480/items.length)+'" x="'+x+'" y="5" height="32" fill="'+colors[row.v]+'"/>'
  }).join('')
  html('labMain','<div class="labGrid"><section><div class="cap">ÉTÈ replay · '+esc(s.run)+' · '+(s.custom?'Imported':'Simulation')+'</div><h2>'+esc(item.agent)+'</h2><svg viewBox="0 0 480 42" class="trend" role="img" aria-label="Verdicts by sample index">'+strips+'</svg><p>'+Object.entries(d.tally).map(([v,n])=>v+' '+n).join(' · ')+'</p><p>Each column shows the highest ranked verdict (unknown first) in sample order. Long runs combine samples. Unknown means evidence is missing or no rule applies.</p><div id="treeDiagram"></div><h3>Decision transitions</h3>'+
    d.transitions.map(([key,n])=>'<div class="labRow"><span>'+key+'</span><b>'+n+' / '+(items.length-1)+'</b></div>').join('')+
    '<p>Counts compare adjacent samples from this robot. Long intervals and dense sampling can distort the pattern.</p><h3>Why this decision?</h3><p>'+time(item.t)+' · '+esc(item.v)+' · '+esc(ruleName(item))+'</p>'+
    (item.hits.length?item.hits.map(h=>'<div class="labRow"><span>'+esc(label(rule(h)))+'</span><b>'+num(h.c)+' · '+h.v+'</b></div>').join('')+'<p>Clearance below zero blocks. A nonnegative clearance below the rule margin escalates. The highest severity wins, then the least clearance.</p>':'<p>Insufficient evidence to calculate clearance.</p>')+
    '<p>These are explanations of the audit rules. The controller’s internal reasoning remains unknown.</p><button id="patternSave">Export counts</button></section>'+
    '<section><div class="cap">Local analysis · TraceKit</div><h2>Independent evidence</h2><p>Open a JSON report from <code>tracekit verify --json</code> or an <code>ete.trace-summary.v1</code> file. Files stay in this browser session.</p><label>Choose report<input type="file" id="traceInput" accept=".json,application/json"></label><p>Use the CLI with independently trusted keys to verify the original bundle. This reader displays the supplied results. It cannot authenticate the report, establish intent or prove real-world events. ÉTÈ signed exports have a separate verifier under Evidence.</p><div id="traceResult" aria-live="polite"></div></section></div>')
  const tree=traceTree(items)
  const drawTree=i=>{
    html('treeDiagram',treeLens(tree,i))
    if(tree.length>1)$('treePick').onchange=e=>drawTree(+e.target.value)
    $('treeDiagram').onclick=e=>{
      const g=e.target.closest('[data-trace]')
      if(g)drawTree(+g.dataset.trace)
    }
  }
  drawTree(tree.length-1)
  $('patternSave').onclick=()=>save('ete-patterns.json',{run:s.run,simulation:!s.custom,agent:item.agent,method:'Adjacent samples of this robot, including unknowns',selected:item,tree,...d})
  $('traceInput').onchange=async e=>{
    const f=e.target.files[0]
    if(!f)return
    try{
      check(f.size<=4000000,'File too large')
      html('traceResult',traceReport(JSON.parse(await f.text())))
    }catch{$('traceResult').textContent='Cannot read this report. Use a valid JSON summary up to 4 MB.'}
  }
}
const OST='https://treaties.un.org/doc/Publication/UNTS/Volume%20610/volume-610-I-8843-English.pdf'
const APItext='https://ihl-databases.icrc.org/assets/treaties/470-AP-I-EN.pdf'
const spaceRules=[
 ['Architecture','Outer Space Treaty I–II','Access and title','Preserve free access. National appropriation by sovereignty, use, occupation or other means is barred. Map coordination areas separately from ownership.',OST,'ice other lane'],
 ['Architecture','Outer Space Treaty V','Astronaut assistance','Review mutual assistance between astronauts and State notification of discovered threats to astronaut life or health. Record emergency coordination responsibilities.',OST,'hab lane'],
 ['Architecture','Outer Space Treaty IX','Shared operations','States parties owe “due regard” to other parties’ interests and must avoid harmful contamination. Document whether the State has reason to believe a planned activity by it or its nationals would cause potentially harmful interference with other parties’ peaceful activities. If so, appropriate international consultations must precede it.',OST,'pad other hab ice ejecta solar'],
 ['Architecture','Outer Space Treaty XII','Facility access','Plan for reciprocal visits by other States parties’ representatives on celestial bodies, with reasonable advance notice and consultations covering safety and normal operations.',OST,'hab pad'],
 ['Satellites','Outer Space Treaty VI, VIII','Operator and registry','States parties bear international responsibility for national space activities. Identify the appropriate State for “authorization and continuing supervision” of private activities. Record the registry State with jurisdiction and control over the object and personnel.',OST,'mast hab'],
 ['Satellites','Registration Convention II, IV','Register the object','Identify the launching State that registers the object in a national registry. Joint launching States determine which one registers. Check submission to the UN Secretary-General as soon as practicable of launching States, identifier, launch date and location, basic orbital parameters and general function.','https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/registration-convention.html','mast'],
 ['Satellites','ITU Constitution Art. 45 No. 197','Spectrum coordination','Document the responsible administration and coordination records addressing harmful interference to covered radio services and communications. Check applicable Radio Regulations separately.','https://www.itu.int/en/council/Documents/basic-texts-2023/Constitution-E.pdf#page=49','mast'],
 ['Arms law','Outer Space Treaty III · UN Charter 2(4)','International obligations','Article III incorporates international law, including the Charter. Refer any question about the threat or use of force in international relations to qualified State counsel.','https://www.un.org/en/about-us/un-charter/full-text',''],
 ['Arms law','Outer Space Treaty IV ¶1','Orbit and stationing','States parties must not place objects carrying nuclear weapons or other weapons of mass destruction in Earth orbit, install such weapons on celestial bodies or otherwise station them in outer space. This clause does not establish a blanket ban on every weapon in orbit.',OST,''],
 ['Arms law','Outer Space Treaty IV ¶2','Celestial bodies','The Moon and other celestial bodies must be used “exclusively for peaceful purposes”. Military bases, installations, fortifications, testing any weapons and military manoeuvres there are forbidden. Military personnel may carry out scientific research or other peaceful work.',OST,'hab pad'],
 ['Arms law','Additional Protocol I Art. 36','State legal review','A State party studying, developing, acquiring or adopting a new weapon, means or method of warfare must determine whether international law binding on it would prohibit its employment in some or all circumstances. Record the competent legal authority and review reference. This duty can arise in peacetime.',APItext,''],
 ['Humanitarian','Additional Protocol I Arts. 48, 52(1)','Civilian protection','Review distinction and protection of civilian objects. Document civilian dependencies on satellite timing, connectivity and navigation for specialist legal review.',APItext,'mast'],
 ['Humanitarian','Additional Protocol I Arts. 51(5)(b), 57(1)','Civilian consequences','Refer proportionality and the duty of “constant care” to counsel. Record foreseeable effects of service loss on civilian populations. No numerical risk score determines legality.',APItext,'mast'],
 ['Humanitarian','Additional Protocol I Arts. 12, 70(2)','Medical and relief services','Record dependencies of qualifying medical units and relief services. Check protection of medical units and obligations concerning “rapid and unimpeded passage” of qualifying relief, subject to treaty conditions.',APItext,'hab mast']
].map(([topic,ref,title,scope,href,zones])=>({topic,ref,title,scope,href,zones:zones.split(' ')}))
function layoutChecks(site){
  return site.plan.map(p=>{
    const pair=[p.a,p.b].map(id=>site.zones.find(z=>z.id===id))
    const {cx,cy,r}=pair.find(z=>z.shape.t==='circle').shape
    const gap=sdPoly(cx,cy,pair.find(z=>z.shape.t!=='circle')._poly)-r
    return {pair:pair.map(label).join(' / '),gap_m:gap,assumed_min_m:p.min,margin_m:gap-p.min}
  })
}
function lawPanel(site,list,print=false){
  return '<section class="sources"><h3>Concept layout · edge gaps</h3>'+layoutChecks(site).map(o=>'<p>'+esc(o.pair)+' · '+o.gap_m.toFixed(1)+' m / '+o.assumed_min_m+' m assumed · '+(o.margin_m<0?'below by ':'above by ')+Math.abs(o.margin_m).toFixed(1)+' m</p>').join('')+
    '<p>These design assumptions come from the Studio scenario. Treaties supply no distances here. The ice study area and lane are context only. The ejecta radius is illustrative.</p><p>Legal review requires State participation, jurisdiction, applicable domestic licences and mission facts. For armed conflict, determine classification, customary law and treaty scope, including Protocol I Articles 1 and 49(3), before applying its provisions to space-related conduct.</p>'+
    list.map(c=>'<article><div class="cap">'+c.topic+'</div><h3>'+c.title+'</h3>'+sourceLink(c.href,c.ref)+'<p>'+c.scope+'</p>'+(print?esc(c.href):'')+'</article>').join('')+'</section>'
}
function lawView(){
  const site=s.lunar?s:prepare(structuredClone(MOON_SITE))
  html('labMain','<div class="labGrid lawGrid"><section><h2>Lunar architecture</h2>'+btn('moon','Open 3D lunar replay')+'<p>Concept south pole base · 900 seconds. Review these legal questions with qualified counsel. Sample verdicts evaluate the model geometry only.</p>'+
    (s.lunar?'<form id="legalForm"><label>Clause<select id="lawRef">'+options(spaceRules.map(c=>c.ref),0)+'</select></label><label>Reviewer<input required maxlength="80" id="lawName"></label><label>Status<select id="lawStatus"><option>Evidence needed</option><option>Referred to counsel</option><option>Evidence recorded</option></select></label><label>Evidence reference or open question<textarea id="lawNote" required maxlength="1500"></textarea></label><button class="primary">Record in lunar report</button></form><div id="lawHistory"></div>':'<p>Open the lunar replay, then return to Space law to attach a clause review to that run.</p>')+
    '<p>'+sourceLink('https://www.icrc.org/en/publication/protecting-essential-civilian-services-earth-disruption-military-space-operations','ICRC guidance on civilian services')+'</p></section><section><label>Filter topics<select id="lawGroup">'+options(['All topics','Architecture','Satellites','Arms law','Humanitarian'],0)+'</select></label><div id="lawText">'+lawPanel(site,spaceRules)+'</div></section></div>')
  $('lawGroup').onchange=e=>{const opt=e.target;html('lawText',lawPanel(site,spaceRules.filter(c=>+opt.value===0||c.topic===opt.selectedOptions[0].textContent)))}
  if(!s.lunar)return
  const renderNotes=()=>html('lawHistory',historyLog.filter(n=>n.legal).map(n=>'<p><b>'+esc(n.sample)+' · '+esc(n.result)+'</b><br>'+esc(n.by)+' · '+esc(n.note)+'</p>').join(''))
  renderNotes()
  $('legalForm').onsubmit=e=>{
    e.preventDefault()
    const c=spaceRules[+$('lawRef').value],by=$('lawName').value.trim(),note=$('lawNote').value.trim()
    if(!by||!note)return
    historyLog.push({legal:true,sample:c.ref,by,note,result:$('lawStatus').value,when:new Date().toISOString()})
    $('lawNote').value=''
    renderNotes()
    try{localStorage.setItem(storageKey,JSON.stringify(historyLog))}catch{$('lawHistory').prepend('Browser storage unavailable. Export before leaving.')}
    if(nav==='Evidence')evidence()
  }
}

function pilots(){
  const leads=[
    ['Port of Barcelona · Sandbox','Terminal innovation lead','Replay a historical vessel trial with a versioned trial boundary. Compare flagged transitions with the harbour team’s adjudicated sample list.','False alerts per voyage and missed reviewed events.','https://www.portdebarcelona.cat/en/business-and-services/port-future/innovation/sandbox'],
    ['Oceaneering','ROV inspection manager','Compare tether bend and separation estimates with annotated mock tank footage. Start with bench measurements before considering a field trial.','Bend radius error and missed contact events.','https://www.oceaneering.com/case-studies/optimized-fspo-ballast-tank-inspection-scope-eliminates-confined-space-entry/'],
    ['Eelume','Subsea robotics R&D','Fit the shape cycle coefficient to tank observations and hold out a second set of inspection trials.','Absolute error in displacement per cycle.','https://www.eelume.com/industries/infrastructure-energy'],
    ['BMW Group','Manufacturing automation assurance','Review a de-identified material handling sequence with an independent timestamp log. Separate command gaps from measured motion gaps.','Unexplained intervals per operating hour and reviewer agreement.','https://www.bmwgroup.com/en/news/general/2026/humanoid-robot-in-leipzig.html'],
    ['Rio Tinto · Pilbara','Autonomous haulage assurance','Run the clearance field on a closed historical work area. Compare sensor omissions with independently logged work stops.','Time to review a flagged run and proportion corroborated.','https://www.riotinto.com/operations/anz/western-australia'],
    ['Thales Alenia Space Italy · Argonaut','Mission assurance lead','Walk through a fictional lunar layout. Associate each design assumption with an owner, test record and legal review question.','Unresolved separation assumptions and clauses with evidence.','https://www.esa.int/media/argonaut-lunar-lander']
  ]
  html('labMain','<h2>Potential pilot partners</h2><p>These are proposals based on public activities. No commercial relationship or demand has been verified.</p><div class="labGrid">'+leads.map(([name,role,task,metric,url])=>'<section class="study"><div class="cap">'+role+'</div><h3>'+sourceLink(url,name)+'</h3><p>'+task+'</p><b>Measure</b><p>'+metric+'</p></section>').join('')+'</div>')
}

// Construct an empirical transition tree. Angular width represents observed frequency.
// Radial increments encode the conditional information of each step plus a fixed baseline.
function traceTree(items){
  const root={name:'Run',n:0,children:new Map()}
  for(let i=1;i<items.length;i++){
    let p=root;p.n++
    for(const v of [items[i-1].v,items[i].v]){
      if(!p.children.has(v))p.children.set(v,{name:v,n:0,children:new Map()})
      p=p.children.get(v);p.n++
    }
  }
  const nodes=[]
  function visit(o,parent,start,end,rho){
    const id=nodes.length,angle=(start+end)/2,r=Math.tanh(rho/2)
    nodes.push({x:r*Math.cos(angle),y:r*Math.sin(angle),name:o.name,n:o.n,parent,rho})
    let left=start
    for(const child of o.children.values()){
      const ratio=child.n/o.n,right=left+(end-start)*ratio
      visit(child,id,left,right,rho+.76-.3*Math.log(ratio))
      left=right
    }
  }
  visit(root,-1,-Math.PI,Math.PI,0)
  return nodes
}
function treeLens(nodes,selected){
  if(nodes.length<2)return '<p>At least two samples are needed.</p>'
  const p=nodes[selected],parent=nodes[p.parent],names=nodes.map((q,i)=>i?(q.parent?nodes[q.parent].name+' → ':'From ')+q.name+' · '+q.n:'All')
  const point=q=>[180+165*q.x,180+165*q.y]
  const art=nodes.map((q,i)=>{
    const [x,y]=point(q),head=q.parent<0?q:nodes[q.parent]
    const b=centerDisk(q,head),line=Array.from({length:25},(_,j)=>point(centerDisk({x:b.x*j/24,y:b.y*j/24},{x:-head.x,y:-head.y})))
    return '<g data-trace="'+i+'"><title>'+names[i]+'</title><polyline fill="none" stroke="#7195a4" stroke-width="1.8" points="'+line.join(' ')+'"/><circle cx="'+x+'" cy="'+y+'" r="'+(4+9*Math.sqrt(q.n/nodes[0].n))+'" fill="'+(colors[q.name]||'#7ed6cc')+'" stroke="'+(selected===i?'#fff':'#10232f')+'" stroke-width="2.5"/></g>'
  }).join('')
  return '<h3>Observed transition tree</h3><div class="chart"><svg viewBox="0 0 360 360" role="img" aria-label="Hyperbolic tree of observed transitions"><circle cx="180" cy="180" r="165" fill="#163340" stroke="#668993"/>'+art+'</svg></div><label>Inspect branch<select id="treePick">'+options(names,selected)+'</select></label>'+
    '<p>'+(parent?p.n+' of '+parent.n+' · '+(100*p.n/parent.n).toFixed(2)+'% in this branch. ':'')+'Distance from centre '+hyp(p,nodes[0]).toFixed(3)+'.</p><details><summary>Why is this point here?</summary><p>The centre counts all adjacent pairs. The first level groups starting verdicts and the next groups outcomes. Branch width follows observed frequency. Each level adds 0.76 − 0.30 ln(child count / parent count) to radial distance ρ. Display radius = tanh(ρ / 2).</p><p>We chose these constants for readability. Rarer transitions move outward. Rarity cannot establish misconduct, and successive samples may be correlated.</p></details>'
}
