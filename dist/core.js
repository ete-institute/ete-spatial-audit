// Adapted from Coupling Space Studio. Coordinates use local metres and time in seconds.
const LAYERS = [
 ['org','01','Organisational','组织'],['eng','02','Engineering','工程'],['elec','03','Electricity','电力'],['carbon','04','Carbon','碳'],
 ['sov','05','Sovereignty','主权'],['hum','06','Humanitarian','人道'],['net','07','Internet sphere','互联网'],['bots','08','Bots','机器人'],
 ['hitl','09','Humans in the loop','人在回路'],['mine','10','Critical mining','关键矿产']];
const A = (n, zh) => ({kind:'assumed', note:[n, zh]});
const BCN_SITE = (() => {
  const v=1.0, lane=20;
  const box={x0:120,y0:90,x1:330,y1:250};                      // authorised test box inside the basin (assumed)
  const zones=[
    {id:'testbox', name:['Authorised test area','授权测试区'], layer:'sov', kind:'keepin', applies:['boat'], z:[0,10], d:0, band:6,
     shape:{t:'poly', pts:[[40,10],[80,10],[80,95],[box.x0,95],[box.x0,box.y0],[box.x1,box.y0],[box.x1,box.y1],[box.x0,box.y1],[box.x0,110],[40,110]]},
     cite:['Port Authority test authorisation (sandbox): area and hours set per trial; service waters per Order FOM/1684/2016','港务局测试授权（沙盒）：每次试验设定区域与时间；服务水域依 FOM/1684/2016 号令'], src:A('Area assumed until the authorisation is issued','授权签发前区域为假设')},
    {id:'channel', name:['Navigation channel · Port Control traffic','航道 · 港口管制交通'], layer:'sov', kind:'keepout', applies:['boat'], z:[0,30], d:10, band:15,
     shape:{t:'rect', x0:360, y0:-20, x1:460, y1:420},
     cite:['Ordinance for the coordination of maritime port traffic, Port of Barcelona (2018); Barcelona Port Control coordinates traffic in service waters','巴塞罗那港海上港口交通协调条例（2018）；巴塞罗那港口管制协调服务水域交通'], src:A('Channel edge illustrative; 10 m setback assumed','航道边界示意；10 米退距为假设')},
    {id:'berthA', name:['Moored vessel · berth A','靠泊船舶 · A 泊位'], layer:'eng', kind:'keepout', applies:['boat'], z:[0,40], d:15, band:10,
     shape:{t:'rect', x0:150, y0:262, x1:330, y1:292},
     cite:['COLREG Rule 6 (safe speed and distance) and the trial conditions on stand-off from moored vessels','《国际海上避碰规则》第 6 条（安全航速与距离）及试验条件中与靠泊船舶的距离'], src:A('15 m stand-off assumed','15 米间距为假设')},
    {id:'bunker', name:['Bunkering point · hazardous operations','加油点 · 危险作业'], layer:'hum', kind:'keepout', applies:['boat'], z:[0,20], d:25, band:10,
     shape:{t:'circle', cx:345, cy:40, r:12},
     cite:['Port hazardous-goods and bunkering safety distances, set by the Port Authority and Capitanía Marítima','港务局与海事局规定的危险品与加油作业安全距离'], src:A('25 m distance assumed','25 米距离为假设')},
    {id:'quay', name:['Public quay edge · swimmers and rowers','公共码头边缘 · 游泳与划艇'], layer:'hum', kind:'keepout', applies:['boat'], z:[0,5], d:5, band:5,
     shape:{t:'rect', x0:-20, y0:300, x1:120, y1:420},
     cite:['Port police and safety rules for recreational use of port waters','港口警察及港口水域娱乐使用安全规定'], src:A('Edge illustrative','边缘示意')},
  ];
  // survey plan v0: in through the corridor, lawnmower lanes, one lane run long toward berth A, one leg cut across toward the channel
  const wps=[[60,20],[60,100],[box.x0+10,box.y0+10]];
  let x=box.x0+10, up=true;
  while (x<=box.x1-10){ wps.push([x, up?box.y1-6:box.y0+10]); x+=lane; if (x<=box.x1-10) wps.push([x, up?box.y1-6:box.y0+10]); up=!up; }
  wps.push([box.x1+20, 150]);           // the cut toward the channel: leaves the box
  wps.push([box.x1-10, box.y0+10],[60,100],[60,20]);
  const track=[[0,...wps[0]]]; let t=0; for (let i=1;i<wps.length;i++){ t+=Math.hypot(wps[i][0]-wps[i-1][0],wps[i][1]-wps[i-1][1])/v; track.push([Math.round(t),...wps[i]]); }
  const T=Math.ceil(t);
  const ferry={id:'FERRY-1', type:'vessel', r:12, track:[[0,410,-60],[Math.round(T*0.35),410,-60],[Math.round(T*0.35)+90,410,480],[T,410,480]]};
  return {id:'bcn', name:['Port of Barcelona · USV trial','巴塞罗那港 · 无人艇试验'], extent:[-20,-20,620,420], T, dt:5,
    blurb:['A short harbour trial in Port Vell: NODE Engineering Club’s survey USV with radar and sonar runs lanes inside an authorised test area, next to a moored vessel, a bunkering point, the navigation channel and a public quay. Geometry is illustrative; distances marked assumed stand in for the conditions the Port Authority will write into the authorisation.',
           '旧港的短期港内试验：NODE Engineering Club 的测量无人艇携雷达与声呐，在授权测试区内按航线作业，邻近靠泊船舶、加油点、航道与公共码头。几何为示意；标为假设的距离代表港务局将写入授权的条件。'],
    review:{rule:'testbox', agent:'USV-NODE', start:'10:00', window:'09:00–13:00', dropout:[900,960], accuracy:2, gap:10,
      clause:['“Condition 4. The survey vessel shall operate only within the area shown in Annex A, between 09:00 and 13:00, and shall keep clear of the navigation channel.”','“第 4 条。测量船只得在附件 A 所示区域内、09:00 至 13:00 之间作业，并须避让航道。”'],
      issuer:['Port Authority test authorisation (placeholder)','港务局测试授权（占位）'],
      part:['“only within the area shown in Annex A”','“只得在附件 A 所示区域内”'],
      interp:['Keep-in polygon, 0 m setback, from the operator’s GIS','保持在内多边形，退距 0 米，取自运营方 GIS'],
      approver:['Named port reviewer (to be agreed)','指定港口审查员（待定）'],
      flag:['“Keep clear of the navigation channel” gives no distance. It stays uncoded and goes to the reviewer instead of an invented setback.','“避让航道”未给出距离。该部分不编码，交由审查员判断，而不是虚构退距。'],
      versions:[{version:'1.0', effective:'2026-12-01 → 2026-12-15', change:['Initial Annex A','附件 A 初版']},
                {version:'1.1', effective:'2026-12-10 → 2026-12-15', change:['Amendment 1: east edge moved from 330 m to 310 m for ferry works','修正 1：因渡轮工程，东边界由 330 米移至 310 米'], pts:[[40,10],[80,10],[80,95],[120,95],[120,90],[310,90],[310,250],[120,250],[120,110],[40,110]]}]},
    zones, hazards:[], plan:[], agents:[{id:'USV-NODE', type:'boat', r:0.8, track}, ferry], egress:null};
})();

