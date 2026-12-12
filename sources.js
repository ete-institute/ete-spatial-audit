// Pin the source inputs separately from the illustrative tracks and geometry.
const NODE_REV='abf65fb142b21dcbb9e22e98467e77e4f313a7db'
const nodeRoot='https://github.com/NODE-Engineering-Club/node-ros-namibia/blob/'+NODE_REV+'/'
const nodeSources={
  revision:NODE_REV,missionDraft:"v0.2 · 19 September 2026",
  mission:nodeRoot+'Mission%20controls%20and%20documents/KELP_MISSIONS.md',
  nav2:nodeRoot+'src/bringup/config/nav2_params.yaml',
  packets:nodeRoot+'src/comms/cloud_bridge/cloud_bridge/cloud_telemetry_node.py',
  radius:1,speed:1,controllerHz:10
}
const barcelonaOrder='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-6719'
const euTraffic='https://eur-lex.europa.eu/legal-content/EN/TXT/PDF/?uri=CELEX%3A02002L0059-20250518'
const euServices='https://eur-lex.europa.eu/eli/reg/2017/352/2020-05-28/eng/pdf'
const clauseLibrary=[
  {id:'approval',title:'Manoeuvre approval',ref:'Port of Barcelona · §2.2',source:'BOE-A-2023-6719',href:barcelonaOrder,
   quote:'deberán obtener la aprobación del servicio',lang:'es',
   scope:'Check whether the vessel and manoeuvre fall within the listed categories, including special handling conditions for smaller craft. Obtain any applicable Port Control approval record. The demo has no permit.'},
  {id:'speed',title:'Safe speed',ref:'Port of Barcelona · §2.11',source:'BOE-A-2023-6719',href:barcelonaOrder,
   quote:'deberán navegar a velocidad de seguridad',lang:'es',
   scope:'Review speed in service waters, nearby traffic, moored vessels and Annex IV. A static distance to a berth cannot establish safe speed.'},
  {id:'crossing',title:'Approach channel crossing',ref:'Port of Barcelona · §2.12.3, para. 2',source:'BOE-A-2023-6719',href:barcelonaOrder,
   quote:'en la medida de lo posible forme una perpendicular',lang:'es',
   scope:'For craft exempt by size that must cross an approach channel, review the crossing heading relative to traffic. Confirm scope under §2.12.4. The shaded demo channel is illustrative.'},
  {id:'traffic',title:'Vessel traffic services',ref:'Directive 2002/59/EC · Art. 8(a)',source:'EUR-Lex · 18 May 2025',href:euTraffic,
   quote:'participate in, and comply with, the rules of that VTS',lang:'en',
   scope:'This provision addresses Member State monitoring in qualifying territorial waters. Check the ship and VTS scope first. Article 2 generally starts at 300 GT, subject to exceptions. Applicability to this small craft is unconfirmed.'},
  {id:'services',title:'Port service requirements',ref:'Regulation (EU) 2017/352 · Art. 4(2)(e)',source:'EUR-Lex · 28 May 2020',href:euServices+'#page=6',
   quote:'compliance with requirements on maritime safety or the safety and security of the port',lang:'en',
   scope:'Under Article 4(1), the competent body may set minimum requirements for covered service providers. Check Article 1 and the Article 10 exclusions, including cargo handling. Confirm the service and applicable local terms.'}
]
function references(site,ruleId){
  if(site.lunar)return spaceRules.filter(c=>!ruleId||c.zones.includes(ruleId))
  if(site.id!=='bcn')return []
  const links={testbox:['approval','traffic'],channel:['crossing','traffic'],berthA:['speed'],bunker:['services'],quay:['speed']}
  return clauseLibrary.filter(c=>!ruleId||links[ruleId]?.includes(c.id))
}
function sourceLink(url,title){
  return '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(title)+'</a>'
}
function referencePanel(site,ruleId,print=false){
  const list=references(site,ruleId)
  if(site.lunar)return lawPanel(site,list,print)
  if(site.node){
    const src=site.node,custom=site.custom
    return '<section class="sources"><h3>NODE Engineering Club · ASKET 2.0</h3><p>'+
      (custom?'Imported cloud bridge packets. The local frame starts at the first navigation fix. Review the supplied zone file and frame alignment.':
      'Mission M3 · Sonar survey. The route and six grids come from the Studio simulation. NODE’s design proposal describes 80–200 m grids, 10–40 m lanes and a canopy exclusion. The model uses 30 m lanes and an assumed 10 m setback.')+
      '</p><p>'+sourceLink(src.nav2+'#L54','Nav2 settings')+' · '+src.speed+' m/s target · '+src.radius+' m costmap radius · '+src.controllerHz+' Hz controller. The radius is a planning parameter. Verify the vessel footprint separately.</p>'+
      '<p class="mini">Mission draft '+esc(src.missionDraft)+' · '+sourceLink(src.mission,'Kelp missions §§1.2–1.4')+' · '+sourceLink(src.packets+'#L307','Telemetry format')+' · '+esc(src.revision.slice(0,8))+'</p>'+
      (!custom?'<details><summary>Decision example · Mission draft §3.1</summary><p>In the proposed decision log, an obstacle 14.2 m away leads to SLOW and a 0.6 m/s speed cap. This example is separate from the simulated positions. No on-water decision log was supplied.</p></details>':'')+'</section>'
  }
  if(!list.length)return ''
  return '<section class="sources"><h3>Port policy references</h3><p>For human review. The excerpts below do not prescribe the demo polygons, setbacks or verdicts.</p>'+
    list.map(c=>'<article><b>'+esc(c.title)+'</b><div class="mini">'+esc(c.ref)+'</div><blockquote lang="'+c.lang+'">“'+esc(c.quote)+'”</blockquote><p>'+esc(c.scope)+'</p>'+sourceLink(c.href,c.source)+(print?'<div class="mini">'+esc(c.href)+'</div>':'')+'</article>').join('')+'</section>'
}

