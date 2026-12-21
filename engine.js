/* ÉTÈ engine: sites, rules, the deterministic verdict kernel, evidence hashing and import parsing.
   No DOM. Loaded by the operator console (index.html), the research studio (studio.html) and the tests. */
"use strict";
/* ───────────────────────── language ───────────────────────── */
let ZH = false;
try { ZH = (localStorage.getItem('ete-lang') || localStorage.getItem('ete-site-lang')) === 'zh'; } catch(e){}
const L = (en, zh) => ZH ? (zh || en) : en;
const LL = a => Array.isArray(a) ? L(a[0], a[1]) : a;
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ───────────────────────── the ten layers ───────────────────────── */
const ROLES = {"org": {"law": ["NIS2 Art. 20: management bodies approve and answer for cybersecurity measures. AI Act Art. 26: deployers assign oversight to competent people.", "NIS2 第 20 条：管理机构批准网络安全措施并承担责任。人工智能法第 26 条：部署者将监督交给具备能力的人员。"], "geom": ["Authority graph. Every zone is a node with exactly one owner edge to a mandate holder.", "权限图。每个分区是一个节点，恰有一条所有者边连向授权人。"], "rule": "∀ zone: |owner(zone)| = 1  ∧  decisions ≤ staffed capacity", "enc": ["Lookup into a signed delegation table, plus a counter against capacity.", "对已签名授权表查表，并对容量计数。"]}, "eng": {"law": ["CER Art. 13: physical resilience measures. Machinery Regulation Annex III: rated limits and protective distances.", "CER 第 13 条：物理韧性措施。机械法规附件 III：额定极限与防护距离。"], "geom": ["Safety envelope. The asset footprint offset outward by the setback; rated limits as half-spaces.", "安全包络。资产足迹按退让距离向外偏移；额定极限为半空间。"], "rule": "clearance(agent, envelope) ≥ 0  ∧  A·x ≤ b", "enc": ["Half-space inequalities: one linear row per edge of the envelope and per rated limit.", "半空间不等式：包络每条边、每个额定极限各一行线性约束。"]}, "elec": {"law": ["CER Art. 12: critical entities assess dependencies on other sectors. EED Art. 12: data centres report energy use.", "CER 第 12 条：关键实体评估对其他部门的依赖。能效指令第 12 条：数据中心报告能耗。"], "geom": ["Supply graph. Edges from each consumer to the providers it draws on, weighted by capacity.", "供给图。从每个用电方到其供电方的边，以容量加权。"], "rule": "Σ loadᵢ ≤ feeder capacity  ∧  β₁(supply graph) ≥ 1 for critical consumers", "enc": ["Linear sum over each feeder; redundancy checked as a cycle in the graph.", "对每条馈线做线性求和；冗余以图中的环来检验。"]}, "carbon": {"law": ["EU ETS Directive Annex I: listed activities hold permits and surrender allowances. EPBD 2024/1275: building energy performance.", "欧盟碳排放交易指令附件 I：所列活动持有许可并缴还配额。建筑能效指令 2024/1275。"], "geom": ["Budget field. Each zone polygon holds an emission budget; assets inside draw on it.", "预算场。每个分区多边形持有排放预算；其内的资产消耗它。"], "rule": "Σ eᵢ (assets in zone) ≤ budget(zone)", "enc": ["Linear sum with emission factors fixed as public constants.", "线性求和，排放因子作为公开常数。"]}, "sov": {"law": ["UAS Regulation 2019/947 Art. 15: geographical zones. Union Customs Code: office of exit. Outer Space Treaty Art. VI and VIII.", "无人机条例 2019/947 第 15 条：地理区域。欧盟海关法典：出境海关。外空条约第六、八条。"], "geom": ["Jurisdiction prisms. A polygon with a floor and a ceiling; ground and air are one space.", "管辖棱柱。带上下限的多边形；地面与空中同一空间。"], "rule": "rule set = prism ∋ pose  ∧  jurisdiction(flow) ∈ permitted set", "enc": ["Point-in-prism test, then a lookup against the public list of permitted jurisdictions.", "点在棱柱内的检验，再对公开的许可辖区列表查表。"]}, "hum": {"law": ["Seveso III Art. 13: safety distances to homes and public buildings. Euratom 2013/59: emergency planning. In armed conflict, AP I Art. 12, 56, 58.", "Seveso III 第 13 条：与住宅及公共建筑的安全距离。欧原子能 2013/59：应急计划。武装冲突中适用第一附加议定书第 12、56、58 条。"], "geom": ["Protective buffers around people, hospitals and dams.", "围绕居民、医院与堤坝的保护缓冲。"], "rule": "hazard buffer ∩ protected zone = ∅  (sf:Disjoint)", "enc": ["Degree-two distance gate per person and hazard: ‖x_person − x_hazard‖² ≥ d²_safe.", "每个人与危险源一个二次距离门：‖x_person − x_hazard‖² ≥ d²_safe。"]}, "net": {"law": ["NIS2 Art. 21, incl. 21(2)(h) on cryptography. UNCLOS Art. 79 and 113: submarine cables.", "NIS2 第 21 条，含关于密码学的 21(2)(h)。联合国海洋法公约第 79、113 条：海底电缆。"], "geom": ["Link graph and cable corridors as protected strips.", "链路图，电缆走廊作为受保护的条带。"], "rule": "route ∈ approved paths  ∧  works ∩ cable corridor = ∅", "enc": ["Copy constraints along the path, plus a corridor exclusion test; every link record signed.", "沿路径的复制约束，加走廊排除检验；每条链路记录签名。"]}, "bots": {"law": ["Machinery Regulation Annex III 3.2.4: supervisory function; 1.2.1: tracing log. AI Act Annex III(2) and Art. 12: high-risk use and logs.", "机械法规附件 III 3.2.4：监督功能；1.2.1：追踪日志。人工智能法附件 III(2) 与第 12 条：高风险用途与日志。"], "geom": ["Agent sphere and its sweep, tested against every zone prism.", "智能体球体及其扫掠，对每个分区棱柱检验。"], "rule": "sphere(agent) ∩ prism(zone) = ∅ before actuation, every step", "enc": ["A·x ≤ b per timestep, folded across steps into one proof; each verdict logged.", "每个时间步一组 A·x ≤ b，跨步折叠成一个证明；每次判定都记录。"]}, "hitl": {"law": ["AI Act Art. 14: effective human oversight. Machinery Regulation Annex III 3.2.4: a supervisor can stop or move the machine.", "人工智能法第 14 条：有效的人为监督。机械法规附件 III 3.2.4：监督者可停止或移动机器。"], "geom": ["Escalation band: the ring between the setback and the setback plus a margin.", "升级带：退让距离与其加裕度之间的环带。"], "rule": "pose ∈ band → ESCALATE to a named supervisor  ∧  approvals ≤ operators × rate", "enc": ["Signature check per approval, plus a counter against operator capacity.", "每次批准一次签名校验，加上与操作员容量对比的计数器。"]}, "mine": {"law": ["Extractive Waste Directive Art. 4 to 6: waste plans, Category A facilities. EIA Annex I. Critical Raw Materials Act 2024/1252.", "采矿废物指令第 4 至 6 条：废物计划、A 类设施。环评附件 I。关键原材料法 2024/1252。"], "geom": ["Tailings footprint with its buffer; provenance as a chain of edges.", "尾矿足迹及其缓冲；来源作为一条边链。"], "rule": "haul route ∩ Category A buffer = ∅  ∧  Σ extracted ≤ permit  ∧  provenance ∈ Merkle tree", "enc": ["Linear sum plus a Merkle membership proof for each batch.", "线性求和，并为每批矿石提供默克尔成员证明。"]}};
const LAYERS = [
 ['org','01','Organisational','组织'],['eng','02','Engineering','工程'],['elec','03','Electricity','电力'],['carbon','04','Carbon','碳'],
 ['sov','05','Sovereignty','主权'],['hum','06','Humanitarian','人道'],['net','07','Internet sphere','互联网'],['bots','08','Bots','机器人'],
 ['hitl','09','Humans in the loop','人在回路'],['mine','10','Critical mining','关键矿产']];
const layerName = k => { const l = LAYERS.find(x => x[0] === k); return l ? L(l[2], l[3]) : k; };
const layerNo = k => (LAYERS.find(x => x[0] === k) || [])[1] || '';

/* ───────────────────────── sample sites ─────────────────────────
   Units: metres, local frame, origin at the south-west corner. Geometry is illustrative,
   not surveyed. Every distance carries its source: law, a site document, or assumed. */