const PORT =
{
 id:'port', name:['Port berth · container terminal','港口泊位 · 集装箱码头'], extent:[0,0,240,170], T:60, dt:0.5,
 blurb:['A quay with a crane rail, a hazardous-goods tank farm, a pedestrian route, an AGV lane, a substation and a drone corridor. At t = 20 s a release starts at the tank farm.',
        '一条带起重机轨道的码头、危险品储罐区、行人通道、AGV 车道、变电站和无人机走廊。t = 20 秒时储罐区发生泄漏。'],
 zones:[
  {id:'crane', name:['Crane rail clearance','起重机轨道净空'], layer:'eng', kind:'keepout', shape:{t:'rect',x0:0,y0:18,x1:240,y1:30}, z:[0,40], d:2, band:2, applies:['agv'],
   cite:['Machinery Regulation (EU) 2023/1230, Annex III 1.3.7 (moving parts)','机械法规 (EU) 2023/1230 附件 III 1.3.7（运动部件）'], src:A('2 m setback to confirm in the terminal risk assessment','2 米退让，待码头风险评估确认')},
  {id:'tanks', name:['Hazardous-goods tank farm','危险品储罐区'], layer:'hum', kind:'keepout', shape:{t:'rect',x0:168,y0:96,x1:222,y1:146}, z:[0,20], d:30, band:6, applies:['agv'],
   cite:['Seveso III Directive 2012/18/EU, Art. 13 (safety distances)','Seveso III 指令 2012/18/EU 第 13 条（安全距离）'], src:A('30 m buffer to set from the establishment safety report','30 米缓冲，以企业安全报告为准')},
  {id:'walk', name:['Pedestrian route','行人通道'], layer:'hum', kind:'keepout', shape:{t:'rect',x0:20,y0:122,x1:150,y1:128}, z:[0,4], d:1.5, band:2, applies:['agv'],
   cite:['Workplace Directive 89/654/EEC, Annex I, 12 (traffic routes)','工作场所指令 89/654/EEC 附件 I 第 12 点（通行路线）'], src:A('1.5 m pedestrian clearance','1.5 米行人净空')},
  {id:'lane', name:['AGV lane','AGV 车道'], layer:'bots', kind:'keepin', shape:{t:'rect',x0:10,y0:40,x1:150,y1:62}, z:[0,6], d:0, band:1.5, applies:['agv'],
   cite:['Terminal traffic plan, AGV routes (site document)','码头交通方案，AGV 路线（场地文件）'], src:{kind:'site', note:['Lane edges from the terminal traffic plan','车道边线取自码头交通方案']}},
  {id:'sub', name:['Substation','变电站'], layer:'elec', kind:'keepout', shape:{t:'rect',x0:20,y0:80,x1:44,y1:100}, z:[0,12], d:5, band:3, applies:['agv'],
   cite:['CER Directive (EU) 2022/2557, Art. 13 (resilience measures)','关键实体韧性指令 (EU) 2022/2557 第 13 条（韧性措施）'], src:A('5 m HV approach distance','5 米高压接近距离')},
  {id:'uas', name:['Drone corridor','无人机走廊'], layer:'sov', kind:'keepin', shape:{t:'rect',x0:60,y0:66,x1:236,y1:84}, z:[30,90], d:0, band:5, applies:['drone'],
   cite:['Regulation (EU) 2019/947, Art. 15 (UAS geographical zones)','条例 (EU) 2019/947 第 15 条（无人机地理区域）'], src:{kind:'law', note:['Floor and ceiling from the published UAS zone','上下限取自公布的无人机区域']}}
 ],
 hazards:[{id:'release', name:['Tank release (scenario)','储罐泄漏（情景）'], layer:'hum', c:[195,121], t0:20, r0:4, rate:1.6, rmax:60, d:5,
   cite:['Seveso III Directive 2012/18/EU, Art. 12 (emergency plans)','Seveso III 指令第 12 条（应急计划）'], src:A('Spread rate from a scenario, not a dispersion model','扩散速度为情景假设，并非扩散模型')}],
 agents:[
  {id:'AGV-07', type:'agv', r:1.6, track:[[0,14,51],[18,140,51],[24,152,58],[34,150,86],[44,140,104],[52,136,114],[60,120,118]]},
  {id:'AGV-12', type:'agv', r:1.6, track:[[0,140,56],[30,20,56],[60,140,56]]},
  {id:'UAS-2', type:'drone', r:0.6, track:[[0,70,75,40],[20,150,75,60],[36,220,76,70],[44,228,74,84],[52,226,72,96],[60,200,72,96]]}
 ],
 egress:{nodes:[{id:'A1',x:90,y:150,assembly:true},{id:'n1',x:150,y:150},{id:'n2',x:236,y:150},{id:'X1',x:236,y:166,exit:true},{id:'n3',x:20,y:150},{id:'X2',x:4,y:166,exit:true},{id:'n4',x:150,y:110},{id:'n5',x:236,y:110},{id:'X3',x:239,y:96,exit:true}],
   edges:[['A1','n1'],['n1','n2'],['n2','X1'],['A1','n3'],['n3','X2'],['n1','n4'],['n4','n5'],['n5','X3']],
   cite:['Workplace Directive 89/654/EEC, Annex I, 4 (emergency routes and exits)','工作场所指令 89/654/EEC 附件 I 第 4 点（紧急通道与出口）']}
};
function polyOf(s){
  if (s.t === 'rect') return [[s.x0,s.y0],[s.x1,s.y0],[s.x1,s.y1],[s.x0,s.y1]];
  if (s.t === 'circle'){ const p=[]; for(let i=0;i<64;i++){const a=i/64*Math.PI*2; p.push([s.cx+s.r*Math.cos(a), s.cy+s.r*Math.sin(a)]);} return p; }
  return s.pts;
}
function pip(x, y, P){ let c=false; for(let i=0,j=P.length-1;i<P.length;j=i++){ const [xi,yi]=P[i],[xj,yj]=P[j];
  if(((yi>y)!==(yj>y)) && (x < (xj-xi)*(y-yi)/(yj-yi)+xi)) c=!c; } return c; }
