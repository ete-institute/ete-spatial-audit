// Public-source review. Each row represents one selected disclosure, not the enterprise.
const disclosures=[
 {
  "company": "MDA Space",
  "location": "Canada",
  "region": "North America",
  "topic": "Space",
  "kind": "Lab description",
  "fact": "The DREAMR lab describes gravity offload, mixed reality and robot emulation for space robotics.",
  "proposal": "Pair each simulated assembly with an independent bench record.",
  "request": "Run identifiers, protocol and discrepancy log.",
  "source": "https://mda.space/insights/unlocking-innovation-the-mda-space-dreamr-lab"
 },
 {
  "company": "Northrop Grumman",
  "location": "United States",
  "region": "North America",
  "topic": "Space",
  "kind": "Agency record",
  "fact": "NASA reported the HALO structure’s US arrival in April 2025 and identified Northrop Grumman for subsequent integration and testing.",
  "proposal": "Record custody transfer separately from technical acceptance.",
  "request": "Countersigned transfer and a distinct acceptance record.",
  "source": "https://www.nasa.gov/missions/artemis/nasa-welcomes-gateway-lunar-space-stations-halo-module-to-us/"
 },
 {
  "company": "Thales Alenia Space",
  "location": "Italy / France",
  "region": "Europe",
  "topic": "Space",
  "kind": "Agency record",
  "fact": "NASA reports the HALO structure came from Thales Alenia Space in Turin. This shares the source used for the receiving organisation.",
  "proposal": "Make the sender and receiver reference the same configuration.",
  "request": "Configuration manifest and receipt linked by digest.",
  "source": "https://www.nasa.gov/missions/artemis/nasa-welcomes-gateway-lunar-space-stations-halo-module-to-us/"
 },
 {
  "company": "Airbus",
  "location": "Europe",
  "region": "Europe",
  "topic": "Space",
  "kind": "Study announcement",
  "fact": "Airbus announced ESA studies of a lunar orbit habitation concept in September 2018. This is historical design evidence.",
  "proposal": "Maintain a dated concept baseline and preserve rejected alternatives.",
  "request": "Approved requirements and design change record.",
  "source": "https://www.airbus.com/en/newsroom/press-releases/2018-09-forward-to-the-moon-airbus-wins-esa-studies-for-future-human-base"
 },
 {
  "company": "Lockheed Martin",
  "location": "United States",
  "region": "North America",
  "topic": "AI review",
  "kind": "Ethics code",
  "fact": "The ethics code directs AI concerns to Ethics or an AI ethics advisory committee.",
  "proposal": "Provide a human review route separate from the model owner.",
  "request": "De-identified referral and disposition with reviewer role.",
  "source": "https://www.lockheedmartin.com/content/dam/lockheed-martin/eo/documents/ethics/Ethics-Code-of-Conduct-2023.pdf#page=23"
 },
 {
  "company": "BAE Systems",
  "location": "United Kingdom",
  "region": "Europe",
  "topic": "AI review",
  "kind": "Commentary",
  "fact": "A company article advocates assurance of AI performance and impact with ethical oversight.",
  "proposal": "Require a documented purpose, test boundary and sign-off for each model revision.",
  "request": "Versioned evaluation and documented human decision.",
  "source": "https://www.baesystems.com/en/insight/making-artificial-intelligence-an-operational-reality-in-middle-east-defence0"
 },
 {
  "company": "Boeing",
  "location": "United States",
  "region": "North America",
  "topic": "Safety",
  "kind": "Company account",
  "fact": "Boeing describes enterprise safety and quality systems and anonymous reporting through Speak Up.",
  "proposal": "Offer a separate confidential reporting channel. Keep identities outside the shared evidence pack.",
  "request": "Redacted issue receipt and outcome.",
  "source": "https://www.boeing.com/features/2026/10/our-commitment-to-safety-building-a-stronger-boeing"
 },
 {
  "company": "Embraer",
  "location": "Brazil",
  "region": "South America",
  "topic": "Safety",
  "kind": "Annual report",
  "fact": "The 2024 report describes assessment of safety reports and tracking of proposed actions to completion.",
  "proposal": "Reopen a corrective action when the repeat trial fails.",
  "request": "Link from initial observation to repeat trial and closure decision.",
  "source": "https://embraer.com/media/r4ijbvif/relatorio_anual_2024_eng_vf2.pdf#page=134"
 },
 {
  "company": "Thales",
  "location": "France",
  "region": "Europe",
  "topic": "PQC",
  "kind": "Vendor claim",
  "fact": "A Thales brief describes support for ML-KEM and ML-DSA in its product portfolio.",
  "proposal": "Inventory algorithm roles separately and request version-specific evidence from suppliers.",
  "request": "Independent interoperability result and supported version matrix.",
  "source": "https://cpl.thalesgroup.com/sites/default/files/content/solution_briefs/quantum-safe-security-data-identities-networks-sb.pdf#page=2"
 },
 {
  "company": "EDGE Group",
  "location": "United Arab Emirates",
  "region": "Asia",
  "topic": "PQC",
  "kind": "Vendor claim",
  "fact": "The 2025 brochure describes a product combining classical and post-quantum cryptography.",
  "proposal": "Separate a supplier claim from proof that an archive remains verifiable.",
  "request": "Named algorithm profile, verification results and transition policy.",
  "source": "https://mediacenter-webfiles.edgegroup.ae/s3fs-public/2025-11/edge-product-brochure-en-141125.pdf#page=100"
 },
 {
  "company": "ST Engineering",
  "location": "Singapore",
  "region": "Asia",
  "topic": "Governance",
  "kind": "Annual report",
  "fact": "The 2025 report separates operational risk ownership and independent internal audit.",
  "proposal": "Separate the experiment operator, review owner and independent witness.",
  "request": "Role list and independently held receipts.",
  "source": "https://www.stengg.com/getContentAsset/e7fbfe6a-b8b1-4ebb-b9e8-0962e4b08b46/dfc3d011-8f63-43f6-9ed8-4b444333a1d0/ST-Engineering-Annual-Report-2025.pdf#page=95"
 },
 {
  "company": "Bharat Electronics",
  "location": "India",
  "region": "Asia",
  "topic": "Governance",
  "kind": "Annual report",
  "fact": "The 2024–25 report describes risk committees at unit, corporate and board levels.",
  "proposal": "Allocate exceptions to experiment, programme or institutional review.",
  "request": "Escalation record with owner, due date and disposition.",
  "source": "https://bel-india.in/wp-content/uploads/2025/08/Integrated-Annual-Report-2024-25-1.pdf#page=18"
 },
 {
  "company": "Hanwha Aerospace",
  "location": "South Korea",
  "region": "Asia",
  "topic": "Governance",
  "kind": "Sustainability report",
  "fact": "The 2024 report describes periodic risk evaluation reporting to the board.",
  "proposal": "Set a review date for unresolved experiment exceptions.",
  "request": "Dated review record and remaining open items.",
  "source": "https://m.hanwhaaerospace.com/assets/content/esg/sustainBusiness/download/en/HanwhaAerospace_SustainabilityReport_2024_ENG.pdf#page=82"
 },
 {
  "company": "Mitsubishi Heavy Industries",
  "location": "Japan",
  "region": "Asia",
  "topic": "Governance",
  "kind": "Annual report",
  "fact": "The 2025 risk management chart identifies a business risk committee and chair.",
  "proposal": "Assign a named decision owner before testing.",
  "request": "Role mandate and delegated approval boundary.",
  "source": "https://www.mhi.com/finance/library/annual/pdf/report_2025_21.pdf#page=2"
 },
 {
  "company": "Denel",
  "location": "South Africa",
  "region": "Africa",
  "topic": "Governance",
  "kind": "Annual report",
  "fact": "An Audit and Risk Committee report is included for the year ending March 2025.",
  "proposal": "Publish a review scope for each reporting period.",
  "request": "Dated scope, exclusions and open recommendations.",
  "source": "https://admin.denel.co.za/uploads/d17198bea54d732b0ad2cbebd8ca0579.pdf#page=55"
 },
 {
  "company": "Austal",
  "location": "Australia",
  "region": "Oceania",
  "topic": "Governance",
  "kind": "Sustainability report",
  "fact": "The 2025 ESG report separates overall board responsibility from committee oversight.",
  "proposal": "Separate responsibility for decisions from responsibility for checking evidence.",
  "request": "Approved review charter and delegated roles.",
  "source": "https://www.austal.com/sites/default/files/2025-12/Austal%20ESG%20Report%202025%20ASX%20Final.pdf#page=49"
 },
 {
  "company": "Saab",
  "location": "Sweden",
  "region": "Europe",
  "topic": "Governance",
  "kind": "Governance page",
  "fact": "Saab describes committee review of annual anti-corruption reporting and whistleblowing statistics.",
  "proposal": "Report aggregate concerns without exposing reporters.",
  "request": "Disclosure review and redacted trend table.",
  "source": "https://www.saab.com/sustainability/resilient-and-safe-societies/anti-corruption/ethics-and-compliance-governance"
 },
 {
  "company": "Kongsberg Gruppen",
  "location": "Norway",
  "region": "Europe",
  "topic": "Governance",
  "kind": "Governance page",
  "fact": "The Audit and Sustainability Committee oversees internal audit, enterprise risk and external audit work.",
  "proposal": "List which assurance work is internal and which is independent.",
  "request": "Review scope and declarations of independence.",
  "source": "https://www.kongsberg.com/about-us/management-and-organisation/board-of-directors/"
 }
]
const workPlan=[
 ['01 · Scope','Weeks 1–2 · Programme lead','Define a civilian ground trial with one tile assembly, a versioned design and two independent record keepers. Freeze the expected interfaces and test clock.','Signed scope, named reviewers, consent and data retention decision.'],
 ['02 · Assembly','Weeks 3–4 · Robotics integrator','Compare the mock-up, simulation and observer records. Assign every expected interface an observed, disputed or unknown state. Preserve absent readings.','Reconciled interface ledger or an assigned reviewer for every open difference.'],
 ['03 · Assurance','Weeks 5–6 · Independent reviewer','Replay command and observation sequences. Reconcile evidence receipts and document any override. Repeat after changing the model or layout.','Repeatable transition counts and a documented disposition for each review item.'],
 ['04 · Archive','Weeks 7–8 · Records custodian','Inventory which artefacts need confidentiality and which need long-term signatures. Compare classical and ML-DSA verification on a separate machine.','Recorded algorithms, trusted public keys, version history and test results. Defer reliance until independent review.'],
 ['05 · Decision','End of pilot · Programme lead and counsel','Review evidence gaps, privacy, licensing and applicability of space law. Commission separate structural and human factors evaluation before any further use.','Documented decision about the next ground experiment. No flight authorisation is implied.']
]
const aureliaRefs=[
 ['Aurelia · TESSERAE','https://www.aureliainstitute.org/tesserae'],
 ['Aurelia · Ground pavilion','https://www.aureliainstitute.org/tesserae-pavilion'],
 ['Aurelia · Horizon 2026','https://www.aureliainstitute.org/posts/horizon-2026-designing-to-deploy-in-space'],
 ['NIST · Migration project','https://www.nccoe.nist.gov/projects/migration-post-quantum-cryptography'],
 ...[203,204,205].map(n=>['NIST · FIPS '+n,'https://csrc.nist.gov/pubs/fips/'+n+'/final'])
]
function reviewDisclosures(records){
  const valid=records.filter(r=>r.source?.startsWith('https://')&&r.fact?.trim())
  return records.map(r=>{
    const same=valid.filter(q=>q.source===r.source)
    const result=!same.includes(r)?'Missing citation':r.kind==='Agency record'?'Agency milestone':r.kind==='Vendor claim'?'Product claim':r.kind==='Study announcement'||r.kind==='Commentary'?'Stated intention':'Reported practice'
    return {...r,result,sourceUses:same.length,effectiveness:'Unknown',independentTest:'Requested',reliance:'Human review'}
  })
}
const externalChecks=reviewDisclosures(disclosures)
function brief(){
  return {format:'ete.public-review.v1',snapshot:'2026-12-12',purpose:'Independent civilian ÉTÈ Spatial proposal for Aurelia Institute. No affiliation, adoption or approval implied.',scope:'One selected disclosure per organisation. No internal systems inspected. Evidence categories apply to documents only.',method:'Human-selected sources and summaries. Rules classify document types and flag repeated URLs. No effectiveness finding without independent tests.',checks:externalChecks,workPlan,aureliaRefs}
}
function evidenceDigest(){
  const stats=new Map()
  for(const row of externalChecks)stats.set(row.result,(stats.get(row.result)||0)+1)
  return [...stats].map(([name,n])=>'<div class="labRow"><span>'+name+'</span><b>'+n+'</b></div>').join('')
}
function disclosureView(){
  const menus=[['segment','Topic','topic'],['region','Region','region'],['category','Evidence','result']]
  const values=menus.map(([,,key])=>['All',...new Set(externalChecks.map(r=>r[key]))])
  html('labMain','<div class="cap">Public record review · 12 December 2026</div><h2>Aerospace and defence disclosures</h2><p>18 organisations · 6 continents · 17 distinct source URLs. This sample reflects accessible publications. It cannot establish the effectiveness of an internal system or represent the entire sector.</p><div class="labNav">'+menus.map(([id,title],i)=>'<label>'+title+'<select id="'+id+'">'+options(values[i],0)+'</select></label>').join('')+'<button id="reviewDownload">Export full review</button></div><div class="labGrid"><section><div id="companyList"></div></section><section id="companyInfo"></section></div><details><summary>How the review works</summary><p>We selected and summarised the disclosures. Local rules check citation presence, count shared URLs and classify the source type. Agency records document a milestone. Commentary and study announcements describe intent. Vendor claims need product evidence. The remaining records describe practices. Each proposal includes a request for independent evidence before reliance.</p>'+evidenceDigest()+'</details>')
  const update=()=>{
    const subset=externalChecks.filter(r=>menus.every(([id,,key],i)=>!+$(id).value||values[i][+$(id).value]===r[key]))
    const show=i=>{
      const r=subset[i]
      html('companyInfo',r?'<div class="cap">'+r.location+' · '+r.topic+'</div><h2>'+r.company+'</h2><p>'+r.fact+'</p>'+sourceLink(r.source,r.kind)+'<h3>'+r.result+'</h3><p>Effectiveness unknown. '+(r.sourceUses>1?'Two entries share this source. Count it once when assessing corroboration.':'Independent test evidence is requested.')+'</p><h3>ÉTÈ proposal</h3><p>'+r.proposal+'</p><h3>Evidence to request</h3><p>'+r.request+'</p>':'<p>Change the filters to see a record.</p>')
      const scroll=$('companyList').scrollTop
      html('companyList','<div class="cap">'+subset.length+' matching records</div>'+subset.map((o,j)=>'<button class="company" data-company="'+j+'" aria-pressed="'+(i===j)+'"><b>'+o.company+'</b><span>'+o.result+'</span></button>').join(''))
      $('companyList').scrollTop=scroll
    }
    $('companyList').onclick=e=>{const b=e.target.closest('[data-company]');if(b)show(+b.dataset.company)}
    show(0)
  }
  for(const [id] of menus){$(id).value='0';$(id).onchange=update}
  $('reviewDownload').onclick=()=>save('ete-disclosures.json',brief())
  update()
}