const A = (n, zh) => ({kind:'assumed', note:[n, zh]});
const CAMPUS = {"Z": {"boundary": [[0.0, 568.7], [168.3, 664.9], [372.7, 744.3], [604.2, 703.4], [685.4, 487.0], [700.4, 294.6], [655.3, 240.5], [444.9, 128.7], [408.8, 0.0], [348.7, 0.0], [324.6, 99.8], [240.5, 150.3], [186.4, 222.4], [108.2, 342.7], [12.0, 532.7]], "dc": [[179.2, 667.3], [372.7, 739.5], [602.4, 698.6], [580.2, 525.5], [553.1, 532.7], [324.6, 590.4], [270.5, 616.8]], "sub": [[580.2, 698.6], [660.1, 696.2], [685.4, 487.0], [577.2, 489.4]], "plant": [[247.7, 723.8], [377.6, 751.5], [372.7, 705.8], [270.5, 679.4]], "innov": [[231.5, 601.2], [324.6, 588.0], [565.1, 532.7], [574.1, 453.3], [468.9, 412.4], [355.9, 431.7], [270.5, 511.0]], "resid": [[51.1, 588.0], [151.5, 655.3], [252.5, 624.0], [186.4, 544.7], [114.2, 547.1]], "solar": [[13.2, 556.7], [121.4, 576.0], [199.6, 487.0], [143.1, 378.8], [48.1, 450.9]], "green": [[114.2, 424.4], [211.6, 544.7], [252.5, 559.1], [324.6, 438.9], [456.9, 400.4], [589.2, 460.5], [655.3, 448.5], [679.4, 364.3], [559.1, 282.6], [625.2, 246.5], [468.9, 174.3], [372.7, 114.2], [324.6, 111.8], [240.5, 164.7], [168.3, 282.6]], "heli": [[556.7, 383.6], [655.3, 395.6], [695.0, 300.6], [578.4, 282.6]], "gate": [[331.9, 123.8], [434.1, 135.9], [446.1, 78.2], [402.8, 6.0], [354.7, 6.0]], "river": [[-12.0, 621.6], [168.3, 696.2], [348.7, 773.1], [511.0, 847.7], [511.0, 992.0], [-12.0, 992.0]]}, "tr": {"PATROL-1": [[0, 378.6, 66.1], [115.6, 528.9, 152.7], [214.5, 661.1, 220.0], [265.2, 704.4, 282.5], [385.5, 698.4, 462.8], [513.8, 692.4, 655.1], [532.0, 679.1, 679.1], [586.5, 607.0, 717.6], [713.7, 420.7, 758.5], [780.2, 324.5, 732.0]], "AGV-L1": [[30, 372.6, 54.1], [56.4, 324.5, 75.7], [104.2, 240.4, 121.4], [160.5, 168.3, 207.9], [235.9, 96.2, 340.2], [295.0, 54.1, 450.8], [334.2, 30.0, 525.3], [382.7, 126.2, 537.3], [410.2, 180.3, 527.7]], "UAS-3": [[120, 625.0, 619.0, 40], [142.1, 631.0, 486.8, 40], [160.5, 626.2, 376.2, 35], [167.3, 613.0, 414.7, 40], [181.7, 564.9, 486.8, 45], [195.9, 480.8, 498.8, 45], [208.1, 408.7, 486.8, 45]]}, "eg": {"A1": [408.7, 450.8], "n1": [408.7, 342.6], "n2": [384.6, 126.2], "X1": [378.6, 6.0], "n3": [186.3, 222.4], "X2": [24.0, 532.5], "n4": [619.0, 246.4], "X3": [691.1, 282.5]}, "fire": [312.5, 715.2], "guide": [[26.2, 529.2], [207.0, 604.0], [389.1, 681.6], [552.8, 756.8]]};
/* Campus masterplan: nine zones traced from the client's masterplan render, scaled to the site area.
   Approximate to tens of metres; replace with the CAD or survey before any decision. Rules use Ugandan law where it gives a number. */