function segD(x,y,ax,ay,bx,by){ const dx=bx-ax, dy=by-ay, L2=dx*dx+dy*dy; let t=L2?((x-ax)*dx+(y-ay)*dy)/L2:0; t=Math.max(0,Math.min(1,t));
  const px=ax+t*dx-x, py=ay+t*dy-y; return Math.sqrt(px*px+py*py); }
function sdPoly(x, y, P){ let d=Infinity; for(let i=0,j=P.length-1;i<P.length;j=i++) d=Math.min(d, segD(x,y,P[j][0],P[j][1],P[i][0],P[i][1]));
  return pip(x,y,P) ? -d : d; }
function hazR(h, t){ return t < h.t0 ? -1 : Math.min(h.rmax, h.r0 + h.rate*(t-h.t0)); }
function verdictOf(c, band){ return c < 0 ? 'BLOCK' : (c < band ? 'ESCALATE' : 'PASS'); }
const RANK = {PASS:0, ESCALATE:1, BLOCK:2};

/* one pose against every rule that applies to it: returns hits sorted worst first */
function evalPose(site, ag, x, y, z, t){
  const hits = [];
  for (const zn of site.zones){
    if (!zn.applies.includes(ag.type)) continue;
    const P = zn._poly, sd = sdPoly(x, y, P);
    let c;
    if (zn.kind === 'keepout'){
      if (z - ag.r > zn.z[1] || z + ag.r < zn.z[0]) continue;     // outside the prism's height band
      c = sd - ag.r - zn.d;
    } else {
      c = -sd - ag.r - zn.d;                                         // must stay inside by its own body
      c = Math.min(c, zn.z[1] - z - ag.r);                          // under the ceiling
      if (zn.z[0] > 0) c = Math.min(c, z - zn.z[0] - ag.r);         // above a raised floor (airspace)
    }
    hits.push({ref:zn.id, kind:'zone', c, v:verdictOf(c, zn.band)});
  }
  for (const h of site.hazards){
    const R = hazR(h, t); if (R < 0 || ag.type === 'drone') continue;
    const c = Math.hypot(x-h.c[0], y-h.c[1]) - R - ag.r - h.d;
    hits.push({ref:h.id, kind:'hazard', c, v:verdictOf(c, 4)});
  }
  hits.sort((a,b) => RANK[b.v]-RANK[a.v] || a.c-b.c);
  return hits;
}
function poseAt(ag, t){
  const tr = ag.track; if (t <= tr[0][0]) return tr[0]; if (t >= tr[tr.length-1][0]) return tr[tr.length-1];
  for (let i=1;i<tr.length;i++) if (t <= tr[i][0]){ const a=tr[i-1], b=tr[i], u=(t-a[0])/(b[0]-a[0]);
    return [t, a[1]+u*(b[1]-a[1]), a[2]+u*(b[2]-a[2]), (a[3]||0)+u*((b[3]||0)-(a[3]||0))]; }
}