// Illustrative pentagonal and hexagonal modules from a truncated icosahedron.
// Input is a synthetic adjacency ledger. This checks topology only.
function habitat(){
  const phi=(1+Math.sqrt(5))/2,v=[]
  for(const a of [-1,1])for(const b of [-phi,phi])v.push([0,a,b],[a,b,0],[b,0,a])
  const adj=v.map(p=>v.map((q,i)=>Math.abs(Math.hypot(...sub3(p,q))-2)<1e-8?i:-1).filter(i=>i>=0))
  const xyz={},faces=[]
  for(const [i,near] of adj.entries()){
    for(const j of near)xyz[i+'-'+j]=v[i].map((x,d)=>(2*x+v[j][d])/3)
    const ring=[near[0]]
    while(ring.length<5)ring.push(near.find(j=>!ring.includes(j)&&adj[ring.at(-1)].includes(j)))
    faces.push(ring.map(j=>i+'-'+j))
  }
  for(const [i,near] of adj.entries())for(const j of near)for(const k of near){
    if(i<j&&j<k&&adj[j].includes(k))faces.push([i+'-'+j,j+'-'+i,j+'-'+k,k+'-'+j,k+'-'+i,i+'-'+k])
  }
  const joins=new Map()
  faces.forEach((face,i)=>face.forEach((a,j)=>{
    const key=[a,face[(j+1)%face.length]].sort().join('/')
    if(!joins.has(key))joins.set(key,[])
    joins.get(key).push(i)
  }))
  return {xyz,faces,edges:[...joins.values()]}
}
function assemblyLedger(mesh,missing,dispute){
  return mesh.edges.map(([a,b],i)=>{
    const first=a===missing||b===missing?null:'seen'
    const second=i===dispute?'unconfirmed':'seen'
    return {a,b,first,second,state:first===null?'Unknown':first!==second?'Disputed':'Agreement'}
  })
}
function drawHabitat(mesh,ledger,yaw,tilt){
  const co=Math.cos(yaw),si=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt)
  const polys=mesh.faces.map((face,i)=>{
    const pts=face.map(id=>{
      const [x,y,z]=mesh.xyz[id],d=z*co-x*si
      return [220+111*(x*co+z*si),220+111*(y*ct-d*st),d*ct+y*st]
    })
    const avg=[0,1,2].map(j=>pts.reduce((a,p)=>a+p[j],0)/pts.length)
    const states=ledger.filter(e=>e.a===i||e.b===i).map(e=>e.state)
    const fill=states.includes('Unknown')?'#ffc278':(states.includes('Disputed')||states.includes('Unconfirmed'))?'#ed9187':face.length===5?'#5eafa5':'#c6ece7'
    return {id:i,pts,avg,fill}
  }).sort((a,b)=>a.avg[2]-b.avg[2])
  return '<svg viewBox="0 0 440 440" role="img" aria-label="Rotatable synthetic 32-tile habitat">'+polys.map(({id,pts,avg:[x,y,d],fill})=>'<polygon points="'+pts.map(([a,b])=>a+','+b).join(' ')+'" fill="'+fill+'" stroke="#122d3b" stroke-width="2.6"/>'+(d>.55?'<text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" fill="#14374a">'+(id+1)+'</text>':'')).join('')+'</svg>'
}
function proposalView(){
  const mesh=habitat()
  html('labMain','<div class="cap">Independent concept · Civilian research · No endorsement</div><h2>ÉTÈ Spatial for Aurelia Institute</h2><p>Can a habitat team trace every assembly observation back to a test, a design revision and an independent reviewer?</p><div class="labGrid"><section><div class="chart" id="habArt"></div>'+dial('habYaw','Rotate · degrees',-180,180,1,28)+dial('habTilt','Tilt · degrees',-90,90,1,24)+'<label>Omit one tile from observer A<select id="omitTile">'+options(['No omissions',...mesh.faces.map((f,i)=>'Tile '+(i+1)+' · '+f.length+' sides')],4)+'</select></label><label>Observer B disputes an interface<select id="dispute">'+options(['No disputes',...mesh.edges.map(([a,b])=>'Tiles '+(a+1)+' and '+(b+1))],48)+'</select></label><div id="habStats"></div><div class="labNav"><button id="ledgerSave">Export trial ledger</button><button class="primary" data-act="shellAudit">Audit this assembly</button></div></section>'+
  '<section><h3>Ground demonstrator</h3><p>Aurelia has flown TESSERAE assembly prototypes and created a life-size Earth mock-up. Its Horizon 2026 programme included microgravity experiments with architecture and robotics. We propose an eight-week ground study with synthetic records first.</p><p>'+aureliaRefs.slice(0,3).map(([name,url])=>sourceLink(url,name)).join(' · ')+'</p><h3>How to read the shell</h3><p>Teal pentagons and pale hexagons show agreement. Orange marks tiles touching missing observations. Coral marks a dispute. A missing observation takes precedence. Drag to rotate.</p><p>We chose a truncated icosahedron. Its 12 pentagons and 20 hexagons share (12 × 5 + 20 × 6) / 2 = 90 edges. The closure check gives V − E + F = 60 − 90 + 32 = 2.</p><p>This illustrative geometry is independent of Aurelia’s design. Agreement measures consistency of simulated records. Structural integrity, pressure containment and human safety require separate engineering assessment.</p><button data-study="'+titles.indexOf('Disclosures')+'">Review company evidence</button></section></div>'+
  '<h2>Proposed pilot</h2>'+workPlan.map(([name,who,what,result])=>'<details><summary>'+name+' · '+who+'</summary><p>'+what+'</p><b>Review evidence</b><p>'+result+'</p></details>').join('')+
  '<h2>Post-quantum migration</h2><p>Keep an inventory of archived signatures, software releases and data exchanges, including owner, retention horizon, algorithm, version and verifier. Evaluate ML-KEM for key establishment and ML-DSA or SLH-DSA for signatures. Require independent compatibility tests, migration approval and an archive re-verification plan.</p><p>Browser evidence uses ECDSA P-256. The separate Node demonstration tests ECDSA and ML-DSA-65 on a public review snapshot with temporary keys. It supplies no trusted identity, deployment assurance or certification.</p><p>'+aureliaRefs.slice(3).map(([name,url])=>sourceLink(url,name)).join(' · ')+'</p><button id="signProposal">Sign trial with ECDSA</button> <button id="trialReceipts">Save witness receipts</button><p id="trialStatus" role="status"></p>')
  let trial
  function update(){
    const yaw=+$('habYaw').value,tilt=+$('habTilt').value
    $('habYawVal').textContent=yaw;$('habTiltVal').textContent=tilt
    const omit=+$('omitTile').value,dispute=+$('dispute').value
    const rows=assemblyLedger(mesh,omit-1,dispute-1)
    html('habArt',drawHabitat(mesh,rows,yaw*Math.PI/180,tilt*Math.PI/180))
    const count=x=>rows.filter(r=>r.state===x).length
    html('habStats','<h3>'+count('Agreement')+' / 90 agreed interfaces</h3><p>'+count('Unknown')+' unknown · '+count('Disputed')+' disputed · '+(count('Agreement')===90?'Records agree':'Human review requested')+'</p>')
    trial=shellReport(rows,omit,dispute)
    shellSettings={omit,dispute}
  }
  for(const [id,n] of [['habYaw',28],['habTilt',24],['omitTile',shellSettings.omit],['dispute',shellSettings.dispute]]){$(id).value=n;$(id).oninput=update}
  const art=$('habArt')
  let dragging=null
  art.onpointerdown=e=>{dragging=[e.clientX,e.clientY,+$('habYaw').value,+$('habTilt').value];art.setPointerCapture(e.pointerId)}
  art.onpointermove=e=>{
    if(!dragging)return
    $('habYaw').value=((dragging[2]+e.clientX-dragging[0]+540)%360+360)%360-180
    $('habTilt').value=bounded(dragging[3]-e.clientY+dragging[1],-90,90);update()
  }
  art.onlostpointercapture=art.onpointercancel=art.onpointerup=()=>{dragging=null}
  $('ledgerSave').onclick=()=>save('ete-assembly.json',trial)
  async function evidenceFile(witness){
    const snapshot=trial,box=$('trialStatus')
    try{
      const data=witness?await receipts(snapshot):await makeBundle(snapshot)
      save(snapshot.run+(witness?'-witness':'-signed')+'.json',data)
      box.textContent=snapshot.run+' · Use Evidence to compare files from the same settings. Keep receipts separately.'
    }catch{box.textContent='Signing requires a browser with Web Crypto in a secure context.'}
  }
  $('signProposal').onclick=()=>evidenceFile(false)
  $('trialReceipts').onclick=()=>evidenceFile(true)
  update()
}