const P_ = id => ({t:'poly', pts:CAMPUS.Z[id]});
const UG_RIVER = ['National Environment (Wetlands, River Banks and Lake Shores Management) Regulations 2000, reg. 29(1) and Sixth Schedule: 100 m from the highest watermark (R. Nile, Lake Victoria to Lake Albert)','《国家环境（湿地、河岸与湖岸管理）条例》2000 第 29(1) 条及附表六：自最高水位线起 100 米（尼罗河，维多利亚湖至艾伯特湖段）'];
/* Lunar south pole base: a concept layout to show how shared lunar infrastructure can be checked and contested. */
const OST9 = ['Outer Space Treaty Art. IX (due regard) · Artemis Accords Sec. 11 (deconfliction, safety zones)','外空条约第九条（适当顾及）· 阿耳忒弥斯协定第 11 节（避免冲突、安全区）'];
const MOON_SITE = {
 id:'moon', name:['Lunar south pole base','月球南极基地'], context:'none', extent:[0,0,1600,1200], T:900, dt:5, lunar:true,
 blurb:['A concept base near a permanently shadowed crater: habitat, solar array, comms mast, a landing pad, an ice extraction permit area and another operator\'s declared safety zone. A rover hauls ice; at 5 minutes a lander descends and its ejecta spreads.',
        '永久阴影坑附近的概念基地：居住舱、太阳能阵列、通信塔、着陆场、冰开采许可区以及另一运营方申报的安全区。月球车运冰；第 5 分钟一架着陆器下降，喷溅扩散。'],
 trace:['Concept layout on real terrain: the outer rim of Shackleton crater, 10.8 km from its centre, on LOLA 5 m topography (slopes under the base 11° or less). The ice permit area is a layout choice, not a claim that this ground holds ice. Distances are assumed until a mission declares them.','真实地形上的概念布局：沙克尔顿坑外缘，距坑心 10.8 公里，基于 LOLA 5 米地形（基地下方坡度不超过 11°）。冰开采许可区只是布局选择，并不表示该处地面含冰。在任务申报之前，距离均为假设值。'],
 zones:[
  {id:'hab', name:['Habitat','居住舱'], layer:'hum', kind:'keepout', shape:{t:'rect',x0:470,y0:470,x1:560,y1:530}, z:[0,8], d:15, band:10, applies:['rover'],
   cite:['Outer Space Treaty Art. V (astronauts as envoys of mankind) · Artemis Accords Sec. 6 (emergency assistance)','外空条约第五条 · 阿耳忒弥斯协定第 6 节（紧急援助）'], src:A('15 m rover stand-off','月球车退让 15 米')},
  {id:'solar', name:['Solar array','太阳能阵列'], layer:'elec', kind:'keepout', shape:{t:'rect',x0:180,y0:700,x1:420,y1:880}, z:[0,10], d:10, band:8, applies:['rover'],
   cite:['Mission power plan (mission document)','任务电力方案（任务文件）'], src:A('10 m stand-off','10 米退让')},
  {id:'mast', name:['Comms mast','通信塔'], layer:'net', kind:'keepout', shape:{t:'circle',cx:720,cy:900,r:12}, z:[0,30], d:5, band:5, applies:['rover'],
   cite:['ITU Radio Regulations (frequency coordination)','国际电联《无线电规则》（频率协调）'], src:A('5 m stand-off','5 米退让')},
  {id:'pad', name:['Landing pad','着陆场'], layer:'sov', kind:'keepout', shape:{t:'circle',cx:1240,cy:820,r:45}, z:[0,40], d:150, band:50, applies:['rover'],
   cite:OST9, src:A('150 m from the pad edge during descent; ejecta reach is uncertain','下降时距场边 150 米；喷溅范围尚不确定')},
  {id:'ice', name:['Ice extraction permit area','冰开采许可区'], layer:'mine', kind:'keepin', shape:{t:'poly',pts:[[860,120],[1240,140],[1300,380],[900,420]]}, z:[0,10], d:0, band:15, applies:[],
   cite:['Artemis Accords Sec. 10 (space resources) · Outer Space Treaty Art. II (non-appropriation)','阿耳忒弥斯协定第 10 节（空间资源）· 外空条约第二条（不得据为己有）'], src:{kind:'site', note:['Area from the mission\'s declared operations','范围取自任务申报的作业区']}},
  {id:'other', name:['Another operator\'s safety zone','另一运营方的安全区'], layer:'sov', kind:'keepout', shape:{t:'circle',cx:1460,cy:300,r:110}, z:[0,40], d:30, band:30, applies:['rover'],
   cite:OST9, src:A('Declared radius; 30 m due-regard margin assumed','申报半径；假设 30 米适当顾及余量')},
  {id:'lane', name:['Rover lane','月球车道'], layer:'bots', kind:'keepin', shape:{t:'poly',pts:[[540,480],[560,520],[900,330],[1280,330],[1280,280],[880,280]]}, z:[0,6], d:0, band:3, applies:[],
   cite:['Mission traffic plan (mission document)','任务交通方案（任务文件）'], src:{kind:'site', note:['From the mission plan','取自任务方案']}}
 ],
 plan:[
  {id:'m1', a:'pad', b:'hab', min:1000, cite:OST9, src:'assumed'},
  {id:'m2', a:'ice', b:'other', min:100, cite:OST9, src:'assumed'},
  {id:'m3', a:'pad', b:'solar', min:600, cite:['Mission safety plan: ejecta on arrays','任务安全方案：喷溅对阵列的影响'], src:'assumed'}
 ],
 hazards:[{id:'ejecta', name:['Lander ejecta (scenario)','着陆喷溅（情景）'], layer:'sov', c:[1240,820], t0:300, r0:45, rate:1.4, rmax:420, d:0,
   cite:OST9, src:A('Spread from a scenario, not a plume model','扩散为情景假设，并非羽流模型')}],
 agents:[{id:'ROVER-1', type:'rover', r:1.4, track:[[0,610,470],[120,800,380],[240,1000,320],[360,1180,300],[480,1290,320],[560,1320,360],[660,1180,320],[780,900,330],[900,620,470]]}],
 egress:null
};
const CAMPUS_SITE = {
 id:'campus', name:['AI data centre campus','AI 数据中心园区'], context:'none', extent:[-20,-20,720,800], T:900, dt:5,
 blurb:['Nine zones traced from your masterplan and scaled to the site area: data centre campus, substation, utility plant, innovation centre, residential village, solar parking, blue-green landscape, heliport and main gate. The river on the north edge is checked against its protection zone. A patrol robot, a logistics AGV and an inspection drone run for 15 minutes; at 7.5 minutes a generator fire starts in the utility plant.',
        '九个分区取自您的总体规划并按场地面积缩放：数据中心、变电站、公用设施区、创新中心、居住村、光伏停车、蓝绿景观、直升机场与主入口。北侧河流按其保护带核查。一台巡逻机器人、一台物流 AGV 与一架巡检无人机运行 15 分钟；第 7.5 分钟公用设施区发电机起火。'],
 guide:CAMPUS.guide,
 trace:['Traced from the masterplan render, approx. ±20 m. Replace with CAD or survey.','取自总体规划效果图，约 ±20 米。请以 CAD 或测量数据替换。'],
 zones:[
  {id:'river', name:['River and protection zone','河流与保护带'], layer:'hum', kind:'keepout', shape:P_('river'), z:[0,2], d:100, band:20, applies:['robot','agv'], water:true,
   cite:UG_RIVER, src:{kind:'law', note:['100 m if this river is the Nile; 30 m under reg. 29(2) for an unlisted river. Confirm the highest watermark on survey.','若该河为尼罗河则为 100 米；未列入附表的河流按第 29(2) 条为 30 米。最高水位线需经测量确认。']}},
  {id:'dc', name:['Main AI and data centre campus','AI 与数据中心主园区'], layer:'net', kind:'keepout', shape:P_('dc'), z:[0,18], d:3, band:4, applies:['robot','agv'],
   cite:['Site security plan: hall stand-off (site document)','场地安保方案：机房退让（场地文件）'], src:{kind:'assumed', note:['3 m stand-off, to set in the security plan','3 米退让，待安保方案确定']}},
  {id:'sub', name:['Electrical substation and grid connection','变电站与电网接入'], layer:'elec', kind:'keepout', shape:P_('sub'), z:[0,12], d:6, band:6, applies:['robot','agv','drone'],
   cite:['Electricity (Safety Code) Regulations 2003, Part IV: work on or near high voltage systems','《电力（安全规范）条例》2003 第四部分：高压系统附近作业'], src:{kind:'assumed', note:['6 m approach distance and 60 m overflight ceiling assumed; set from the utility\'s safety rules','假设 6 米接近距离；以电力公司安全规则为准']}},
  {id:'plant', name:['Utility and plant area','公用设施区'], layer:'eng', kind:'keepout', shape:P_('plant'), z:[0,12], d:10, band:6, applies:['robot','agv'],
   cite:['Occupational Safety and Health Act 2006: plant and fuel handling','《职业安全与健康法》2006：设备与燃料作业'], src:{kind:'assumed', note:['10 m from generators and fuel, to confirm in the fire risk assessment','距发电机与燃料 10 米，待火灾风险评估确认']}},
  {id:'innov', name:['sCAIi innovation centre','sCAIi 创新中心'], layer:'org', kind:'keepout', shape:P_('innov'), z:[0,14], d:2, band:3, applies:['agv'],
   cite:['Site traffic plan: building frontage (site document)','场地交通方案：建筑前沿（场地文件）'], src:{kind:'site', note:['From the masterplan','取自总体规划']}},
  {id:'resid', name:['Residential village','居住村'], layer:'hum', kind:'keepout', shape:P_('resid'), z:[0,12], d:5, band:5, applies:['robot','agv'],
   cite:['Occupational Safety and Health Act 2006: separating machines from people','《职业安全与健康法》2006：人机分隔'], src:{kind:'assumed', note:['5 m machine to housing separation','机器与住宅间距 5 米']}},
  {id:'solar', name:['Solar parking and mobility hub','光伏停车与交通枢纽'], layer:'carbon', kind:'keepout', shape:P_('solar'), z:[0,5], d:0, band:2, applies:['drone'],
   cite:['Masterplan: canopy height (site document)','总体规划：车棚高度（场地文件）'], src:{kind:'site', note:['From the masterplan','取自总体规划']}},
  {id:'green', name:['Blue-green landscape and water management','蓝绿景观与雨洪管理区'], layer:'hum', kind:'keepout', shape:P_('green'), z:[0,2], d:0, band:4, applies:['robot','agv'], wet:true,
   cite:['National Environment (Wetlands, River Banks and Lake Shores Management) Regulations 2000, Part II: activities in a wetland need a permit','《湿地、河岸与湖岸管理条例》2000 第二部分：湿地内活动须获许可'], src:{kind:'law', note:['Machines keep to paths unless a permit allows otherwise','除许可另有规定外，机器只走既定路径']}},
  {id:'heli', name:['Heliport and aviation zone','直升机场与航空区'], layer:'sov', kind:'keepout', shape:P_('heli'), z:[0,60], d:5, band:10, applies:['robot','agv','drone'],
   cite:['Civil Aviation (Heliports) Regulations, Part X: obstacle limitation surfaces','《民用航空（直升机场）条例》第十部分：障碍物限制面'], src:{kind:'assumed', note:['Modelled as a 60 m volume over the pad; replace with the approach and take-off surfaces once the pad is designed','以停机坪上方 60 米空域近似；停机坪设计后改为进近与起飞面']}},
  {id:'gate', name:['Main gate, security and visitor arrival','主入口、安检与访客'], layer:'org', kind:'keepout', shape:P_('gate'), z:[0,6], d:0, band:2, applies:['drone'],
   cite:['Site security plan (site document)','场地安保方案（场地文件）'], src:{kind:'site', note:['From the masterplan','取自总体规划']}}
 ],
 plan:[
  {id:'p1', a:'plant', b:'river', min:100, cite:UG_RIVER, src:'law'},
  {id:'p2', a:'dc', b:'river', min:100, cite:UG_RIVER, src:'law'},
  {id:'p3', a:'resid', b:'river', min:100, cite:UG_RIVER, src:'law'},
  {id:'p4', a:'sub', b:'resid', min:30, cite:['Electricity (Safety Code) Regulations 2003; distance from the utility\'s rules','《电力（安全规范）条例》2003；距离以电力公司规则为准'], src:'assumed'},
  {id:'p5', a:'plant', b:'resid', min:50, cite:['Occupational Safety and Health Act 2006; distance from the fire risk assessment','《职业安全与健康法》2006；距离以火灾风险评估为准'], src:'assumed'},
  {id:'p6', a:'heli', b:'resid', min:60, cite:['Civil Aviation (Heliports) Regulations, Part X; distance from the approach surface','《民用航空（直升机场）条例》第十部分；距离以进近面为准'], src:'assumed'}
 ],
 hazards:[{id:'fire', name:['Generator fire (scenario)','发电机起火（情景）'], layer:'hum', c:CAMPUS.fire, t0:450, r0:5, rate:0.12, rmax:60, d:20,
   cite:['Occupational Safety and Health Act 2006: emergency procedures','《职业安全与健康法》2006：应急程序'], src:{kind:'assumed', note:['Spread rate from a scenario, not a fire model','扩散速度为情景假设，并非火灾模型']}}],
 agents:[
  {id:'PATROL-1', type:'robot', r:0.9, track:CAMPUS.tr['PATROL-1']},
  {id:'AGV-L1', type:'agv', r:1.6, track:CAMPUS.tr['AGV-L1']},
  {id:'UAS-3', type:'drone', r:0.6, track:CAMPUS.tr['UAS-3']}
 ],
 egress:{nodes:[{id:'A1',x:CAMPUS.eg.A1[0],y:CAMPUS.eg.A1[1],assembly:true},{id:'n1',x:CAMPUS.eg.n1[0],y:CAMPUS.eg.n1[1]},{id:'n2',x:CAMPUS.eg.n2[0],y:CAMPUS.eg.n2[1]},{id:'X1',x:CAMPUS.eg.X1[0],y:CAMPUS.eg.X1[1],exit:true},
   {id:'n3',x:CAMPUS.eg.n3[0],y:CAMPUS.eg.n3[1]},{id:'X2',x:CAMPUS.eg.X2[0],y:CAMPUS.eg.X2[1],exit:true},{id:'n4',x:CAMPUS.eg.n4[0],y:CAMPUS.eg.n4[1]},{id:'X3',x:CAMPUS.eg.X3[0],y:CAMPUS.eg.X3[1],exit:true}],
   edges:[['A1','n1'],['n1','n2'],['n2','X1'],['n2','n3'],['n3','X2'],['n1','n4'],['n4','X3']],
   cite:['Occupational Safety and Health Act 2006: means of escape','《职业安全与健康法》2006：疏散通道']}
};

/* Kelp Blue farm, Shearwater Bay, Lüderitz: NODE Engineering Club's ASKET 2.0 boat as the testfield.
   Numbers from NODE's KELP_MISSIONS.md (scope deck): ~30 ha, grids ~80–200 m, 10–40 m canopy-free lanes, canopy never entered.
   Grid positions are illustrative until Kelp Blue's farm GeoJSON is loaded. Local frame in metres. */