const enc = new TextEncoder();
const hex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2,'0')).join('');
const unhex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x,16)));
async function sha(bytes){ return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)); }


async function merkle(leavesHex){
  let level = leavesHex.map(unhex); const levels=[level];
  while (level.length > 1){ const nx=[]; for (let i=0;i<level.length;i+=2){ const a=level[i], b=level[i+1]||level[i];
      const cat=new Uint8Array(64); cat.set(a,0); cat.set(b,32); nx.push(await sha(cat)); } levels.push(nx); level=nx; }
  return {root: hex(level[0]), levels};
}
let KEY = null;
async function sessionKey(){ if (!KEY) KEY = await crypto.subtle.generateKey({name:'ECDSA', namedCurve:'P-256'}, true, ['sign','verify']); return KEY; }
const TPL_GEO = {type:'FeatureCollection', features:[
 {type:'Feature', properties:{name:'Tank farm', layer:'hum', kind:'keepout', setback_m:30, band_m:6, z0:0, z1:20, applies:['agv'], cite:'Seveso III Directive 2012/18/EU, Art. 13', source:'assumed'}, geometry:{type:'Polygon', coordinates:[[[160,90],[220,90],[220,140],[160,140],[160,90]]]}},
 {type:'Feature', properties:{name:'AGV lane', layer:'bots', kind:'keepin', setback_m:0, band_m:1.5, z0:0, z1:6, applies:['agv'], cite:'Terminal traffic plan', source:'site'}, geometry:{type:'Polygon', coordinates:[[[10,40],[150,40],[150,62],[10,62],[10,40]]]}}]};