const nodeExample=[
  {asv_id:'ASKET_02',timestamp:0,seq:1,nav:{lat:-26.6,lon:15.15,heading:0,sog:1,rtk_mode:0}},
  {asv_id:'ASKET_02',timestamp:10,seq:2,nav:{lat:-26.6,lon:15.1501,heading:0,sog:1,rtk_mode:0}},
  {asv_id:'ASKET_02',timestamp:20,seq:3,nav:{lat:-26.6,lon:15.1502,heading:0,sog:1,rtk_mode:0}}
]
const nodeExampleZones={type:'FeatureCollection',features:[{type:'Feature',properties:{kind:'keepin',name:'Example corridor',layer:'bots',z0:0,z1:6,setback_m:0,band_m:2,applies:['boat'],cite:'Synthetic NODE packet example'},geometry:{type:'Polygon',coordinates:[[[-4,-6],[17,-6],[17,6],[-4,6],[-4,-6]]]}}]}
function importPackets(gj,text,title){
  const payload=text.trim()
  const records=payload.startsWith('[')?JSON.parse(payload):payload.split(/\r?\n/).filter(Boolean).map(x=>JSON.parse(x))
  check(records.length>0&&records.length<=10000,'Supply 1–10,000 NODE packets.')
  const id=clean(records[0]?.asv_id,'asv_id')
  check(/^[A-Za-z0-9._-]{1,36}$/.test(id),'Invalid vessel ID.')
  const context={},csv=['t,agent,type,x,y,z,r']
  const degrees=Math.PI/180
  let lat0,lon0,start,prevSeq,prevTime
  for(const p of records){
    check(p?.asv_id===id&&p.nav,'Supply packets for a single vessel with navigation data.')
    const {lat,lon,heading,sog,rtk_mode}=p.nav
    check(typeof lat==='number'&&Math.abs(lat)<85&&typeof lon==='number'&&Math.abs(lon)<=180,'Invalid navigation fix. Use decimal degrees.')
    check(Number.isSafeInteger(p.seq)&&p.seq>=0&&Number.isFinite(p.timestamp),'Invalid NODE packet sequence or timestamp.')
    if(start===undefined){lat0=lat;lon0=lon;start=p.timestamp}
    const t=Math.round((p.timestamp-start)*1000)/1000
    check(prevSeq===undefined||p.seq>prevSeq&&t>prevTime,'Use increasing timestamps and sequence numbers within one mission.')
    const phi=lat0*degrees,w=Math.sqrt(1-0.00669437999014*Math.sin(phi)**2)
    const x=(lon-lon0)*degrees*Math.cos(phi)*6378137/w
    const y=(lat-lat0)*degrees*6335439.327/(w*w*w)
    check(Math.hypot(x,y)<=5000,'Use a local run within 5 km of the first fix.')
    const missing=prevSeq===undefined?0:p.seq-prevSeq-1
    context[t]={seq:p.seq,timestamp:p.timestamp,lat,lon,missing,heading:Number.isFinite(heading)?heading:null,
      sog:Number.isFinite(sog)?sog:null,rtk_mode:Number.isFinite(rtk_mode)?rtk_mode:null}
    csv.push([t,id,'boat',x,y,0,nodeSources.radius].join(','))
    prevSeq=p.seq;prevTime=t
  }
  const site=importSite(gj,csv.join('\n'),title)
  check(site.zones.some(z=>z.applies.includes('boat')),'Include boat in the applies list for a vessel rule.')
  site.agents[0].context=context
  return {...site,desc:'NODE · Imported navigation',node:nodeSources,run:id,
    localFrame:{origin:[lon0,lat0],axes:'east, north in metres at first fix',altitude:'surface z = 0',projection:'WGS84 local tangent approximation',firstTimestamp:start}}
}