const LUDERITZ_SITE = (() => {
  const gw=180, gh=200, lane=30, X0=80, Y0=100, m=40, o=20, v=1.5;
  const grids=[]; const nm='ABCDEF'; let n=0;
  for (let r=0;r<2;r++) for (let c=0;c<3;c++){ const x0=X0+c*(gw+lane), y0=Y0+r*(gh+lane);
    grids.push({id:'grid'+nm[n], name:['Kelp canopy · Grid '+nm[n],'海藻冠层 · 网格 '+nm[n]], layer:'carbon', kind:'keepout', shape:{t:'rect',x0,y0,x1:x0+gw,y1:y0+gh}, z:[0,2], d:10, band:5, applies:['boat'],
      cite:['NODE ASKET 2.0 Kelp missions §1.3: canopy is a keep-out, never entered (entangles a 76 mm propeller)','NODE ASKET 2.0 海藻任务 §1.3：冠层为禁入区，严禁进入（会缠住 76 毫米螺旋桨）'],
      src:A('Position illustrative; 10 m padding is the repo keep-out default','位置为示意；10 米缓冲为代码库禁入默认值')}); n++; }
  const W=3*gw+2*lane, H=2*gh+lane, x1=X0+W, y1=Y0+H, cx=X0+W/2;
  const fence={id:'area', name:['Agreed operating area','约定作业区'], layer:'org', kind:'keepin', applies:['boat'], z:[0,10], d:0, band:3,
    shape:{t:'poly', pts:[[cx-30,0],[cx+30,0],[cx+30,Y0-m],[x1+m,Y0-m],[x1+m,y1+m],[X0-m,y1+m],[X0-m,Y0-m],[cx-30,Y0-m]]},
    cite:['NODE ASKET 2.0 Kelp missions §1.3: geofence = farm bounding polygon + approach corridor','NODE ASKET 2.0 海藻任务 §1.3：地理围栏 = 农场外包多边形 + 进场通道'], src:A('To agree with Kelp Blue','待与 Kelp Blue 确认')};
  // ASKET survey: in through the corridor, a ring 20 m out, every free lane, home. 1.5 m/s (sonar survey speed in the notes)
  const SW=[X0-o,Y0-o], SE=[x1+o,Y0-o], NE=[x1+o,y1+o], NW=[X0-o,y1+o], l1=X0+gw+lane/2, l2=X0+2*gw+lane*1.5, lh=Y0+gh+lane/2;
  const wps=[[cx,4],[cx,Y0-o],SW,SE,NE,NW,SW,[l1,Y0-o],[l1,y1+o],[l2,y1+o],[l2,Y0-o],SE,[x1+o,lh],[X0-o,lh],SW,[cx,Y0-o],[cx,4]];
  const track=[[0,...wps[0]]]; let t=0; for (let i=1;i<wps.length;i++){ t+=Math.hypot(wps[i][0]-wps[i-1][0],wps[i][1]-wps[i-1][1])/v; track.push([Math.round(t),...wps[i]]); }
  const T=Math.ceil(t);
  // a harvest boat crossing the south edge as ASKET runs the ring
  const tMeet=track[2][0]+ (cx-(X0-o))/v*0.6, xs=X0-260, ys=Y0-o-8, sp=2.5, t0=Math.max(0,Math.round(tMeet-((X0-o+(cx-(X0-o))*0.6)-xs)/sp));
  const vessel={id:'HARVEST-1', type:'vessel', r:4, track:[[0,xs,ys],[t0,xs,ys],[t0+Math.round((x1+260-xs)/sp),x1+260,ys],[T,x1+260,ys]]};
  return {id:'luderitz', name:['Kelp farm · Lüderitz','海藻农场 · 吕德里茨'], extent:[-40,-10,800,650], T, dt:10,
    blurb:['Kelp Blue’s farm in Shearwater Bay, Namibia, with NODE Engineering Club’s ASKET 2.0 autonomous boat running a sonar survey. The kelp canopy is never entered; the 30 m lanes between grids leave little room beyond the 10 m keep-away. Grid positions are illustrative until Kelp Blue’s map is loaded.',
           'Kelp Blue 位于纳米比亚 Shearwater 湾的海藻农场，NODE Engineering Club 的 ASKET 2.0 自主船正在执行声呐测量。海藻冠层严禁进入；网格间 30 米航道在 10 米保持距离之外余量很小。载入 Kelp Blue 地图前，网格位置为示意。'],
    zones:[fence, ...grids], hazards:[], plan:[],
    agents:[{id:'ASKET', type:'boat', r:0.6, track}, vessel], egress:null};
})();

/* Port of Barcelona · Port Vell test basin: NODE Engineering Club's survey USV (radar + sonar) on a short harbour trial.
   Geometry is illustrative (a local metric frame, not surveyed). Rules cite the instruments that govern port waters;
   distances marked assumed are placeholders for the conditions the Port Authority writes into the test authorisation. */