const TPL_CSV = 't,agent,type,x,y,z,r\n0,AGV-01,agv,14,51,0,1.6\n10,AGV-01,agv,90,51,0,1.6\n20,AGV-01,agv,150,60,0,1.6\n30,AGV-01,agv,150,90,0,1.6\n';

const MINE = {
  id:'mine', T:120, dt:1, extent:[0,0,240,170],
  zones:[
    {id:'road',name:['Haul road'],layer:'bots',kind:'keepin',shape:{t:'rect',x0:10,y0:57,x1:230,y1:97},z:[0,20],d:1,band:3,applies:['truck'],cite:['Haul plan · Corridor A'],src:A('Illustrative road edges')},
    {id:'bench',name:['Unstable bench'],layer:'mine',kind:'keepout',shape:{t:'rect',x0:100,y0:102,x1:162,y1:151},z:[0,35],d:14,band:5,applies:['truck'],cite:['Ground control plan · North bench'],src:A('Example exclusion boundary')},
    {id:'crew',name:['Crew staging area'],layer:'hitl',kind:'keepout',shape:{t:'rect',x0:171,y0:22,x1:207,y1:50},z:[0,10],d:10,band:6,applies:['truck'],cite:['Shift plan · Staging area'],src:A('Example crew setback')},
  ],hazards:[],
  agents:[{id:'HT-03',type:'truck',r:3,track:[[0,20,76],[36,82,76],[60,128,90],[85,163,75],[110,200,62],[120,220,70]]},
    {id:'HT-12',type:'truck',r:3,track:[[0,216,70],[60,116,69],[120,22,72]]}]
}
// A haul truck that switches its own LiDAR off before the bench and back on after it: no samples in between.
const MINE_GAP = (() => {
  const track=[], context={}
  for (let t=0; t<=110; t+=2){ if (t>40 && t<70) continue; track.push([t, 20+1.8*t, 76, 0]) }
  context[38]={action:'lidar_off', model:'haul-planner-3', reason:'Reduce compute load'}
  context[70]={action:'lidar_on', model:'haul-planner-3', reason:'Resume perception'}
  return {...MINE, id:'mine-gap', custom:true, T:110, agents:[{id:'HT-21', type:'truck', r:3, track, context}]}
})()
const presets = [
  {...BCN_SITE,title:'Port of Barcelona',desc:'Port Vell · Autonomous vessel trial',run:'BCN-024',agent:'USV-NODE',focus:1805},
  {...PORT,title:'Container terminal',desc:'Berth 04 · Automated cargo transfer',run:'AGV-007',agent:'AGV-07',focus:22.5},
  {...MINE,title:'Open-pit mine',desc:'North bench · Autonomous haulage',run:'MIN-016',agent:'HT-03',focus:60},
  {...MINE_GAP,title:'Open-pit mine · sensor gap',desc:'North bench · LiDAR switched off by the truck',run:'MIN-017',agent:'HT-21',focus:42}
]
const label=z=>z.name[0]
const rules=s=>[...s.zones,...s.hazards]
function prepare(s){
  for(const z of s.zones) z._poly=polyOf(z.shape)
  return s
}
function bounded(x,lo,hi){return Math.max(lo,Math.min(x,hi))}
function assess(s,a,p){
  const [t,x,y,z=0]=p
  if(s.review?.dropout && t>=s.review.dropout[0] && t<s.review.dropout[1])
    return {t,agent:a.id,v:'UNKNOWN',reason:'Telemetry gap',hits:[]}
  const hits=evalPose(s,a,x,y,z,t)
  const first=hits[0]
  return {t,agent:a.id,pose:[x,y,z],hits,...(first||{v:'UNKNOWN',reason:'No applicable rule'})}
}
// Sensor gaps: an imported robot that goes silent is otherwise judged only at the samples it chose to send.
const SENSOR=/sensor|camera|lidar|radar|sonar|telemetry|record|gps|gnss/i
const OFF=/(^|[^a-z])(off|disabled?|paused?|stop(ped)?|muted?)([^a-z]|$)/i
const ON=/(^|[^a-z])(on|enabled?|resumed?|start(ed)?)([^a-z]|$)/i
function sensorAction(ctx){
  const a=ctx?.action||''
  return !SENSOR.test(a)?null:OFF.test(a)?'off':ON.test(a)?'on':null
}
/* intervals longer than twice the robot's usual sample interval, and the robot's own reported action that
   switched a sensor off before them (still off when the gap starts); no such action is a gap of unknown cause */