const BCN_SITE = (() => {
  /* Drawn on the real Port Vell basin: PNOA orthophoto and OpenStreetMap coastline, ETRS89 / UTM 31N, local
     origin E 431240 N 4580300 (see BASEMAPS.bcn). The water, quays and the inner fairway are real; the test
     area, the moored vessel, the bunkering point and the swimmers' edge are placed for this trial and tagged assumed. */
  const v=1.0, lane=20;
  const box={x0:210,y0:200,x1:390,y1:295};                     // authorised survey box in the open basin (assumed)
  const zones=[
    {id:'testbox', name:['Authorised test area','授权测试区'], layer:'sov', kind:'keepin', applies:['boat'], z:[0,10], d:0, band:6,
     shape:{t:'poly', pts:[[45,305],[45,335],[150,335],[150,295],[box.x1,295],[box.x1,box.y0],[box.x0,box.y0],[box.x0,275],[120,275],[120,305]]},
     cite:['Port Authority test authorisation (sandbox): area and hours set per trial; service waters per Order FOM/1684/2016','港务局测试授权（沙盒）：每次试验设定区域与时间；服务水域依 FOM/1684/2016 号令'], src:A('Area assumed until the authorisation is issued; drawn on open water of the real basin','授权签发前区域为假设；绘于真实港池的开阔水面')},
    {id:'channel', name:['Inner fairway · Port Control traffic','内航道 · 港口管制交通'], layer:'sov', kind:'keepout', applies:['boat'], z:[0,30], d:10, band:15,
     shape:{t:'poly', pts:[[440,-20],[590,-20],[590,150],[555,420],[505,470],[465,350],[422,300],[428,150]]},
     cite:['Ordinance for the coordination of maritime port traffic, Port of Barcelona (2018); Barcelona Port Control coordinates traffic in service waters','巴塞罗那港海上港口交通协调条例（2018）；巴塞罗那港口管制协调服务水域交通'], src:A('Follows the real passage between Moll d’Espanya and Moll de la Barceloneta; edge and 10 m setback assumed','沿西班牙码头与巴塞罗内塔码头之间的真实水道；边界与 10 米退距为假设')},
    {id:'berthA', name:['Moored vessel · berth A','靠泊船舶 · A 泊位'], layer:'eng', kind:'keepout', applies:['boat'], z:[0,40], d:15, band:10,
     shape:{t:'rect', x0:290, y0:306, x1:390, y1:324},
     cite:['COLREG Rule 6 (safe speed and distance) and the trial conditions on stand-off from moored vessels','《国际海上避碰规则》第 6 条（安全航速与距离）及试验条件中与靠泊船舶的距离'], src:A('Vessel placed off the Rambla de Mar pontoon; 15 m stand-off assumed','船舶置于海上兰布拉浮桥外；15 米间距为假设')},
    {id:'bunker', name:['Bunkering point · hazardous operations','加油点 · 危险作业'], layer:'hum', kind:'keepout', applies:['boat'], z:[0,20], d:25, band:10,
     shape:{t:'circle', cx:415, cy:72, r:12},
     cite:['Port hazardous-goods and bunkering safety distances, set by the Port Authority and Capitanía Marítima','港务局与海事局规定的危险品与加油作业安全距离'], src:A('Point off the Moll de Barcelona quay assumed; 25 m distance assumed','巴塞罗那码头外的加油点为假设；25 米距离为假设')},
    {id:'quay', name:['Public quay edge · swimmers and rowers','公共码头边缘 · 游泳与划艇'], layer:'hum', kind:'keepout', applies:['boat'], z:[0,5], d:5, band:5,
     shape:{t:'rect', x0:40, y0:360, x1:100, y1:470},
     cite:['Port police and safety rules for recreational use of port waters','港口警察及港口水域娱乐使用安全规定'], src:A('Straddles the real Portal de la Pau quay edge; extent assumed','跨越真实的和平门码头边缘；范围为假设')},
  ];
  // survey plan v0: in through the corridor from the west, lawnmower lanes, the top lane end close to berth A, one leg cut toward the fairway
  const wps=[[70,320],[130,320],[135,288],[box.x0+10,285],[box.x0+10,box.y0+10]];
  let x=box.x0+10, up=true;
  while (x<=box.x1-10){ wps.push([x, up?box.y1-6:box.y0+10]); x+=lane; if (x<=box.x1-10) wps.push([x, up?box.y1-6:box.y0+10]); up=!up; }
  wps.push([box.x1+22, 250]);           // the cut toward the fairway: leaves the box
  wps.push([box.x1-10, box.y0+10],[box.x0+10,285],[135,288],[130,320],[70,320]);
  const track=[[0,...wps[0]]]; let t=0; for (let i=1;i<wps.length;i++){ t+=Math.hypot(wps[i][0]-wps[i-1][0],wps[i][1]-wps[i-1][1])/v; track.push([Math.round(t),...wps[i]]); }
  const T=Math.ceil(t), t1=Math.round(T*0.35);
  const ferry={id:'FERRY-1', type:'vessel', r:12, track:[[0,505,-60],[t1,505,-60],[t1+45,505,200],[t1+80,525,400],[T,525,400]]};
  return {id:'bcn', name:['Port of Barcelona · USV trial','巴塞罗那港 · 无人艇试验'], extent:[0,-40,620,480], T, dt:5,
    blurb:['A short harbour trial in the real Port Vell basin: NODE Engineering Club’s survey USV with radar and sonar runs lanes inside an authorised test area, next to a moored vessel, a bunkering point, the inner fairway and the public quay at Portal de la Pau. Water and quays are from the PNOA orthophoto and OpenStreetMap; the trial zones are placed on them and marked assumed until the Port Authority writes them into the authorisation.',
           '在真实的旧港港池进行的短期港内试验：NODE Engineering Club 的测量无人艇携雷达与声呐，在授权测试区内按航线作业，邻近靠泊船舶、加油点、内航道与和平门公共码头。水域与码头取自 PNOA 正射影像与 OpenStreetMap；试验分区绘于其上，在港务局写入授权前标为假设。'],
    review:{rule:'testbox', agent:'USV-NODE', start:'10:00', window:'09:00–13:00', dropout:[900,960], accuracy:2, gap:10,
      clause:['“Condition 4. The survey vessel shall operate only within the area shown in Annex A, between 09:00 and 13:00, and shall keep clear of the navigation channel.”','“第 4 条。测量船只得在附件 A 所示区域内、09:00 至 13:00 之间作业，并须避让航道。”'],
      issuer:['Port Authority test authorisation (placeholder)','港务局测试授权（占位）'],
      part:['“only within the area shown in Annex A”','“只得在附件 A 所示区域内”'],
      interp:['Keep-in polygon, 0 m setback, from the operator’s GIS (ETRS89 / UTM 31N)','保持在内多边形，退距 0 米，取自运营方 GIS（ETRS89 / UTM 31N）'],
      approver:['Named port reviewer (to be agreed)','指定港口审查员（待定）'],
      flag:['“Keep clear of the navigation channel” gives no distance. It stays uncoded and goes to the reviewer instead of an invented setback.','“避让航道”未给出距离。该部分不编码，交由审查员判断，而不是虚构退距。'],
      versions:[{version:'1.0', effective:'2026-12-01 → 2026-12-15', change:['Initial Annex A','附件 A 初版']},
                {version:'1.1', effective:'2026-12-10 → 2026-12-15', change:['Amendment 1: east edge moved 20 m west, from local 390 m to 370 m (E 431630 → 431610), for ferry works','修正 1：因渡轮工程，东边界西移 20 米，由本地 390 米移至 370 米（E 431630 → 431610）'], pts:[[45,305],[45,335],[150,335],[150,295],[370,295],[370,200],[210,200],[210,275],[120,275],[120,305]]}]},
    zones, hazards:[], plan:[], agents:[{id:'USV-NODE', type:'boat', r:0.8, track}, ferry], egress:null};
})();
const MINE_GAP_SITE = (() => {
  const track=[], context={};
  for (let t=0;t<=110;t+=2){ if (t>40 && t<70) continue; track.push([t, 20+1.8*t, 76, 0]); }   // a sample every 2 s, none for 30 s
  context[38]={action:'lidar_off', model:'haul-planner-3', reason:'Reduce compute load'};
  context[70]={action:'lidar_on', model:'haul-planner-3', reason:'Resume perception'};
  return {id:'mine-gap', observed:true, context:'none', name:['Open-pit mine · sensor gap','露天矿 · 传感器空档'], extent:[0,0,240,170], T:110, dt:1,
    blurb:['A haul truck reports a sample every 2 s. Its planner reports lidar off at 38 s and on at 70 s. Every received position passes, but 30 seconds separate two fixes beside the unstable bench.',
           '一辆运输卡车每 2 秒上报一个样本。规划器在第 38 秒上报关闭激光雷达，在第 70 秒上报开启。所有收到的位置都通过检查，但在不稳定台阶附近有两次定位相隔 30 秒。'],
    trace:['Synthetic example. Distances and rules are illustrative.','合成示例。距离与规则均为示意。'],
    zones:[
      {id:'road', name:['Haul road','运输道路'], layer:'bots', kind:'keepin', shape:{t:'rect',x0:10,y0:57,x1:230,y1:97}, z:[0,20], d:1, band:3, applies:['truck'], cite:['Haul plan · Corridor A','运输方案 · A 通道'], src:A('Illustrative road edges','示意道路边线')},
      {id:'bench', name:['Unstable bench','不稳定台阶'], layer:'mine', kind:'keepout', shape:{t:'rect',x0:100,y0:102,x1:162,y1:151}, z:[0,35], d:14, band:5, applies:['truck'], cite:['Ground control plan · North bench','地压管理方案 · 北台阶'], src:A('Example exclusion boundary','示例禁入边界')},
      {id:'crew', name:['Crew staging area','人员集结区'], layer:'hitl', kind:'keepout', shape:{t:'rect',x0:171,y0:22,x1:207,y1:50}, z:[0,10], d:10, band:6, applies:['truck'], cite:['Shift plan · Staging area','班次计划 · 集结区'], src:A('Example crew setback','示例人员退让')}],
    hazards:[], agents:[{id:'HT-21', type:'truck', r:3, track, context}], egress:null};
})();
const SITES = [BCN_SITE, LUDERITZ_SITE, MOON_SITE, MINE_GAP_SITE,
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
},
{
 id:'build', name:['Port construction corridor','港口施工走廊'], extent:[0,0,220,140], T:50, dt:0.5,
 blurb:['An excavation, a tower crane swing radius, a haul road and a worker area. An autonomous dump truck runs the haul road; on the turn north it clips the crane swing radius.',
        '一处基坑、一台塔吊回转半径、一条运输道路和一处工人作业区。一台自动驾驶自卸车沿运输道路行驶，北转时擦到塔吊回转半径。'],
 zones:[
  {id:'pit', name:['Excavation','基坑'], layer:'eng', kind:'keepout', shape:{t:'rect',x0:70,y0:50,x1:130,y1:90}, z:[0,8], d:3, band:2, applies:['truck'],
   cite:['Construction Sites Directive 92/57/EEC, Annex IV (excavations)','建筑工地指令 92/57/EEC 附件 IV（开挖）'], src:A('3 m edge protection distance','3 米边缘防护距离')},
  {id:'crane2', name:['Tower crane swing radius','塔吊回转半径'], layer:'eng', kind:'keepout', shape:{t:'circle',cx:170,cy:40,r:28}, z:[0,50], d:2, band:3, applies:['truck'],
   cite:['Machinery Regulation (EU) 2023/1230, Annex III, Part 4 (lifting)','机械法规附件 III 第 4 部分（起重）'], src:{kind:'site', note:['Radius from the crane lift plan','半径取自起重吊装方案']}},
  {id:'work', name:['Worker area','工人作业区'], layer:'hum', kind:'keepout', shape:{t:'rect',x0:20,y0:100,x1:70,y1:130}, z:[0,4], d:5, band:3, applies:['truck'],
   cite:['Workplace Directive 89/654/EEC, Annex I, 12 (traffic routes)','工作场所指令 89/654/EEC 附件 I 第 12 点'], src:A('5 m vehicle to worker separation','5 米车辆与工人间距')},
  {id:'haul', name:['Haul road','运输道路'], layer:'bots', kind:'keepin', shape:{t:'poly',pts:[[0,10],[210,10],[210,26],[146,26],[146,100],[210,100],[210,116],[130,116],[130,26],[0,26]]}, z:[0,6], d:0, band:1, applies:['truck'],
   cite:['Site traffic management plan (site document)','工地交通管理方案（场地文件）'], src:{kind:'site', note:['Road edges from the traffic plan','道路边线取自交通方案']}},
  {id:'perim', name:['Permit boundary','许可边界'], layer:'sov', kind:'keepin', shape:{t:'rect',x0:0,y0:0,x1:220,y1:140}, z:[0,60], d:0, band:2, applies:['truck'],
   cite:['Construction permit boundary (site document)','施工许可边界（场地文件）'], src:{kind:'site', note:['Boundary from the permit drawing','边界取自许可图纸']}}
 ],
 hazards:[],
 agents:[
  {id:'TRK-3', type:'truck', r:2.2, track:[[0,6,18],[14,120,18],[18,138,22],[22,138,60],[26,136,92],[30,150,108],[36,200,108],[40,200,108],[44,150,108],[50,138,80]]}
 ],
 egress:{nodes:[{id:'A1',x:45,y:135,assembly:true},{id:'X1',x:2,y:136,exit:true},{id:'n1',x:100,y:135},{id:'X2',x:218,y:136,exit:true}],
   edges:[['A1','X1'],['A1','n1'],['n1','X2']], cite:['Workplace Directive 89/654/EEC, Annex I, 4 (emergency routes and exits)','工作场所指令 89/654/EEC 附件 I 第 4 点']}
},
{
 id:'dc', name:['Data centre campus','数据中心园区'], extent:[0,0,260,180], T:60, dt:0.5,
 blurb:['Two data halls, a substation, a diesel fuel store and a generator yard inside a secured perimeter, patrolled by a security robot. At t = 30 s a fire starts in the generator yard. EU rules are used for illustration; a site outside the EU gets its own national provisions.',
        '安全围界内有两栋数据机房、一座变电站、一处柴油储存区和发电机场，由一台安防机器人巡逻。t = 30 秒时发电机场起火。此处以欧盟规则示意；欧盟以外的场地使用本国法规。'],
 zones:[
  {id:'perim', name:['Secured perimeter','安全围界'], layer:'sov', kind:'keepin', shape:{t:'rect',x0:6,y0:6,x1:254,y1:174}, z:[0,30], d:0, band:3, applies:['robot'],
   cite:['NIS2 Directive (EU) 2022/2555, Art. 21(1) (physical environment)','NIS2 指令第 21(1) 条（物理环境）'], src:{kind:'site', note:['Fence line from the site plan','围栏线取自总平面图']}},
  {id:'hallA', name:['Data hall A','数据机房 A'], layer:'net', kind:'keepout', shape:{t:'rect',x0:30,y0:90,x1:110,y1:150}, z:[0,14], d:1, band:2, applies:['robot'],
   cite:['NIS2 Directive (EU) 2022/2555, Art. 21(2)(i) (access control)','NIS2 指令第 21(2)(i) 条（访问控制）'], src:A('1 m stand-off from the hall wall','距机房外墙 1 米')},
  {id:'hallB', name:['Data hall B','数据机房 B'], layer:'net', kind:'keepout', shape:{t:'rect',x0:130,y0:90,x1:210,y1:150}, z:[0,14], d:1, band:2, applies:['robot'],
   cite:['NIS2 Directive (EU) 2022/2555, Art. 21(2)(i) (access control)','NIS2 指令第 21(2)(i) 条（访问控制）'], src:A('1 m stand-off from the hall wall','距机房外墙 1 米')},
  {id:'sub', name:['Substation','变电站'], layer:'elec', kind:'keepout', shape:{t:'rect',x0:200,y0:18,x1:240,y1:50}, z:[0,12], d:6, band:3, applies:['robot'],
   cite:['CER Directive (EU) 2022/2557, Art. 13 (resilience measures)','关键实体韧性指令第 13 条'], src:A('6 m HV approach distance','6 米高压接近距离')},
  {id:'fuel', name:['Diesel fuel store','柴油储存区'], layer:'eng', kind:'keepout', shape:{t:'circle',cx:40,cy:36,r:12}, z:[0,8], d:15, band:4, applies:['robot'],
   cite:['Site fire risk assessment (site document)','场地火灾风险评估（场地文件）'], src:A('15 m from the fire risk assessment, to confirm','15 米，取自火灾风险评估，待确认')},
  {id:'gen', name:['Generator yard','发电机场'], layer:'elec', kind:'keepout', shape:{t:'rect',x0:90,y0:18,x1:150,y1:48}, z:[0,8], d:2, band:2, applies:['robot'],
   cite:['CER Directive (EU) 2022/2557, Art. 13','关键实体韧性指令第 13 条'], src:A('2 m stand-off','2 米间距')}
 ],
 hazards:[{id:'fire', name:['Generator fire (scenario)','发电机起火（情景）'], layer:'hum', c:[120,33], t0:30, r0:3, rate:1.1, rmax:40, d:8,
   cite:['Workplace Directive 89/654/EEC, Annex I, 4 and 5 (exits, fire)','工作场所指令 89/654/EEC 附件 I 第 4、5 点'], src:A('Spread rate from a scenario','扩散速度为情景假设')}],
 agents:[
  {id:'SEC-1', type:'robot', r:0.9, track:[[0,20,70],[12,120,70],[22,240,70],[30,244,120],[38,244,165],[46,150,165],[54,60,165],[60,18,120]]},
  {id:'SEC-2', type:'robot', r:0.9, track:[[0,180,70],[16,130,58],[30,120,56],[40,118,56],[50,70,64],[60,20,70]]}
 ],
 egress:{nodes:[{id:'A1',x:120,y:120,assembly:true},{id:'n1',x:120,y:80},{id:'n2',x:120,y:10},{id:'X1',x:120,y:2,exit:true},{id:'n3',x:20,y:80},{id:'X2',x:2,y:80,exit:true},{id:'n4',x:250,y:80},{id:'X3',x:258,y:80,exit:true}],
   edges:[['A1','n1'],['n1','n2'],['n2','X1'],['n1','n3'],['n3','X2'],['n1','n4'],['n4','X3']], cite:['Workplace Directive 89/654/EEC, Annex I, 4 (emergency routes and exits)','工作场所指令 89/654/EEC 附件 I 第 4 点']}
}];

/* ───────────────────────── deterministic kernel ─────────────────────────
   Pure functions. Same input, same verdict. No network, no model in the loop. */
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
function verdictOf(c, band){ return !Number.isFinite(c) ? 'UNKNOWN' : c < 0 ? 'BLOCK' : (c < band ? 'ESCALATE' : 'PASS'); }   // NaN compares false everywhere: never let it pass
const RANK = {PASS:0, ESCALATE:1, BLOCK:2, UNKNOWN:3};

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
/* egress: which exits stay reachable from each assembly point, with routes near a hazard closed */
function egressAt(site, t){
  const E = site.egress; if (!E) return null;
  const N = Object.fromEntries(E.nodes.map(n => [n.id, n]));
  const open = E.edges.filter(([a,b]) => site.hazards.every(h => { const R=hazR(h,t); if (R<0) return true;
    return segD(h.c[0],h.c[1],N[a].x,N[a].y,N[b].x,N[b].y) > R + h.d; }));
  const out = [];
  for (const s of E.nodes.filter(n => n.assembly)){
    const seen = new Set([s.id]), q=[s.id];
    while(q.length){ const u=q.shift(); for (const [a,b] of open){ const v = a===u?b:(b===u?a:null); if(v && !seen.has(v)){seen.add(v); q.push(v);} } }
    const exits = E.nodes.filter(n => n.exit && seen.has(n.id)).map(n => n.id);
    out.push({ap:s.id, exits, v: exits.length===0?'BLOCK':(exits.length===1?'ESCALATE':'PASS')});
  }
  return {open, out};
}
/* plan checks: minimum distance between two zones, the static half of compiling law into a masterplan */
function segX(a,b,c,d){ const o=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])); return o(a,b,c)!==o(a,b,d) && o(c,d,a)!==o(c,d,b); }
function polyDist(A, B){
  for (const p of A) if (pip(p[0],p[1],B)) return {d:0, p, q:p};
  for (const p of B) if (pip(p[0],p[1],A)) return {d:0, p, q:p};
  for (let i=0,j=A.length-1;i<A.length;j=i++) for (let m=0,n=B.length-1;m<B.length;n=m++) if (segX(A[j],A[i],B[n],B[m])) return {d:0, p:A[i], q:A[i]};
  let best={d:Infinity};
  const scan=(P,Q,flip)=>{ for (const p of P) for (let i=0,j=Q.length-1;i<Q.length;j=i++){ const [ax,ay]=Q[j],[bx,by]=Q[i],dx=bx-ax,dy=by-ay,L2=dx*dx+dy*dy;
      let t=L2?((p[0]-ax)*dx+(p[1]-ay)*dy)/L2:0; t=Math.max(0,Math.min(1,t)); const q=[ax+t*dx, ay+t*dy], d=Math.hypot(p[0]-q[0],p[1]-q[1]);
      if (d<best.d) best = flip?{d, p:q, q:p}:{d, p, q}; } };
  scan(A,B,false); scan(B,A,true); return best; }
function planChecks(site){ return (site.plan||[]).map(r => { const A=site.zones.find(z=>z.id===r.a)._poly, B=site.zones.find(z=>z.id===r.b)._poly, m=polyDist(A,B);
  const c=m.d-r.min; return {...r, dist:m.d, p:m.p, q:m.q, c, v: c<0?'BLOCK':(c<10?'ESCALATE':'PASS')}; }); }
/* the whole run: one row per machine, one row for egress */
function runSite(site){
  const steps = Math.round(site.T/site.dt)+1, rows = {};
  for (const ag of site.agents) rows[ag.id] = [];
  rows.egress = [];
  for (let k=0;k<steps;k++){
    const t = +(k*site.dt).toFixed(3);
    for (const ag of site.agents){ const p = poseAt(ag,t); const h = evalPose(site, ag, p[1], p[2], p[3]||0, t);
      const g = ag._gaps && ag._gaps.find(g => t > g.from && t < g.to);
      rows[ag.id].push(g ? {t, pose:p, hits:[], worst:{ref:null, c:NaN, v:'UNKNOWN', gap:g}} : {t, pose:p, hits:h, worst:h[0] || {ref:null, c:Infinity, v:'PASS'}}); }
    const e = egressAt(site, t);
    rows.egress.push({t, e, v: e ? e.out.reduce((m,o) => RANK[o.v]>RANK[m]?o.v:m, 'PASS') : 'PASS'});
  }
  return {steps, rows, plan: planChecks(site)};
}