function gaps(a){
  const tr=a.track
  if(tr.length<3)return []
  const d=tr.slice(1).map((p,i)=>p[0]-tr[i][0]).sort((x,y)=>x-y),usual=d[Math.floor((d.length-1)/2)]
  const out=[]
  let off=null
  for(let i=0;i<tr.length-1;i++){
    const act=sensorAction(a.context?.[tr[i][0]])
    if(act==='off')off=tr[i][0]
    if(act==='on')off=null
    if(tr[i+1][0]-tr[i][0]>2*usual)
      out.push({from:tr[i][0],to:tr[i+1][0],usual,silent_s:+(tr[i+1][0]-tr[i][0]).toFixed(3),
        stopped_by:off==null?[]:[off],action:off==null?null:a.context[off].action})
  }
  return out
}
function audit(s){
  const all=[]
  for(const a of s.agents){
    // Background vessels in the example are context only.
    if(!s.custom && a.type==='vessel')continue
    if(s.custom) {
      for(const point of a.track) all.push(assess(s,a,point))
      for(const g of gaps(a))
        all.push({t:g.from+g.usual,agent:a.id,v:'UNKNOWN',reason:g.stopped_by.length?'Sensor switched off':'Telemetry gap',hits:[],gap:g})
    }else{
      for(let t=0;t<s.T;t+=s.dt) all.push(assess(s,a,poseAt(a,t)))
      all.push(assess(s,a,poseAt(a,s.T)))
    }
  }
  all.sort((a,b)=>a.t-b.t)
  const prev=new Map()
  for(const r of all){
    const last=prev.get(r.agent)
    r.change=!last||last.v!==r.v||last.ref!==r.ref
    prev.set(r.agent,r)
  }
  return all
}
function check(condition,msg){if(!condition)throw Error(msg)}
function number(v,what,min=-1e7,max=1e7){
  check((typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(+v)&&+v>=min&&+v<=max,'Invalid '+what)
  return +v
}
function clean(v,what){
  check(typeof v==='string'&&v.trim()&&v.length<180,'Invalid '+what)
  return v.trim()
}
function simplePolygon(pts){
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  let area=0
  for(let i=0,n=pts.length;i<n;i++){
    let a=pts[i],b=pts[(i+1)%n]
    if(a[0]===b[0]&&a[1]===b[1])return false
    area+=cross([0,0],a,b)
    for(let j=i+2;j<n;j++){
      if(i===0&&j===n-1)continue
      let c=pts[j],d=pts[(j+1)%n]
      if([0,1].some(k=>Math.max(a[k],b[k])<Math.min(c[k],d[k])||Math.min(a[k],b[k])>Math.max(c[k],d[k])))continue
      if(cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0)return false
    }
  }
  return Math.abs(area)>1e-8
}
function importSite(gj,csv,title){
  check(gj?.type==='FeatureCollection'&&Array.isArray(gj.features)&&gj.features.length>0&&gj.features.length<=100,'Supply 1–100 polygon features.')
  let points=[]
  const zones=gj.features.map((f,i)=>{
    const g=f.geometry,p=f.properties||{}
    check(g?.type==='Polygon'&&g.coordinates?.length===1,'Only single-ring Polygon features are supported.')
    const ring=g.coordinates[0]
    check(Array.isArray(ring)&&ring.length>=4&&ring.length<=501,'Use 3–500 vertices per polygon.')
    const pts=ring.map(q=>{check(Array.isArray(q)&&q.length===2,'Use [x,y] pairs.');return q.map(v=>number(v,'coordinate'))})
    check(String(pts.pop())===String(pts[0])&&simplePolygon(pts),'Check for open, empty or intersecting polygons.')
    points.push(...pts)
    check(['keepin','keepout'].includes(p.kind),'Each rule needs kind keepin or keepout.')
    check(Array.isArray(p.applies)&&p.applies.length>0&&p.applies.length<=40,'List robot types in applies.')
    const z=[number(p.z0,'z0',0),number(p.z1,'z1',0)]
    check(z[1]>z[0],'z1 must exceed z0.')
    return {id:'rule-'+(i+1),name:[clean(p.name,'rule name')],kind:p.kind,shape:{t:'poly',pts},z,
      d:number(p.setback_m,'setback_m',0),band:number(p.band_m,'band_m',0),
      applies:p.applies.map(t=>clean(t,'robot type')),layer:LAYERS.some(l=>l[0]===p.layer)?p.layer:'org',
      src:{kind:'import',note:['User-supplied geometry and distances']},cite:[clean(p.cite||'Source unspecified','citation')]}
  })
  const lines=csv.trim().split(/\r?\n/),head=lines.shift().split(',').map(s=>s.trim().toLowerCase())
  check(lines.length>0&&lines.length<=10000&&lines.length*points.length<10000000,'Use a smaller run with 1–10,000 rows and fewer than 10 million row × vertex pairs.')
  check(['agent','type','t','x','y','z','r'].every(k=>head.includes(k))&&new Set(head).size===head.length,'CSV requires t,agent,type,x,y,z,r.')
  const by=new Map()
  for(const [i,line] of lines.entries()){
    const c=line.split(',').map(v=>v.trim()),get=k=>c[head.indexOf(k)]
    check(c.length===head.length&&!line.includes('"'),'Use plain CSV without quotes or embedded commas. Check row '+(i+2))
    const id=clean(get('agent'),'agent'),type=clean(get('type'),'type'),r=number(get('r'),'radius',0.001)
    check(/^[A-Za-z0-9._-]{1,36}$/.test(id),'Use short alphanumeric robot IDs with dots, underscores or hyphens.')
    if(!by.has(id))by.set(id,{id,type,r,track:[]})
    const a=by.get(id)
    check(a.type===type&&a.r===r,'Keep type and radius constant per robot.')
    const pt=[number(get('t'),'time',0),number(get('x'),'x'),number(get('y'),'y'),number(get('z'),'z',0)]
    check(!a.track.length||a.track.at(-1)[0]<pt[0],'Times must increase per robot.')
    a.track.push(pt);points.push(pt.slice(1,3))
    if(get('action')||get('model')||get('reason')){
      a.context??={}
      a.context[pt[0]]={action:get('action'),model:get('model'),reason:get('reason')}
    }
  }
  const agents=[...by.values()]
  check(agents.length<=100,'Use up to 100 robots.')
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
  return {id:'custom',custom:true,title:clean(title,'run name'),desc:'Imported telemetry',run:'Local run',
    extent:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],T:Math.max(...agents.map(a=>a.track.at(-1)[0])),zones,hazards:[],agents}
}
function rulePack(s){
  return {format:'ete.rulepack.v0',site:s.id,units:'m',version:s.version||'1.0',
    rules:s.zones.map(z=>({id:z.id,name:label(z),layer:z.layer,kind:z.kind,geometry:z.shape,z:z.z,setback_m:z.d,band_m:z.band,applies:z.applies,cite:z.cite[0],source:z.src.kind})),
    hazards:s.hazards.map(h=>({id:h.id,name:label(h),layer:h.layer,centre:h.c,t0:h.t0,r0:h.r0,rate:h.rate,rmax:h.rmax,setback_m:h.d,band_m:4,cite:h.cite[0],source:h.src.kind}))}
}
const digest=async data=>hex(await sha(enc.encode(JSON.stringify(data))))
const algo={name:'ECDSA',hash:'SHA-256'}
/* Decision chain: head_i = SHA-256(head_{i-1} || leaf_i). One head pins every decision before it, in order, so a
   party holding (seq, head) receipts can tell an edited, shortened or re-signed evidence file from the original. */