/* ───────────────────────── evidence: commitments, Merkle root, signature ─────────────────────────
   Each verdict becomes a salted SHA-256 commitment. Positions stay out of the record:
   it holds time, machine, verdict, the rule and its citation, and the clearance in millimetres. */
const enc = new TextEncoder();
const hex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2,'0')).join('');
const unhex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x,16)));
async function sha(bytes){ return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)); }
function canon(o){ return JSON.stringify(o, Object.keys(o).sort()); }
async function commit(rec, salt){ return hex(await sha(enc.encode(canon({...rec, salt})))); }
async function merkle(leavesHex){
  let level = leavesHex.map(unhex); const levels=[level];
  while (level.length > 1){ const nx=[]; for (let i=0;i<level.length;i+=2){ const a=level[i], b=level[i+1]||level[i];
      const cat=new Uint8Array(64); cat.set(a,0); cat.set(b,32); nx.push(await sha(cat)); } levels.push(nx); level=nx; }
  return {root: hex(level[0]), levels};
}
function proofPath(levels, i){ const path=[]; for (let L=0;L<levels.length-1;L++){ const lv=levels[L], sib=i^1; path.push({h:hex(lv[sib]||lv[i]), right: (i%2===0)}); i>>=1; } return path; }
async function rootFromPath(leafHex, path){ let h=unhex(leafHex); for (const s of path){ const sb=unhex(s.h), cat=new Uint8Array(64);
  if (s.right){ cat.set(h,0); cat.set(sb,32);} else { cat.set(sb,0); cat.set(h,32);} h=await sha(cat);} return hex(h); }

function basemapOf(site){ return (typeof BASEMAPS!=='undefined' && site && BASEMAPS[site.id]) || null; }
function prepare(site){ for (const z of site.zones) z._poly = polyOf(z.shape);
  if (site.geo===undefined){ const b=basemapOf(site); site.geo = b ? {crs:b.crs, crsName:b.crsName, origin:b.origin, convergence:b.convergence} : null; }
  // sampled telemetry: a silence longer than twice the usual interval is a gap; positions inside it are not evidence
  if ((site._imported && !site._probeOnly) || site.observed) for (const ag of site.agents) ag._gaps = ETE_AUDIT.gaps(ag);
  return site; }

const TPL_GEO = {type:'FeatureCollection', crs:{type:'name', properties:{name:'local'}}, features:[
 {type:'Feature', properties:{name:'Tank farm', layer:'hum', kind:'keepout', setback_m:30, band_m:6, z0:0, z1:20, applies:['agv'], cite:'Seveso III Directive 2012/18/EU, Art. 13', source:'assumed'}, geometry:{type:'Polygon', coordinates:[[[160,90],[220,90],[220,140],[160,140],[160,90]]]}},
 {type:'Feature', properties:{name:'AGV lane', layer:'bots', kind:'keepin', setback_m:0, band_m:1.5, z0:0, z1:6, applies:['agv'], cite:'Terminal traffic plan', source:'site'}, geometry:{type:'Polygon', coordinates:[[[10,40],[150,40],[150,62],[10,62],[10,40]]]}}]};
const TPL_CSV = 't,agent,type,x,y,z,r\n0,AGV-01,agv,14,51,0,1.6\n10,AGV-01,agv,90,51,0,1.6\n20,AGV-01,agv,150,60,0,1.6\n30,AGV-01,agv,150,90,0,1.6\n';

function siteFromImport(gj, csv, crsOpt){
  const feats = (gj.features||[]).filter(f => f.geometry && f.geometry.type==='Polygon');
  if (!feats.length) throw new Error(L('No Polygon features found in the GeoJSON.','GeoJSON 中没有找到 Polygon 要素。'));
  const all = feats.flatMap(f => f.geometry.coordinates[0]);
  // Which coordinates? Chosen in the dialog, else declared in the file (GeoJSON "crs"), else the GeoJSON standard
  // (RFC 7946: longitude/latitude), unless read that way the site would span more than 50 km: then local metres.
  const declared = gj.crs && gj.crs.properties && gj.crs.properties.name;
  const asked = crsOpt && crsOpt!=='auto' ? crsOpt : declared;
  let input = asked ? ETE_AUDIT.parseCRS(asked) : null, how = crsOpt && crsOpt!=='auto' ? 'chosen' : declared ? 'declared' : 'auto';
  if (asked && !input) throw new Error(L(`Unsupported coordinate system “${asked}”. Use longitude/latitude (EPSG:4326), Web Mercator (EPSG:3857), a UTM zone (EPSG:326xx, 327xx or ETRS89 258xx) or local metres.`, `不支持的坐标系“${asked}”。请使用经纬度（EPSG:4326）、Web 墨卡托（EPSG:3857）、UTM 分带（EPSG:326xx、327xx 或 ETRS89 258xx）或本地米制。`));
  if (!input){
    input = {kind:'local'};
    if (all.every(([x,y]) => Math.abs(x)<=180 && Math.abs(y)<=90)){ try { const P=ETE_AUDIT.importProjection({kind:'lonlat'}, all), q=all.map(P.fwd);
      if (Math.max(...q.map(p=>p[0]))-Math.min(...q.map(p=>p[0]))<50000 && Math.max(...q.map(p=>p[1]))-Math.min(...q.map(p=>p[1]))<50000) input={kind:'lonlat', code:'EPSG:4326'}; } catch(e){} }
  }
  if (input.kind==='moonsp') input={kind:'local'};
  const P = ETE_AUDIT.importProjection(input, all);
  const projected = feats.map(f => f.geometry.coordinates[0].slice(0,-1).map(P.fwd));
  const zones = feats.map((f,i) => { const p=f.properties||{}, pts=projected[i];
    const layer = LAYERS.some(l=>l[0]===p.layer) ? p.layer : 'org';
    return {id:'z'+i, name:[p.name||('Zone '+(i+1)), p.name||('分区 '+(i+1))], layer, kind: p.kind==='keepin'?'keepin':'keepout', shape:{t:'poly', pts},
      z:[+p.z0||0, p.z1!=null?+p.z1:20], d:+p.setback_m||0, band:p.band_m!=null?+p.band_m:2, applies: Array.isArray(p.applies)?p.applies:['agv','robot','truck','drone'],
      cite:[p.cite||'Citation not given', p.cite||'未提供引用'], src:{kind:['law','site','assumed'].includes(p.source)?p.source:'assumed', note:[p.source?'From your file':'No source given: treated as assumed', p.source?'来自您的文件':'未提供来源：按假设处理']}}; });
  const agents = [];
  if (csv){ const lines=csv.trim().split(/\r?\n/), head=lines.shift().split(',').map(s=>s.trim().toLowerCase()), ix=n=>head.indexOf(n);
    if (ix('x')<0 && ix('lon')>=0){ if (input.kind!=='lonlat') throw new Error(L('The CSV gives lon and lat, but the zones are not in longitude/latitude. Use the same coordinates in both files.','CSV 使用 lon 与 lat，但分区不是经纬度。两个文件须使用相同坐标。')); head[ix('lon')]='x'; head[ix('lat')]='y'; }
    if (ix('t')<0||ix('agent')<0||ix('x')<0||ix('y')<0) throw new Error(L('The CSV needs the columns t, agent and x, y (or lon, lat).','CSV 需要 t、agent 与 x、y（或 lon、lat）列。'));
    const by={}; lines.forEach((ln, li) => { const c=ln.split(','); const id=c[ix('agent')]; if(!id) return;
      const num = n => ix(n)>=0 && c[ix(n)]!=null && c[ix(n)].trim()!=='' ? +c[ix(n)] : null, t=num('t'), x=num('x'), y=num('y'), z=num('z'), r=num('r');
      if (![t,x,y].every(Number.isFinite) || (z!=null && !Number.isFinite(z)) || (r!=null && !(r>0)))   // NaN would otherwise evaluate as a pass
        throw new Error(L(`Row ${li+2}: t, x and y must be numbers, and z and r too if given (r above zero).`, `第 ${li+2} 行：t、x、y 必须是数字；若给出 z 与 r 也须是数字（r 大于零）。`));
      const xy=P.fwd([x,y]), a=(by[id] = by[id] || {id, type:(ix('type')>=0&&c[ix('type')])||'agv', r: r||1, track:[], context:{}});
      a.track.push([t, xy[0], xy[1], z||0]);
      const ctx={}; for (const k of ['model','action','reason']) if (ix(k)>=0 && c[ix(k)] && c[ix(k)].trim()) ctx[k]=c[ix(k)].trim();
      if (Object.keys(ctx).length) a.context[t]=ctx; });
    for (const a of Object.values(by)){ a.track.sort((p,q)=>p[0]-q[0]);
      if (a.track.some((p,i)=>i && p[0]===a.track[i-1][0])) throw new Error(L(`${a.id}: two samples share the same time.`, `${a.id}：两个样本时间相同。`));
      agents.push(a); } }
  // local frame: the projected grid minus a round origin, so local metres stay small and exact
  const geo = P.crs ? (() => { const E=Math.floor(Math.min(...projected.flat().map(p=>p[0]))/10)*10, N=Math.floor(Math.min(...projected.flat().map(p=>p[1]))/10)*10;
    for (const z of zones) z.shape.pts=z.shape.pts.map(([x,y])=>[x-E, y-N]); for (const a of agents) a.track=a.track.map(([t,x,y,z])=>[t,x-E,y-N,z]);
    const g={crs:P.crs, crsName:ETE_AUDIT.crsName(ETE_AUDIT.parseCRS(P.crs)), origin:[E,N], input:input.code, how}; g.convergence=ETE_AUDIT.convergence(g); return g; })() : null;
  const xs=zones.flatMap(z=>z.shape.pts.map(p=>p[0])).concat(agents.flatMap(a=>a.track.map(p=>p[1]))), ys=zones.flatMap(z=>z.shape.pts.map(p=>p[1])).concat(agents.flatMap(a=>a.track.map(p=>p[2])));
  const ext=[Math.min(...xs)-10, Math.min(...ys)-10, Math.max(...xs)+10, Math.max(...ys)+10];
  const probeOnly=!agents.length;
  if (probeOnly){ const y=(ext[1]+ext[3])/2; agents.push({id:'PROBE', type:'agv', r:1, track:[[0,ext[0]+5,y,0],[60,ext[2]-5,y,0]]}); }
  const T = Math.max(10, ...agents.map(a=>a.track[a.track.length-1][0]));
  return {id:'import'+SITES.length, _imported:true, _probeOnly:probeOnly, name:['Your site','您的场地'], extent:ext, T, dt: T>300?2:0.5,
    blurb:[`${zones.length} zones and ${agents.length} machine tracks from your files, ${geo?`read as ${input.code==='EPSG:4326'?'longitude/latitude (WGS 84)':input.code} (${how}) and held in ${geo.crsName}, local origin E ${geo.origin[0]} N ${geo.origin[1]}`:`read as local metres (${how}): no real-world position`}. Distances without a source are treated as assumed.`,
           `来自您文件的 ${zones.length} 个分区与 ${agents.length} 条机器轨迹，${geo?`按 ${input.code==='EPSG:4326'?'经纬度（WGS 84）':input.code} 读取（${how}），以 ${geo.crsName} 保存，本地原点 E ${geo.origin[0]} N ${geo.origin[1]}`:`按本地米制读取（${how}）：无真实位置`}。未注明来源的距离按假设处理。`],
    zones, hazards:[], agents, egress:null, geo};
}

const fmtT = t => t>=120 ? `${Math.floor(t/60)} min ${String(Math.round(t%60)).padStart(2,'0')} s` : `${t.toFixed(1)} s`;

/* evidence for a whole run: salted commitments, Merkle root, decision chain, signed with this session's key */
let KEY = null;
async function sessionKey(){ if (!KEY) KEY = await crypto.subtle.generateKey({name:'ECDSA', namedCurve:'P-256'}, true, ['sign','verify']); return KEY; }
async function evidenceOf(site, run, pack){
  const recs=[];
  const lawOf = ref => { const z=site.zones.find(x=>x.id===ref) || site.hazards.find(x=>x.id===ref); return z ? z.cite[0] : ''; };
  for (const ag of site.agents){
    const fixes = ag._gaps ? new Set(ag.track.map(p=>p[0])) : null;
    run.rows[ag.id].forEach(r => {
      const w=r.worst, g=w.gap, ctx=ag.context?.[r.t], report=ETE_AUDIT.sensorAction(ctx);
      const rec={t:r.t, subject:ag.id, verdict:w.v, rule:w.ref||'none', law:w.ref?lawOf(w.ref):'', clearance_mm: isFinite(w.c)?Math.round(w.c*1000):null};
      if (fixes) rec.position_source = g?'missing':fixes.has(r.t)?'sample':'interpolated';
      if (report) Object.assign(rec,{reported_sensor:ETE_AUDIT.sensorName(ctx), reported_state:report});
      if (g) Object.assign(rec,{gap_from_s:g.from, gap_to_s:g.to, reported_off_s:g.stopped_by[0]??null, reported_sensor:ETE_AUDIT.sensorName(g)??null});
      recs.push(rec);
    });
  }
  run.rows.egress.forEach(r => { if (r.e) for (const o of r.e.out) recs.push({t:r.t, subject:'egress:'+o.ap, verdict:o.v, rule:'egress', law:site.egress.cite[0], clearance_mm:null, exits:o.exits.length}); });
  for (const r of run.plan) recs.push({t:0, subject:'plan:'+r.id, verdict:r.v, rule:r.a+'|'+r.b, law:r.cite[0], clearance_mm:Math.round(r.c*1000), required_m:r.min});
  const salts = recs.map(() => hex(crypto.getRandomValues(new Uint8Array(16))));
  const leaves = await Promise.all(recs.map((r,i) => commit(r, salts[i])));
  const m = await merkle(leaves);
  const heads = await ETE_AUDIT.chainHeads(leaves), head = heads[heads.length-1] || '0'.repeat(64), at = new Date().toISOString();
  pack = pack || null;
  const geo = site.geo ? {crs:site.geo.crs, origin:site.geo.origin} : undefined;   // local metres + origin = coordinates in crs
  const payload = ETE_AUDIT.signedPayload({format:'ete.evidence.v1', site:site.id, rulepack_sha256:pack, created:at, records:recs, root:m.root, head, geo});
  const key = await sessionKey();
  const sig = hex(await crypto.subtle.sign({name:'ECDSA', hash:'SHA-256'}, key.privateKey, payload));
  const jwk = await crypto.subtle.exportKey('jwk', key.publicKey);
  return {recs, salts, leaves, levels:m.levels, root:m.root, head, payload, pack, sig, jwk, at, geo};
}
function rulePackOf(s){ return {format:'ete.rulepack.v0', site:s.id, units:'m',
  rules:s.zones.map(z => ({id:z.id, layer:z.layer, kind:z.kind, geometry:z.shape, z:z.z, setback_m:z.d, band_m:z.band, applies:z.applies, cite:z.cite[0], source:z.src.kind})),
  hazards:s.hazards.map(h => ({id:h.id, layer:h.layer, centre:h.c, t0:h.t0, r0:h.r0, rate:h.rate, rmax:h.rmax, setback_m:h.d, cite:h.cite[0], source:h.src.kind})),
  egress:s.egress ? {nodes:s.egress.nodes, edges:s.egress.edges, cite:s.egress.cite[0]} : null, plan:(s.plan||[]).map(r=>({a:r.a, b:r.b, min_m:r.min, cite:r.cite[0], source:r.src}))}; }
/* the evidence file, the same shape the studio writes and checks */
function bundleOf(site, E, extra){ return {format:'ete.evidence.v1', site:site.id, rulepack_sha256:E.pack, created:E.at, root:E.root, head:E.head, geo:E.geo,
  signature:{alg:'ECDSA-P256-SHA256', sig:E.sig, publicKey:E.jwk},
  records:E.recs.map((r,i) => ({...r, salt:E.salts[i], commitment:E.leaves[i]})), ...(extra||{})}; }
async function rulePackHashOf(site){ return hex(await sha(enc.encode(JSON.stringify(rulePackOf(site))))); }
/* check an evidence file: every record against its commitment, the Merkle root, the chain head and the signature */
async function verifyBundle(txt){
  let b; try { b=JSON.parse(txt); } catch(e){ return [false, L('This is not valid JSON.','这不是有效的 JSON。')]; }
  if (!b.records || !b.root) return [false, L('Missing records or root.','缺少记录或根。')];
  const leaves=[]; for (let i=0;i<b.records.length;i++){ const {salt, commitment, ...rec}=b.records[i]; const h=await commit(rec, salt);
    if (h!==commitment) return [false, L(`Record ${i} does not match its commitment.`, `第 ${i} 条记录与其承诺不符。`)]; leaves.push(h); }
  const m=await merkle(leaves); if (m.root!==b.root) return [false, L('The records do not rebuild the root.','记录无法重建出该根。')];
  const v1 = b.format==='ete.evidence.v1';
  if (v1){ const heads=await ETE_AUDIT.chainHeads(leaves); if ((heads[heads.length-1]||'0'.repeat(64))!==b.head) return [false, L('The records do not rebuild the decision chain head.','记录无法重建决策链头。')]; }
  else if (b.format!=='ete.evidence.v0') return [false, L('Unknown bundle format.','未知的证据包格式。')];
  try { const k=await crypto.subtle.importKey('jwk', b.signature.publicKey, {name:'ECDSA', namedCurve:'P-256'}, false, ['verify']);
    const ok=await crypto.subtle.verify({name:'ECDSA', hash:'SHA-256'}, k, unhex(b.signature.sig), v1 ? ETE_AUDIT.signedPayload(b) : unhex(b.root));
    if (!ok) return [false, L('The signature does not match the root.','签名与根不符。')]; } catch(e){ return [false, L('The signature could not be read.','无法读取签名。')]; }
  return [true, L(`All ${b.records.length} records match the signed root${v1?' and chain head':''}. This shows the file is unchanged since its key signed it, not whose key that was: check it against witness receipts.`, `全部 ${b.records.length} 条记录与签名的根${v1?'及链头':''}一致。这只说明文件自签名后未被改动，不说明是谁的密钥：请对照见证回执核验。`)];
}