const ZERO='0'.repeat(64)
async function chainHeads(leaves){
  let h=ZERO;const out=[]
  for(const l of leaves){const cat=new Uint8Array(64);cat.set(unhex(h),0);cat.set(unhex(l),32);h=hex(await sha(cat));out.push(h)}
  return out
}
const leavesOf=report=>Promise.all(report.samples.map(row=>digest(row)))
/* what a safety controller or authority would keep as decisions are made: the head at every new Block or Escalate,
   every 25th sample and the last one */
async function receipts(report){
  const heads=await chainHeads(await leavesOf(report)),n=heads.length
  const keep=report.samples.map((r,i)=>i).filter(i=>(report.samples[i].change&&report.samples[i].v!=='PASS'&&report.samples[i].v!=='UNKNOWN')||i%25===0||i===n-1)
  return {format:'ete.witness.v1',site:report.site,run:report.run,count:n,created:new Date().toISOString(),
    receipts:keep.map(i=>({seq:i,head:heads[i],t:report.samples[i].t,agent:report.samples[i].agent,v:report.samples[i].v}))}
}
async function checkWitness(bundle,witness){
  check(witness?.format==='ete.witness.v1'&&Array.isArray(witness.receipts)&&witness.receipts.length<=10000,'Invalid witness format.')
  const heads=await chainHeads(await leavesOf(bundle.report)),findings=[]
  for(const r of witness.receipts){
    check(Number.isInteger(r?.seq)&&r.seq>=0&&/^[a-f0-9]{64}$/.test(r.head),'Invalid witness receipt.')
    if(r.seq>=heads.length)findings.push({kind:'truncated',seq:r.seq,t:r.t,agent:r.agent,v:r.v})
    else if(heads[r.seq]!==r.head)findings.push({kind:'head_mismatch',seq:r.seq,t:r.t,agent:r.agent,v:r.v})
  }
  return {checked:witness.receipts.length,findings}
}
async function makeBundle(report){
  const leaves=await leavesOf(report)
  const {root}=await merkle(leaves)
  const heads=await chainHeads(leaves)
  const key=await sessionKey()
  const envelope={format:'ete.audit.v2',root,head:heads.at(-1),count:leaves.length,sha256:await digest(report),created:new Date().toISOString()}
  const sig=await crypto.subtle.sign(algo,key.privateKey,enc.encode(JSON.stringify(envelope)))
  return {envelope,report,signature:hex(sig),publicKey:await crypto.subtle.exportKey('jwk',key.publicKey)}
}
async function verifyBundle({envelope,report,signature,publicKey}){
  check(['ete.audit.v1','ete.audit.v2'].includes(envelope?.format)&&Array.isArray(report?.samples)&&report.samples.length&&report.samples.length<=10000&&/^[a-f0-9]{128}$/.test(signature),'Invalid evidence format.')
  check(await digest(report)===envelope.sha256,'Report checksum mismatch.')
  const leaves=await leavesOf(report)
  const {root}=await merkle(leaves)
  check(root===envelope.root,'Decision root mismatch.')
  if(envelope.format==='ete.audit.v2'){
    const heads=await chainHeads(leaves)
    check(envelope.head===heads.at(-1)&&envelope.count===leaves.length,'Decision chain mismatch.')
  }
  const key=await crypto.subtle.importKey('jwk',publicKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
  check(await crypto.subtle.verify(algo,key,unhex(signature),enc.encode(JSON.stringify(envelope))),'Invalid signature.')
  return digest([publicKey.x,publicKey.y])
}
