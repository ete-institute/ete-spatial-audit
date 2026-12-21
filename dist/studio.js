"use strict";
/* Research studio UI. Needs engine.js loaded first. */
/* kernel time in this browser: every pose of the run against every rule, repeated */
function benchKernel(site){
  const poses = []; for (const ag of site.agents) for (let k=0;k*site.dt<=site.T;k++){ const t=k*site.dt; poses.push([ag, poseAt(ag,t), t]); }
  let n=0; const t0 = performance.now(); let el=0;
  while ((el = performance.now()-t0) < 120){ for (const [ag,p,t] of poses){ evalPose(site, ag, p[1], p[2], p[3]||0, t); n++; } }
  return el*1000/n; // microseconds per pose
}


/* ───────────────────────── state ───────────────────────── */
const S = { site:null, run:null, t:0, k:0, sel:null, playing:false, ev:null, us:null, tab:'verdict', ltab:'safety', focus:null, imported:[] };


async function buildEvidence(){
  const run=S.run, E=await evidenceOf(S.site, run, S.packHash||null);
  if (S.run!==run) return;
  S.ev = E;
}
async function rulePackHash(){ const pk = rulePack(); return hex(await sha(enc.encode(JSON.stringify(pk)))); }
function rulePack(){ return rulePackOf(S.site); }


/* ───────────────────────── 3D coupling space, in the ÉTÈ interface language ─────────────────────────
   White massing on a grey ground, the ten strata floating above, one oval node per rule on its stratum,
   couplings drawn from each machine to the rules it is being checked against right now. */
const cv = document.getElementById('gl');
let R3=null;
try { R3=new THREE.WebGLRenderer({canvas:cv,antialias:true}); }
catch { for (const id of ['vField','vSite','vGrid','vHab']) document.getElementById(id).hidden=true; }
if(R3){
R3.setPixelRatio(Math.min(2, window.devicePixelRatio||1));
R3.shadowMap.enabled = true; R3.shadowMap.type = THREE.PCFSoftShadowMap;
R3.toneMapping = THREE.ACESFilmicToneMapping; R3.toneMappingExposure = 0.85;
R3.outputEncoding = THREE.sRGBEncoding;
}
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(36, 1, 0.5, 8000);
const root3 = new THREE.Group(); scene.add(root3);
let ORB = {th:-1.05, ph:1.0, r:420, cx:120, cy:85, cz:60};
const COL = {rule:'rgba(20,20,24,.10)', ink:'#141418', esc:'#b7791f', block:'#b74428', unk:'rgba(111,111,119,.55)'}; // timeline strip on the dark pill
const C3 = {ground:0xd9d9d8, floor:0xd2d2d0, mass:0xf2f2f0, plate:0xd3d5d9, metal:0x9aa3ad, dark:0x17171a, purple:0x8a1fb8, red:0xd2392f, line:0x4a4a52, strata:0x7a7a82};
const OBJ = {zones:{}, agents:{}, hazards:{}, nodes:{}, strata:{}, egress:null, field:null, couple:null};
let GEO = {zBase:100, gap:11, s:3};

// ground height above the site datum, for drawing only: verdicts are always computed in the site frame
const FLAT = () => 0; FLAT.flat = true; let GZ = FLAT;
const V = (x,y,z) => new THREE.Vector3(x, y, (z||0) + GZ(x,y));    // site x east, y north, z up: no reflection
function drape(geo){ if (GZ.flat) return geo; const p=geo.attributes.position; for (let i=0;i<p.count;i++) p.setZ(i, p.getZ(i)+GZ(p.getX(i),p.getY(i))); p.needsUpdate=true; geo.computeVertexNormals(); return geo; }
function reliefFn(s){
  const bm=basemapOf(s), D=bm&&bm.dem; if (!D) return FLAT;
  const [bx0,by0]=bm.bounds, X1=bx0+(D.w-1)*D.step, Y1=by0+(D.h-1)*D.step, cl=(v,a,b)=>Math.max(a,Math.min(b,v));
  const z0=elevationAt(bm,(s.extent[0]+s.extent[2])/2,(s.extent[1]+s.extent[3])/2)||0;
  const f=(x,y)=>elevationAt(bm,cl(x,bx0,X1),cl(y,by0,Y1))-z0; f.flat=false; f.z0=z0; return f; }
const std = (o) => new THREE.MeshStandardMaterial(o);
function line(pts, color, dashed, opacity){ const g=new THREE.BufferGeometry().setFromPoints(pts);
  const m = dashed ? new THREE.LineDashedMaterial({color, dashSize:dashed, gapSize:dashed*0.8, transparent:true, opacity:opacity==null?1:opacity})
                   : new THREE.LineBasicMaterial({color, transparent:true, opacity:opacity==null?1:opacity});
  const l = new THREE.Line(g,m); if (dashed) l.computeLineDistances(); return l; }
function textSprite(text, px, color){
  const c=document.createElement('canvas'), x=c.getContext('2d'), f=`${px}px "Times New Roman", Times, "Songti SC", serif`;
  x.font=f; const w=Math.ceil(x.measureText(text).width)+16; c.width=w; c.height=px*1.5; x.font=f; x.fillStyle=color; x.textBaseline='middle'; x.fillText(text, 8, c.height/2);
  const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.anisotropy=4;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t, transparent:true, depthWrite:false, fog:true})); s.userData.aspect=w/c.height; return s; }
function offsetRing(z){ const s=z.shape, d=z.d+0.001, pts=[];
  if (s.t==='circle'){ for(let i=0;i<=72;i++){const a=i/72*Math.PI*2; pts.push([s.cx+(s.r+d)*Math.cos(a), s.cy+(s.r+d)*Math.sin(a)]);} }
  else if (s.t==='rect'){ const c=[[s.x1,s.y1,0],[s.x0,s.y1,Math.PI/2],[s.x0,s.y0,Math.PI],[s.x1,s.y0,Math.PI*1.5]];
    for (const [cx,cy,a0] of c) for(let i=0;i<=8;i++){ const a=a0+i/8*Math.PI/2; pts.push([cx+d*Math.cos(a), cy+d*Math.sin(a)]); } pts.push(pts[0]); }
  return pts; }
const centroid = P => P.reduce((a,p)=>[a[0]+p[0]/P.length, a[1]+p[1]/P.length],[0,0]);
const layerZ = k => GEO.zBase + LAYERS.findIndex(l => l[0]===k) * GEO.gap;
function rng(seed){ let s=seed>>>0; return () => (s = (s*1664525 + 1013904223)>>>0) / 4294967296; }

function placeCam(){
  if (VIEW==='site' && document.getElementById('optTop').checked){ cam.position.set(ORB.cx, ORB.cy-0.01, ORB.r*1.1); cam.up.set(0,0,1); cam.lookAt(ORB.cx, ORB.cy, 0); return; }
  const {th, ph, r, cx, cy, cz} = ORB;
  cam.position.set(cx + r*Math.sin(ph)*Math.cos(th), cy + r*Math.sin(ph)*Math.sin(th), cz + r*Math.cos(ph));
  cam.up.set(0,0,1); cam.lookAt(cx, cy, cz);
}

function buildScene(){
  const keepF = (typeof VIEW!=='undefined' && (VIEW==='field')) ? {...ORB} : null;
  while (root3.children.length) root3.remove(root3.children[0]);
  for (const l of scene.children.filter(o => o.isLight)) scene.remove(l);
  const s=S.site, [x0,y0,x1,y1]=s.extent, W=x1-x0, H=y1-y0, E=Math.max(W,H);
  GZ = reliefFn(s);
  const top = Math.max(16, ...s.zones.map(z => z.z[1] < 200 ? z.z[1] : 16), ...s.agents.map(a => Math.max(...a.track.map(p => p[3]||0))));
  const big = E > 500; GEO = {zBase: Math.max(top + E*0.05, E*(big?0.13:0.28)), gap: E*(big?0.032:0.05), s: E*(big?0.008:0.011)};
  ORB.cx=(x0+x1)/2; ORB.cy=(y0+y1)/2; ORB.cz=big?GEO.zBase*0.45:GEO.zBase+GEO.gap*2.5; ORB.r=E*(big?2.0:2.35); ORB.ph=big?0.98:1.2; ORB.th=big?-1.5:-1.15;
  scene.background = new THREE.Color(s.lunar?0x1b1c20:C3.ground); cam.far = reliefAt(s) ? E*60 : 8000; cam.updateProjectionMatrix();
  scene.fog = reliefAt(s) ? new THREE.Fog(C3.ground, E*10, E*40) : basemapOf(s) ? new THREE.Fog(s.lunar?0x1b1c20:C3.ground, E*5, E*16) : new THREE.Fog(s.lunar?0x1b1c20:C3.ground, E*2.2, E*5.2);
  scene.add(new THREE.HemisphereLight(0xe8e8ea, 0x4a4a4e, 0.55));
  const sun = new THREE.DirectionalLight(0xfff6ee, 2.4); sun.position.set(ORB.cx - E*0.6, -ORB.cy - E*0.9, E*1.4); sun.target.position.set(ORB.cx, -ORB.cy, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048,2048); const sc=sun.shadow.camera; sc.left=-E*1.3; sc.right=E*1.3; sc.top=E*1.3; sc.bottom=-E*1.3; sc.near=1; sc.far=E*5; sun.shadow.bias=-0.0006;
  scene.add(sun, sun.target);
  // ground and the site pad
  const g = new THREE.Mesh(new THREE.PlaneGeometry(E*9, E*9), std({color:s.lunar?0x6e6e70:C3.floor, roughness:.98})); g.position.set(ORB.cx, ORB.cy, !GZ.flat ? -0.05+(basemapOf(s).zmin-GZ.z0)-60 : reliefAt(s) ? -70 : -0.05); g.receiveShadow=true; root3.add(g);
  const bm = basemapOf(s);
  if (bm) addBasemap(bm, s);
  else { const pad = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.3), std({color:0xffffff, roughness:.95, map:gridTexture(s)})); pad.position.copy(V(ORB.cx, ORB.cy, 0.1)); pad.receiveShadow=true; root3.add(pad); }
  // surrounding context massing, deterministic per site
  const R = rng(s.id.split('').reduce((a,c)=>a*31+c.charCodeAt(0),7));
  const massMat = std({color:C3.mass, roughness:.5});
  for (let i=0;i<(s.context==='none'||bm?0:90);i++){
    const a=R()*Math.PI*2, d=E*(0.62+R()*0.9), cx=ORB.cx+Math.cos(a)*d*(W/E), cy=ORB.cy+Math.sin(a)*d*(H/E);
    if (cx>x0-8 && cx<x1+8 && cy>y0-8 && cy<y1+8) continue;
    const w=E*(0.03+R()*0.07), dd=E*(0.03+R()*0.07), h=E*(0.03+R()*R()*0.22);
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,dd,h), massMat); m.position.copy(V(cx,cy,h/2)); m.castShadow=m.receiveShadow=true; root3.add(m); }
  // zones
  OBJ.zones = {};
  for (const z of s.zones){
    const shp = new THREE.Shape(z._poly.map(p => new THREE.Vector2(p[0], p[1])));
    const air = z.z[0] > 0 || z.z[1] > 30, plate = (z.kind==='keepin' && z.z[0]===0 && z.z[1]<=30) || z.z[1] <= 2;
    const h = plate ? 0.35 : (air ? z.z[1]-z.z[0] : Math.min(z.z[1]-z.z[0], 16));
    const geo = drape(new THREE.ExtrudeGeometry(shp, {depth:h, bevelEnabled:false}));
    const mat = air ? std({color:C3.metal, roughness:.1, metalness:.6, transparent:true, opacity:.22, depthWrite:false})
                    : std({color: z.water?0x9fb0bb:(z.wet?0xc9d1c8:(plate?C3.plate:C3.mass)), roughness: z.water?.2:(plate?.9:.45), metalness:z.water?.3:0, emissive:0x000000, transparent:!!z.water, opacity:z.water?.85:1});
    if (bm && !air){ mat.transparent=true; mat.opacity=z.water?.5:(plate?.42:.32); mat.depthWrite=false; }   // over a real map the photo must stay readable
    const mesh = new THREE.Mesh(geo, mat); mesh.position.z = z.z[0] + (plate?0.25:0); mesh.castShadow = !air && !plate; mesh.receiveShadow = true;
    mesh.userData = {pick:'zone', id:z.id};
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), new THREE.LineBasicMaterial({color:C3.line, transparent:true, opacity: air?.5:.22}));
    edges.position.z = mesh.position.z;
    let ring=null; if (z.d>0 && z.shape.t!=='poly'){ ring = line(offsetRing(z).map(p => V(p[0],p[1],0.4)), C3.line, 1.6, .75); root3.add(ring); }
    if (air && z.z[0]===0){ const pad=new THREE.Mesh(drape(new THREE.ExtrudeGeometry(shp,{depth:0.4,bevelEnabled:false})), std({color:C3.plate, roughness:.8})); pad.receiveShadow=true; root3.add(pad); }
    root3.add(mesh, edges); OBJ.zones[z.id] = {mesh, edges, ring, top: z.z[0]+(air&&z.z[0]===0?0.4:h), air, plate};
  }
  // hazards: a glass dome with a ring on the ground
  OBJ.hazards = {};
  for (const hz of s.hazards){
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI*2, 0, Math.PI/2), std({color:0xffffff, roughness:.05, metalness:.2, transparent:true, opacity:.28, depthWrite:false}));
    m.rotation.x = Math.PI/2; m.position.copy(V(hz.c[0], hz.c[1], 0.3)); m.userData={pick:'hazard', id:hz.id};
    const w = line(Array.from({length:97},(_,i)=>{const a=i/96*Math.PI*2; return new THREE.Vector3(Math.cos(a),Math.sin(a),0);}), C3.red, 0, 1);
    w.position.copy(V(hz.c[0], hz.c[1], 0.5)); root3.add(m, w); OBJ.hazards[hz.id] = {m, w}; }
  // egress routes on the ground
  if (s.egress){ const gg=new THREE.Group(); OBJ.egress={g:gg, edges:[]}; const N=Object.fromEntries(s.egress.nodes.map(n=>[n.id,n]));
    for (const [a,b] of s.egress.edges){ const l=line([V(N[a].x,N[a].y,0.45), V(N[b].x,N[b].y,0.45)], C3.dark, 0, .55); l.userData={a,b}; gg.add(l); OBJ.egress.edges.push(l); }
    for (const n of s.egress.nodes){ if (!n.exit && !n.assembly) continue;
      const m=new THREE.Mesh(n.exit?new THREE.BoxGeometry(2.4,2.4,4):new THREE.CylinderGeometry(2.2,2.2,0.6,24), std({color:n.exit?C3.dark:0xffffff, roughness:.4, metalness:n.exit?.4:0}));
      if (!n.exit) m.rotation.x=Math.PI/2; m.position.copy(V(n.x,n.y,n.exit?2:0.6)); m.castShadow=true; gg.add(m); }
    root3.add(gg); } else OBJ.egress=null;
  // machines
  OBJ.agents = {}; OBJ.trails = [];
  const darkMat = () => std({color:C3.dark, roughness:.3, metalness:.5});
  for (const ag of s.agents){
    const g=new THREE.Group(); let body;
    if (ag.type==='drone'){ body=new THREE.Group(); const c=new THREE.Mesh(new THREE.BoxGeometry(1.6,1.6,0.6), darkMat()); body.add(c);
      for (const [dx,dy] of [[1.6,1.6],[-1.6,1.6],[1.6,-1.6],[-1.6,-1.6]]){ const r=new THREE.Mesh(new THREE.CylinderGeometry(0.9,0.9,0.12,20), darkMat()); r.rotation.x=Math.PI/2; r.position.set(dx,dy,0.3); body.add(r); } }
    else if (ag.type==='robot' || ag.type==='rover'){ body=new THREE.Mesh(new THREE.CylinderGeometry(ag.r*0.8, ag.r*0.9, 1.8, 24), darkMat()); body.rotation.x=Math.PI/2; }
    else { const L=ag.type==='truck'?ag.r*2.4:ag.r*2.2; body=new THREE.Mesh(new THREE.BoxGeometry(L, ag.r*1.3, ag.type==='truck'?2.6:1.4), darkMat()); }
    body.traverse(o => { if (o.isMesh){ o.castShadow=true; o.userData={pick:'agent', id:ag.id}; } });
    const ring = line(Array.from({length:61},(_,i)=>{const a=i/60*Math.PI*2; return new THREE.Vector3(ag.r*Math.cos(a), ag.r*Math.sin(a), 0);}), C3.dark, 0, .9);
    ring.position.z = 0.5; g.add(body, ring);
    const drop = line([new THREE.Vector3(0,0,0), new THREE.Vector3(0,0,1)], C3.line, 1.2, .6);
    const trail = line(ag.track.map(p => V(p[1], p[2], (p[3]||0)+0.5)), 0xb9bcc2, 0, .9);
    root3.add(g, drop, trail); (OBJ.trails = OBJ.trails || []).push(trail); OBJ.agents[ag.id] = {g, body, ring, drop};
  }
  // the ten strata, a node per rule, a node per machine
  buildStrata();
  // coupling field overlay (advisory)
  const TW=64, TH=Math.max(8, Math.round(64*H/W)), tex=new THREE.DataTexture(new Uint8Array(TW*TH*4), TW, TH, THREE.RGBAFormat); tex.magFilter=THREE.NearestFilter;
  const pl=new THREE.Mesh(new THREE.PlaneGeometry(W,H), new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false})); pl.position.copy(V(ORB.cx,ORB.cy,0.55)); pl.visible=false; root3.add(pl);
  OBJ.field={pl, tex, W:TW, H:TH};
  OBJ.couple = new THREE.Group(); root3.add(OBJ.couple);
  addHeatAndImagery();
  // a legal line drawn on the ground, such as a river protection zone
  if (s.guide) root3.add(line(s.guide.map(p => V(p[0],p[1],0.8)), C3.red, E*0.006, .9));
  // plan checks: the closest approach between two zones, coloured by verdict
  OBJ.plan = new THREE.Group(); root3.add(OBJ.plan);
  for (const r of S.run.plan){ const c = r.v==='BLOCK'?C3.red:(r.v==='ESCALATE'?C3.purple:C3.dark);
    const l = line([V(r.p[0],r.p[1],3), V(r.q[0],r.q[1],3)], c, 0, 1); OBJ.plan.add(l);
    for (const e of [r.p, r.q]){ const m=new THREE.Mesh(new THREE.SphereGeometry(GEO.s*0.35,12,8), std({color:c, roughness:.4})); m.position.copy(V(e[0],e[1],3)); OBJ.plan.add(m); } }
  addInfra(s);
  if (keepF){ ORB_SITE={...ORB}; Object.assign(ORB, keepF); }
  placeCam(); resize();
}

function buildStrata(){
  const s=S.site, [x0,y0,x1,y1]=s.extent, E=Math.max(x1-x0,y1-y0);
  OBJ.strata = {}; OBJ.nodes = {};
  const used = new Set([...s.zones.map(z=>z.layer), ...s.hazards.map(h=>h.layer), 'bots', ...(s.egress?['hitl']:[])]);
  LAYERS.forEach(([k,n,en,zh], i) => {
    const z = GEO.zBase + i*GEO.gap, g = new THREE.Group();
    const rect = line([V(x0,y0,z),V(x1,y0,z),V(x1,y1,z),V(x0,y1,z),V(x0,y0,z)], C3.strata, E*0.008, used.has(k)?.75:.3);
    const lab = textSprite(`${n} ${ZH?zh:en}`, 54, used.has(k)?'#3a3a40':'#8a8a92'); const hh=GEO.gap*0.7; lab.scale.set(hh*lab.userData.aspect, hh, 1);
    lab.position.copy(V(x0 + hh*lab.userData.aspect*0.5, y1 + hh*0.6, z));
    g.add(rect, lab); root3.add(g); OBJ.strata[k] = {g, rect, lab, used:used.has(k)};
  });
  const egg = () => new THREE.SphereGeometry(1, 28, 18);
  const nodeMat = () => std({color:C3.metal, roughness:.15, metalness:.6, emissive:0x000000, transparent:true, opacity:1});
  const addNode = (key, layer, x, y, groundTop, pick) => {
    const m = new THREE.Mesh(egg(), nodeMat()); const s=GEO.s; m.scale.set(s, s, s*1.9); const z=layerZ(layer);
    m.position.copy(V(x, y, z)); m.castShadow = true; m.userData = pick;
    const drop = line([V(x,y,groundTop), V(x,y,z - s*1.9)], C3.line, GEO.s*0.5, .45);
    root3.add(m, drop); OBJ.nodes[key] = {m, drop, layer}; };
  for (const z of s.zones){ const c=centroid(z._poly); addNode('zone:'+z.id, z.layer, c[0], c[1], OBJ.zones[z.id].top, {pick:'zone', id:z.id}); }
  for (const h of s.hazards) addNode('hazard:'+h.id, h.layer, h.c[0], h.c[1], 0.5, {pick:'hazard', id:h.id});
  if (s.egress){ const a=s.egress.nodes.find(n=>n.assembly); addNode('egress:x', 'hitl', a.x, a.y, 0.6, {pick:'egress', id:'x'}); }
  for (const ag of s.agents) addNode('agent:'+ag.id, 'bots', ag.track[0][1], ag.track[0][2], 0, {pick:'agent', id:ag.id});
}

/* advisory coupling field Φ = σmax(P ⊗ O)/θ, computed as ‖P‖·‖O‖ since the coupling is rank one; never used for a verdict */
const LW = {hum:1.0, eng:0.7, elec:0.7, sov:0.4, bots:0.3, net:0.5, hitl:0.8, org:0.3, carbon:0.3, mine:0.6};
function couplingAt(x, y, t){
  const s=S.site; let ph=0, pa=0;
  for (const h of s.hazards){ const R=hazR(h,t); if (R<0) continue; const d=Math.hypot(x-h.c[0], y-h.c[1]); ph=Math.max(ph, Math.max(0, 1.6*(1 - d/(R*1.6+1e-6)))); }
  for (const ag of s.agents){ if (ag.type==='drone') continue; const p=poseAt(ag,t); pa += Math.exp(-Math.hypot(x-p[1], y-p[2])/12); }
  let o1=0, o2=0, o3=0;
  for (const z of s.zones){ if (z.kind!=='keepout') continue; if (sdPoly(x,y,z._poly) > z.d + z.band) continue; const w=LW[z.layer]||0.4;
    if (z.layer==='hum') o1=Math.max(o1,w); else if (z.layer==='eng'||z.layer==='elec') o2=Math.max(o2,w); else o3=Math.max(o3,w); }
  return Math.hypot(ph, pa) * Math.hypot(o1, o2, o3);
}
function paintField(){ const F=OBJ.field; if (!F || !F.pl.visible) return; const [x0,y0,x1,y1]=S.site.extent, d=F.tex.image.data;
  for (let j=0;j<F.H;j++) for (let i=0;i<F.W;i++){ const x=x0+(i+0.5)/F.W*(x1-x0), y=y0+(j+0.5)/F.H*(y1-y0), phi=couplingAt(x,y,S.t), k=(j*F.W+i)*4;
    const hot = phi>=1; d[k]=hot?210:138; d[k+1]=hot?57:31; d[k+2]=hot?47:184; d[k+3]=Math.min(1,phi)*(hot?150:95); }
  F.tex.needsUpdate=true; }

const VC = v => v==='BLOCK'?C3.red:(v==='ESCALATE'?C3.purple:null);
function updateScene(){
  const s=S.site, k=S.k, t=S.t, showStrata=document.getElementById('optStrata').checked, F=S.focus;
  const zoneV = {};
  for (const z of s.zones){ let v='PASS'; for (const ag of s.agents){ const h=S.run.rows[ag.id][k].hits.find(x=>x.ref===z.id); if (h && RANK[h.v]>RANK[v]) v=h.v; } zoneV[z.id]=v;
    const o=OBJ.zones[z.id], c=VC(v);
    if (!o.air) o.mesh.material.emissive.set(v==='BLOCK'?0x3a0806:(v==='ESCALATE'?0x1e0a2a:0x000000));
    const contested = CONTESTS.some(x=>x.site===s.id && x.target==='zone:'+z.id);
    o.edges.material.color.set(c||(contested?C3.purple:C3.line)); o.edges.material.opacity = (c||contested)?0.95:(o.air?.5:.22);
    if (o.ring){ o.ring.visible=document.getElementById('optSetback').checked; o.ring.material.color.set(c||C3.line); } }
  for (const hz of s.hazards){ const R=hazR(hz,t), o=OBJ.hazards[hz.id]; o.m.visible=o.w.visible=R>0; if (R>0){ o.m.scale.set(R,R,R); o.w.scale.set(R,R,1); } }
  for (const ag of s.agents){ const row=S.run.rows[ag.id][k], p=row.pose, o=OBJ.agents[ag.id], z=p[3]||0;
    o.g.position.copy(V(p[1],p[2],0)); o.body.position.z = z + (ag.type==='drone'?0.3:(ag.type==='truck'?1.4:0.9));
    const nx=S.run.rows[ag.id][Math.min(k+1,S.run.steps-1)].pose, dir=Math.atan2(nx[2]-p[2], nx[1]-p[1]); if (Math.hypot(nx[1]-p[1],nx[2]-p[2])>0.01) o.body.rotation.z = (ag.type==='robot'?0:dir);
    if (ag.type==='robot') o.body.rotation.set(Math.PI/2,0,0);
    o.ring.material.color.set(VC(row.worst.v)||C3.dark);
    const n=OBJ.nodes['agent:'+ag.id]; n.m.position.copy(V(p[1],p[2],layerZ('bots'))); n.drop.geometry.setFromPoints([V(p[1],p[2],z+1.5), V(p[1],p[2],layerZ('bots')-GEO.s*1.9)]); n.drop.computeLineDistances();
    n.verdict=row.worst.v; }
  for (const h of s.hazards){ const n=OBJ.nodes['hazard:'+h.id]; n.verdict = s.agents.some(ag => (S.run.rows[ag.id][k].hits.find(x=>x.ref===h.id)||{}).v==='BLOCK')?'BLOCK':(hazR(h,t)>0?'ESCALATE':'PASS'); }
  for (const z of s.zones) OBJ.nodes['zone:'+z.id].verdict = zoneV[z.id];
  if (s.egress) OBJ.nodes['egress:x'].verdict = S.run.rows.egress[k].v;
  // nodes, strata, focus
  for (const key in OBJ.nodes){ const n=OBJ.nodes[key], c=VC(n.verdict), dim = F && n.layer!==F, sel = S.sel && key===S.sel.kind+':'+S.sel.id;
    n.m.visible = n.drop.visible = showStrata;
    n.m.material.color.set(c || C3.metal); n.m.material.emissive.set(c ? (n.verdict==='BLOCK'?0x3a0806:0x2a0838) : 0x000000);
    n.m.material.opacity = dim ? .18 : 1; n.drop.material.opacity = dim ? .08 : .45;
    const sc = GEO.s*(sel?1.45:1); n.m.scale.set(sc, sc, sc*1.9); }
  for (const k2 in OBJ.strata){ const o=OBJ.strata[k2]; o.g.visible=showStrata; const dim = F && k2!==F;
    o.rect.material.opacity = dim ? .12 : (F===k2 ? 1 : (o.used?.75:.3)); o.lab.material.opacity = dim ? .25 : 1; }
  // couplings: each machine to the rules it is being checked against closely right now
  while (OBJ.couple.children.length){ const c=OBJ.couple.children.pop(); c.geometry.dispose(); }
  OBJ.couple.visible = showStrata;
  const tube = (a, b, v) => { const mid=a.clone().lerp(b,0.5); mid.z += GEO.gap*0.9;
    const geo=new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 28, GEO.s*(v==='PASS'?0.07:0.14), 6, false);
    const m=new THREE.Mesh(geo, v==='PASS' ? std({color:0xc4c7cc, roughness:.4, metalness:.3}) : std({color:VC(v), roughness:.3, metalness:.2, emissive:v==='BLOCK'?0x3a0806:0x2a0838}));
    OBJ.couple.add(m); };
  for (const ag of s.agents){ const a=OBJ.nodes['agent:'+ag.id].m.position;
    for (const h of S.run.rows[ag.id][k].hits){ const zz = s.zones.find(z=>z.id===h.ref) || s.hazards.find(x=>x.id===h.ref); const band = zz.band || 4;
      if (h.v==='PASS' && h.c > band*4) continue; if (F && zz.layer!==F && F!=='bots') continue;
      tube(a, OBJ.nodes[(h.kind==='hazard'?'hazard:':'zone:')+h.ref].m.position, h.v); } }
  if (s.egress && S.run.rows.egress[k].v!=='PASS') for (const h of s.hazards) if (hazR(h,t)>0) tube(OBJ.nodes['egress:x'].m.position, OBJ.nodes['hazard:'+h.id].m.position, S.run.rows.egress[k].v);
  if (OBJ.egress){ const e=S.run.rows.egress[k].e, open=new Set(e.open.map(([a,b])=>a+'|'+b)); OBJ.egress.g.visible=document.getElementById('optEgress').checked;
    for (const l of OBJ.egress.edges){ const ok=open.has(l.userData.a+'|'+l.userData.b); l.material.color.set(ok?C3.dark:C3.red); l.material.opacity = ok?.55:1; } }
  OBJ.field.pl.visible=document.getElementById('optField').checked; paintField(); paintHeat();
  const fm = fullMachines();
  for (const id in OBJ.agents){ OBJ.agents[id].g.visible = fm; OBJ.agents[id].drop.visible = fm; const n=OBJ.nodes['agent:'+id]; if (n){ n.m.visible = n.m.visible && fm; n.drop.visible = n.drop.visible && fm; } }
  if (OBJ.trails) for (const t of OBJ.trails) t.visible = fm; OBJ.couple.visible = OBJ.couple.visible && fm;
  if (OBJ.plan) OBJ.plan.visible = document.getElementById('optPlan').checked;
  if (VIEW==='field') buildSculpt();
  updateInfra(k); liveCalc();
  render(); if (COMP.on) drawComposition();
}
let raf=0;
function render(){ if (!R3 || raf || assembled()) return; raf=requestAnimationFrame(() => { raf=0; placeCam(); R3.render(VIEW==='field' && SC.scene ? SC.scene : scene, cam); if (VIEW==='site') placeLabels(); mapHUD(); }); }
function resize(){ if(!R3)return; const r=document.getElementById('stage').getBoundingClientRect(); R3.setSize(r.width, r.height, false); cam.aspect=r.width/Math.max(1,r.height); cam.updateProjectionMatrix(); render(); }
new ResizeObserver(resize).observe(document.getElementById('stage'));

const lblBox = document.getElementById('labels');
function placeLabels(){
  const r=cv.getBoundingClientRect(), out=[];
  const put = (v3, text, cls) => { const p=v3.clone().project(cam); if (p.z>1 || Math.abs(p.x)>1.05 || Math.abs(p.y)>1.05) return; out.push(`<span class="lbl ${cls||''}" style="left:${(p.x+1)/2*r.width}px;top:${(1-p.y)/2*r.height}px">${esc(text)}</span>`); };
  if (fullMachines()) for (const ag of S.site.agents){ const row=S.run.rows[ag.id][S.k], p=row.pose; put(V(p[1],p[2],(p[3]||0)+4), ag.id, row.worst.v==='BLOCK'?'b':(row.worst.v==='ESCALATE'?'e':'')); }
  if (S.sel && (S.sel.kind==='zone' || S.sel.kind==='hazard')){ const n=OBJ.nodes[S.sel.kind+':'+S.sel.id]; const z=S.site.zones.find(z=>z.id===S.sel.id)||S.site.hazards.find(h=>h.id===S.sel.id);
    if (n && z) put(n.m.position.clone().add(new THREE.Vector3(0,0,GEO.s*2.6)), LL(z.name), 'z'); }
  if (OBJ.plan && OBJ.plan.visible) for (const r of S.run.plan.filter(r => r.v!=='PASS' || (S.sel && S.sel.kind==='plan' && S.sel.id===r.id))){ const mid=V((r.p[0]+r.q[0])/2,(r.p[1]+r.q[1])/2,6); put(mid, `${Math.round(r.dist)} m / ${r.min} m`, r.v==='BLOCK'?'b':(r.v==='ESCALATE'?'e':'')); }
  lblBox.innerHTML = out.join('');
}

/* orbit: drag rotates, shift-drag or right-drag pans, wheel zooms */
let drag=null;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => { drag={x:e.clientX, y:e.clientY, pan:e.shiftKey||e.button===2, moved:false}; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { if (!drag && VIEW==='site'){ const q=hudGround(e); HUD.x=q?q[0]:null; HUD.y=q?q[1]:null; mapHUD(); } if(!drag) return; const dx=e.clientX-drag.x, dy=e.clientY-drag.y; if (Math.abs(dx)+Math.abs(dy)>3) drag.moved=true; drag.x=e.clientX; drag.y=e.clientY;
  if (drag.pan){ const k=ORB.r/900; ORB.cx += (dx*Math.sin(ORB.th) + dy*Math.cos(ORB.th))*k; ORB.cy += (-dx*Math.cos(ORB.th) + dy*Math.sin(ORB.th))*k; }
  else { ORB.th -= dx*0.007; ORB.ph=Math.max(0.12, Math.min(1.48, ORB.ph - dy*0.005)); } render(); });
cv.addEventListener('pointerup', e => { if (drag && !drag.moved) (VIEW==='field' ? sculptPick(e) : pick(e)); drag=null; });
cv.addEventListener('wheel', e => { e.preventDefault(); ORB.r=Math.max(60, Math.min(3000, ORB.r*Math.exp(e.deltaY*0.001))); render(); }, {passive:false});
const ray = new THREE.Raycaster();
function pick(e){
  const r=cv.getBoundingClientRect(), m=new THREE.Vector2((e.clientX-r.left)/r.width*2-1, -(e.clientY-r.top)/r.height*2+1); ray.setFromCamera(m, cam);
  const cand=[]; for (const k in OBJ.nodes) if (OBJ.nodes[k].m.visible) cand.push(OBJ.nodes[k].m);
  for (const id in OBJ.agents) OBJ.agents[id].body.traverse(o => o.isMesh && cand.push(o)); for (const id in OBJ.zones) cand.push(OBJ.zones[id].mesh); for (const id in OBJ.hazards) if (OBJ.hazards[id].m.visible) cand.push(OBJ.hazards[id].m);
  const hit = ray.intersectObjects(cand, false)[0];
  if (hit && hit.object.userData.pick){ const u=hit.object.userData; S.sel={kind:u.pick, id:u.id}; showTab('verdict'); refreshLive(); }
}

/* ───────────────────────── the layer panel ───────────────────────── */
function paneLayers(){
  const s=S.site, k=S.k;
  const rows = LAYERS.map(([key,n,en,zh]) => {
    const zs = s.zones.filter(z=>z.layer===key), hz = s.hazards.filter(h=>h.layer===key), count = zs.length + hz.length + (key==='bots'?s.agents.length:0) + (key==='hitl'&&s.egress?1:0);
    let v='PASS', tight=1;
    for (const ag of s.agents) for (const h of S.run.rows[ag.id][k].hits){ const zz = zs.find(z=>z.id===h.ref) || hz.find(x=>x.id===h.ref) || (key==='bots' && h.ref && (s.zones.find(z=>z.id===h.ref)||{}).layer==='bots' ? {band:1.5} : null);
      if (!zz) continue; if (RANK[h.v]>RANK[v]) v=h.v; tight=Math.min(tight, Math.max(0, h.c/((zz.band||4)*4))); }
    if (key==='hitl' && s.egress && RANK[S.run.rows.egress[k].v]>RANK[v]) v=S.run.rows.egress[k].v;
    const on = S.focus===key, R=ROLES[key];
    return `<div class="ly ${count?'used':'dim'} ${on?'on':''}" data-layer="${key}"><span class="egg"></span><span>${n} ${esc(L(en,zh))}</span>
      <span class="st">${count?(v==='PASS'?count+' '+(ZH?'条':(count===1?'rule':'rules')):`<span class="v ${v}">${v==='BLOCK'?L('BLOCK','阻止'):L('ESCALATE','升级')}</span>`):'–'}</span>
      ${count?`<span class="bar"><i style="width:${Math.round(tight*100)}%"></i></span>`:''}</div>
      ${on?`<div class="role"><div class="k">${L('Law','法律')}</div><p>${esc(LL(R.law))}</p>
        <div class="k">${L('Geometry','几何')}</div><p>${esc(LL(R.geom))}</p>
        <div class="k">${L('Deterministic rule','确定性规则')}</div><code>${esc(R.rule)}</code>
        <div class="k">${L('As a circuit','作为电路')}</div><p>${esc(LL(R.enc))}</p>
        <div class="k">${L('Standards','标准')}</div><p>${esc(LL(LAYER_STD[key]))}</p>
        ${zs.length||hz.length?`<div class="k">${L('On this site','本场地')}</div><p>${[...zs,...hz].map(z=>`<a href="#" data-pick="${z.c?'hazard':'zone'}:${z.id}">${esc(LL(z.name))}</a>`).join(' · ')}</p>`:''}</div>`:''}`; }).join('');
  $('pane-layers').innerHTML = `<p style="font-size:13px;margin-top:0">${L('Bar: margin left on the tightest rule of the layer, at this moment. Tap a layer to read its law and focus it in space.','横条：此刻该层面最紧规则剩余的裕度。点按层面可阅读其法律并在空间中聚焦。')}</p>${rows}`;
}
document.addEventListener('click', e => { const el=e.target.closest('[data-layer]'); if (!el) return; S.focus = S.focus===el.dataset.layer ? null : el.dataset.layer; paneLayers(); updateScene(); });
for (const id of ['optStrata','optPlan']) document.getElementById(id).onchange = () => updateScene();

/* ───────────────────────── roles: each loads only what it needs ───────────────────────── */
const ROLE_DEF = {
  operator:  {name:['Operator','运营方'], sub:['Ports, data centres, campuses. Full machines, verdicts, chip and evidence.','港口、数据中心、园区。完整的机器、判定、芯片与证据。'],
              tabs:['site','assets','verdict','threat','run','review','route','habitat','field','model','learn','test','impact','chip','evidence','intent','pilot'], machines:'full'},
  authority: {name:['Public authority','公共机构'], sub:['Regulators and international organisations. Plan checks, permits, declared impact, record verification. Machines as movement density only.','监管机构与国际组织。规划核查、许可、申报影响、记录核验。机器仅以移动密度呈现。'],
              tabs:['site','assets','review','route','habitat','run','model','learn','test','impact','evidence','intent','contest'], machines:'heat'},
  civic:     {name:['Civic auditor','公民审计'], sub:['Anyone affected. Shared geometry and impact on water, energy, carbon and land, open to contest. No machine identities.','任何受影响的人。共享几何以及对水、能源、碳与土地的影响，均可提出异议。不显示机器身份。'],
              tabs:['site','assets','review','route','habitat','impact','contest','model','learn','run','test'], machines:'heat'},
  engineer:  {name:['Edge engineer','边缘工程师'], sub:['Robotics and physical AI teams. The rule pack, the kernel, the protocol on the machine.','机器人与具身智能团队。规则包、内核、机器上的协议。'],
              tabs:['site','assets','chip','verdict','threat','review','route','habitat','field','model','learn','run','test','evidence','intent'], machines:'full'}
};
let ROLE = 'operator';
try { ROLE = localStorage.getItem('ete-role') || 'operator'; } catch(e){}
const RV = () => ROLE_DEF[ROLE] || ROLE_DEF.operator;
const fullMachines = () => RV().machines === 'full';

function applyRole(){
  const tabs = RV().tabs;
  for (const id of ['vIntent','vTopos']) $(id).hidden=!tabs.includes('intent');
  $('proofBtn').hidden=!tabs.includes('evidence');
  if (!tabs.includes('intent') && assembled()) setView('comp');
  for (const n of ALL_TABS){ const b=$('tab-'+n); if (b) b.style.display = tabs.includes(n) ? '' : 'none'; }
  if (!tabs.includes(S.tab)) S.tab = tabs[0];
  $('roleBtn').textContent = L(RV().name[0], RV().name[1]);
  $('optHeat').checked = !fullMachines() || $('optHeat').checked;
  if (!fullMachines() && S.sel && S.sel.kind==='agent') S.sel = defaultSel();
}
function defaultSel(){ const p=S.run && S.run.plan.find(r=>r.v!=='PASS'); return p ? {kind:'plan', id:p.id} : {kind:'zone', id:S.site.zones[0].id}; }
function roleModal(show){
  const m=$('roleModal'); m.hidden=!show; if (!show) return;
  m.querySelector('.rm-list').innerHTML = Object.entries(ROLE_DEF).map(([k,r]) => `<button type="button" class="rm-item ${k===ROLE?'on':''}" data-role="${k}"><b>${esc(L(r.name[0],r.name[1]))}</b><span>${esc(L(r.sub[0],r.sub[1]))}</span></button>`).join('');
}
document.addEventListener('click', e => { const b=e.target.closest('[data-role]'); if (!b) return; ROLE=b.dataset.role; try { localStorage.setItem('ete-role', ROLE); } catch(err){}
  roleModal(false); S.tab=RV().tabs.includes('intent')?'intent':'assets'; applyRole(); showTab(S.tab); refreshLive(); });

/* ───────────────────────── the ten layers against published standards ─────────────────────────
   A reference mapping to anchor each layer; not a formal conformance claim. */
const LAYER_STD = {
  org:   ['ISO 19650-1/-2 (information management with BIM) · ISO 55001 (asset management)','ISO 19650-1/-2（BIM 信息管理）· ISO 55001（资产管理）'],
  eng:   ['ISO 12100 (machinery risk assessment) · EN 50600 (data centre facilities)','ISO 12100（机械风险评估）· EN 50600（数据中心设施）'],
  elec:  ['ISO/IEC 30134-2 (PUE) · IEC 61850 (substation communication) · IEC 60364 (installations)','ISO/IEC 30134-2（PUE）· IEC 61850（变电站通信）· IEC 60364（电气装置）'],
  carbon:['ISO 14064-1 (GHG inventories) · ISO/IEC 30134-3 (renewable energy factor) · ISO 14001','ISO 14064-1（温室气体清单）· ISO/IEC 30134-3（可再生能源因子）· ISO 14001'],
  sov:   ['OGC CityGML 3.0 and GeoPose (where, in whose frame) · ICAO Annex 14 Vol. II (heliports) · Outer Space Treaty Art. VI, IX','OGC CityGML 3.0 与 GeoPose（何处、在谁的坐标系）· ICAO 附件 14 第二卷（直升机场）· 外空条约第六、九条'],
  hum:   ['ISO 45001 (occupational health and safety) · ISO 22301 (continuity) · Sphere Handbook','ISO 45001（职业健康安全）· ISO 22301（业务连续性）· Sphere 人道手册'],
  net:   ['ISO/IEC 27001 · IEC 62443 (OT security) · OGC SensorThings API','ISO/IEC 27001 · IEC 62443（运营技术安全）· OGC SensorThings API'],
  bots:  ['ISO 3691-4:2023 (driverless trucks, AMRs) · ISO 10218 (industrial robots) · ISO 13482 (robots in public zones)','ISO 3691-4:2023（无人驾驶工业车辆、AMR）· ISO 10218（工业机器人）· ISO 13482（公共区域机器人）'],
  hitl:  ['ISO/IEC 42001 (AI management) · IEEE 7001 (transparency of autonomous systems) · EU AI Act Art. 14','ISO/IEC 42001（AI 管理）· IEEE 7001（自主系统透明度）· 欧盟 AI 法第 14 条'],
  mine:  ['OECD Due Diligence Guidance for mineral supply chains · ISO 14001 · Artemis Accords Sec. 10 (space resources)','OECD 矿产供应链尽责管理指南 · ISO 14001 · 阿耳忒弥斯协定第 10 节（空间资源）']
};
const GEOM_STD = ['Geometry and exchange: IFC (ISO 16739-1) · OGC CityGML 3.0 · IndoorGML 2.0 · GeoPose 1.0','几何与交换：IFC（ISO 16739-1）· OGC CityGML 3.0 · IndoorGML 2.0 · GeoPose 1.0'];

/* ───────────────────────── impact: declared operating parameters, computed and contestable ───────────────────────── */
const polyArea = P => Math.abs(P.reduce((a,p,i)=>{ const q=P[(i+1)%P.length]; return a + p[0]*q[1]-q[0]*p[1]; },0))/2;
const IMPACT = {
  campus: {note:['Example declaration for illustration. Replace each value with the operator\'s metered figure; until then every result here is a claim, not a measurement.','示例申报，仅供说明。请将每个数值替换为运营方的计量数据；在此之前，这里的每个结果都是声明而非测量。'],
    inputs:[
      {id:'it',  name:['IT load','IT 负载'], unit:'MW', v:20, std:'ISO/IEC 30134-1'},
      {id:'pue', name:['Power usage effectiveness','电能使用效率 PUE'], unit:'', v:1.4, std:'ISO/IEC 30134-2'},
      {id:'wue', name:['Water per IT energy','单位 IT 能耗用水'], unit:'L/kWh', v:1.8, std:''},
      {id:'ref', name:['Renewable energy factor','可再生能源因子 REF'], unit:'0–1', v:0.3, std:'ISO/IEC 30134-3'},
      {id:'ef',  name:['Grid emission factor','电网排放因子'], unit:'t CO₂/MWh', v:0.1, std:'ISO 14064-1'}],
    outputs: v => [
      {name:['Facility energy per year','设施年能耗'], val:v.it*v.pue*8760, unit:'MWh', f:'IT × PUE × 8,760 h'},
      {name:['Water per year','年用水量'], val:v.it*8760*1000*v.wue/1000, unit:'m³', f:'IT × 8,760 h × WUE'},
      {name:['Emissions per year','年排放'], val:v.it*v.pue*8760*(1-v.ref)*v.ef, unit:'t CO₂', f:'energy × (1 − REF) × grid factor'}]},
  moon: {note:['Concept figures for illustration. Lunar operations would declare these to the public under transparency commitments.','概念数值，仅供说明。月面运营应依透明承诺向公众申报。'],
    inputs:[
      {id:'ice', name:['Ice extracted','冰开采量'], unit:'t/yr', v:120, std:'Artemis Accords Sec. 10'},
      {id:'kw', name:['Base power','基地功率'], unit:'kW', v:400, std:''},
      {id:'landings', name:['Landings','着陆次数'], unit:'/yr', v:6, std:'Artemis Accords Sec. 11'}],
    outputs: v => [
      {name:['Water withdrawn from a shared resource','从共有资源取水'], val:v.ice*0.9, unit:'m³/yr', f:'ice × 0.9 m³/t'},
      {name:['Energy per year','年能耗'], val:v.kw*8.76, unit:'MWh', f:'kW × 8,760 h / 1,000'},
      {name:['Ejecta events near others\' sites','可能波及他方的喷溅事件'], val:v.landings, unit:'/yr', f:'landings per year'}]}
};
const IMP_VAL = {};
function impactVals(){ const I=IMPACT[S.site.id]; if (!I) return null; const v = IMP_VAL[S.site.id] = IMP_VAL[S.site.id] || Object.fromEntries(I.inputs.map(x=>[x.id,x.v])); return v; }
function paneImpact(){
  const s=S.site, I=IMPACT[s.id], editable = ROLE==='operator' || ROLE==='authority';
  const land = {};
  for (const z of s.zones) if (z.id!=='river') land[z.layer] = (land[z.layer]||0) + polyArea(z._poly)/10000;
  const landRows = Object.entries(land).sort((a,b)=>b[1]-a[1]).map(([k,ha]) => `<div class="sr"><span class="sl">${layerNo(k)} ${esc(layerName(k))}</span><span class="sb"><i style="width:${Math.min(100,ha/Math.max(...Object.values(land))*100).toFixed(0)}%"></i></span><span class="sv num">${ha.toFixed(1)} ha</span></div>`).join('');
  let html = `<h2>${L('What this infrastructure takes','这项基础设施消耗了什么')}</h2>
   <p>${L('We measure what the infrastructure uses and occupies, never what it does inside. These figures are shared with everyone affected and can be contested.','我们只衡量基础设施使用与占据了什么，从不涉及其内部功能。这些数字向所有受影响者公开，并可被提出异议。')}</p>`;
  if (I){ const v=impactVals();
    html += `<div class="sec"><span class="cap">${L('Declared by the operator','运营方申报')}</span><p class="note">${esc(LL(I.note))}</p>
      ${I.inputs.map(x=>`<div class="imp-in"><label for="imp-${x.id}">${esc(LL(x.name))}${x.std?` <span class="chip">${x.std}</span>`:''}</label>
        <input id="imp-${x.id}" type="number" step="any" value="${v[x.id]}" ${editable?'':'disabled'} data-imp="${x.id}"><span class="u">${x.unit}</span></div>`).join('')}</div>
     <div class="sec"><span class="cap">${L('Computed, deterministic','计算所得，确定性')}</span>
      <ul class="list">${I.outputs(v).map((o,i)=>`<li data-contest="impact:${i}"><span class="t">${esc(LL(o.name))}</span><span class="num" style="color:#141418">${Math.round(o.val).toLocaleString('en-US')} ${o.unit}</span><span class="s">${esc(o.f)} · ${L('tap to contest','点按以提出异议')}</span></li>`).join('')}</ul></div>`;
  } else html += `<p class="note">${L('No operating parameters have been declared for this site yet.','该场地尚未申报运营参数。')}</p>`;
  html += `<div class="sec"><span class="cap">${L('Land, by layer','按层面的用地')}</span><div class="sil land">${landRows}</div></div>`;
  if (S.run.plan.length) html += `<div class="sec"><span class="cap">${L('Shared boundaries','共享的边界')}</span><ul class="list">${S.run.plan.filter(r=>r.src==='law').map(r=>`<li data-pick="plan:${r.id}"><span class="t">${esc(refName(r.a))} ↔ ${esc(refName(r.b))}</span>${vChip(r.v)}<span class="s num">${Math.round(r.dist)} m / ${r.min} m · ${L('law','法律')}</span></li>`).join('')}</ul></div>`;
  $('pane-impact').innerHTML = html;
  document.querySelectorAll('[data-imp]').forEach(inp => inp.onchange = () => { const x=parseFloat(inp.value); if (isFinite(x)){ IMP_VAL[S.site.id][inp.dataset.imp]=x; paneImpact(); } });
}

/* ───────────────────────── contest: civic, shared, from the workshop handout ───────────────────────── */
const FIVE_Q = [['situation','What is happening, where, which machines','发生了什么、在哪里、涉及哪些机器'],['actors','Who decides, complies, absorbs harm','谁决策、谁遵守、谁承受伤害'],['pressure','What runs out or cascades','什么会耗尽或连锁'],['boundary','What limit or right must hold','哪项限制或权利必须守住'],['evidence','What record lets others check','什么记录能让他人核验']];
const POLES = [['ease','uneasy','at ease','不安','安心'],['control','powerless','in control','无力','掌控'],['trust','suspicious','trusting','怀疑','信任']];
let DB=null, UID=null, CONTESTS=[], DB_STATE='waiting', CANWRITE=null;
function targets(){ const s=S.site, t=[{k:'site', n:LL(s.name)}];
  for (const r of S.run.plan) t.push({k:'plan:'+r.id, n:`${refName(r.a)} ↔ ${refName(r.b)}`});
  const I=IMPACT[s.id]; if (I) I.outputs(impactVals()).forEach((o,i)=>t.push({k:'impact:'+i, n:LL(o.name)}));
  for (const z of s.zones) t.push({k:'zone:'+z.id, n:LL(z.name)}); return t; }
let PRE = null;
function paneContest(){
  const T=targets(), mine = CONTESTS.filter(c=>c.site===S.site.id);
  const byT = {}; for (const c of mine) (byT[c.target]=byT[c.target]||[]).push(c);
  const avg = k => mine.length ? mine.reduce((a,c)=>a+(c.feel?.[k]??50),0)/mine.length : null;
  const status = DB_STATE==='ready' ? '' : DB_STATE==='waiting' ? L('Connecting to the shared record…','正在连接共享记录…') : L('Shared contests are available on the published page for signed-in viewers. Nothing typed here is saved.','共享异议仅在已发布页面上对登录的查看者可用。此处输入的内容不会被保存。');
  $('pane-contest').innerHTML = `<h2>${L('Contest the shared geometry','对共享几何提出异议')}</h2>
   <p>${L('Infrastructure that shares space, water or air with everyone can be contested by everyone. Pick what you contest, answer one of the five questions, and place yourself on the three scales.','与所有人共享空间、水或空气的基础设施，可以被所有人提出异议。选择异议对象，回答五个问题之一，并在三个尺度上标出你的位置。')}</p>
   ${status?`<p class="note">${esc(status)}</p>`:''}
   <form id="cForm" class="cform">
    <label for="cTarget" class="cap">${L('What you contest','异议对象')}</label>
    <select id="cTarget">${T.map(t=>`<option value="${esc(t.k)}" ${PRE===t.k?'selected':''}>${esc(t.n)}</option>`).join('')}</select>
    <label for="cQ" class="cap">${L('Question','问题')}</label>
    <select id="cQ">${FIVE_Q.map(q=>`<option value="${q[0]}">${esc(L(q[1],q[2]))}</option>`).join('')}</select>
    ${POLES.map(p=>`<div class="pole"><span>${esc(L(p[1],p[3]))}</span><input type="range" id="cF-${p[0]}" min="0" max="100" value="50" aria-label="${esc(L(p[1]+' to '+p[2], p[3]+'到'+p[4]))}"><span>${esc(L(p[2],p[4]))}</span></div>`).join('')}
    <label for="cText" class="cap">${L('Your word, or a sentence','一个词，或一句话')}</label>
    <textarea id="cText" maxlength="600" style="min-height:70px"></textarea>
    <div class="row"><button class="btn solid" type="submit" ${DB_STATE==='ready'&&CANWRITE!==false?'':'disabled'}>${L('File contest','提交异议')}</button><span id="cMsg" class="cap"></span></div>
   </form>
   ${mine.length?`<div class="sec"><span class="cap">${L('Where people stand','众人的位置')} · ${mine.length}</span>${POLES.map(p=>{ const a=avg(p[0]); return `<div class="sr"><span class="sl">${esc(L(p[1],p[3]))}</span><span class="sb"><i style="width:${a.toFixed(0)}%"></i></span><span class="sv">${esc(L(p[2],p[4]))}</span></div>`; }).join('')}</div>`:''}
   <div class="sec"><span class="cap">${L('Contests on this site','本场地的异议')}</span>${mine.length?Object.entries(byT).map(([t,cs])=>`<div class="cgroup"><b>${esc((T.find(x=>x.k===t)||{n:t}).n)}</b> <span class="chip">${cs.length}</span>${cs.slice(-4).reverse().map(c=>`<p><span class="cap">${esc(L(...(()=>{const q=FIVE_Q.find(q=>q[0]===c.q)||FIVE_Q[0]; return [q[1],q[2]];})()))}</span><br>${esc(c.text||'')}</p>`).join('')}</div>`).join(''):`<p class="note">${L('None yet. The first contest opens the record.','尚无异议。第一条异议将开启记录。')}</p>`}</div>`;
  $('cForm').onsubmit = async e => { e.preventDefault(); if (!DB || !UID) return;
    const item = {site:S.site.id, target:$('cTarget').value, q:$('cQ').value, text:$('cText').value.trim().slice(0,600), feel:Object.fromEntries(POLES.map(p=>[p[0], +$('cF-'+p[0]).value])), t:new Date().toISOString()};
    try { const ref=DB.doc('contests/'+UID); const snap=await ref.get(); const items=(snap.exists && Array.isArray(snap.data().items)) ? snap.data().items.slice(-49) : [];
      await ref.set({items:[...items, item]}); $('cMsg').textContent = L('Filed','已提交'); $('cText').value=''; }
    catch(err){ $('cMsg').textContent = err && err.code==='invalid_argument' ? L('Your access level reads contests but cannot file them','您的权限可以阅读异议但不能提交') : L('Could not file it. Try again.','提交失败，请重试。'); if (err && err.code==='invalid_argument') CANWRITE=false; } };
}
document.addEventListener('click', e => { const el=e.target.closest('[data-contest]'); if (!el) return; PRE=el.dataset.contest; if (RV().tabs.includes('contest')) showTab('contest'); else toast(L('Switch to Civic auditor or Public authority to contest','切换为公民审计或公共机构以提出异议')); });
(async () => {
  try { if (!(window.claude && window.claude.use)) { DB_STATE='off'; return; }
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user){ DB_STATE='off'; if (S.tab==='contest') paneContest(); return; }
    DB=db; UID = await user.id(); try { CANWRITE = await user.can('data.write'); } catch(e){}
    if (!UID){ DB_STATE='off'; if (S.tab==='contest') paneContest(); return; }
    const timer = setTimeout(() => { if (DB_STATE==='waiting'){ DB_STATE='slow'; if (S.tab==='contest') paneContest(); } }, 10000);
    DB.collection('contests').onSnapshot(snap => { clearTimeout(timer); DB_STATE='ready';
      CONTESTS = snap.docs.flatMap(d => (d.data().items||[]).map(x=>({...x, by:d.id}))); if (S.tab==='contest') paneContest(); updateScene(); },
      () => { clearTimeout(timer); DB_STATE='off'; if (S.tab==='contest') paneContest(); });
  } catch(e){ DB_STATE='off'; }
})();

/* ───────────────────────── movement heat map (from the tracks themselves) and your own imagery ───────────────────────── */
function heatGrid(){
  const s=S.site, [x0,y0,x1,y1]=s.extent, W=72, H=Math.max(8, Math.round(72*(y1-y0)/(x1-x0))), g=new Float32Array(W*H);
  for (const ag of s.agents){ if (ag.type==='drone') continue; for (const r of S.run.rows[ag.id]){ if (r.t > S.t) break; const p=r.pose;
      const i=Math.floor((p[1]-x0)/(x1-x0)*W), j=Math.floor((p[2]-y0)/(y1-y0)*H);
      for (let dj=-1;dj<=1;dj++) for (let di=-1;di<=1;di++){ const a=i+di, b=j+dj; if (a>=0&&a<W&&b>=0&&b<H) g[b*W+a] += (di||dj)?0.35:1; } } }
  let m=0; for (const v of g) m=Math.max(m,v); return {g, W, H, m};
}
let GROUND_IMG = null;
function paintHeat(){
  if (!OBJ.heat) return; const on=$('optHeat').checked; OBJ.heat.pl.visible=on; if (!on) return;
  const {g,W,H,m}=heatGrid(), T=OBJ.heat;
  if (T.W!==W||T.H!==H){ T.tex.dispose(); T.tex=new THREE.DataTexture(new Uint8Array(W*H*4), W, H, THREE.RGBAFormat); T.tex.magFilter=THREE.LinearFilter; T.pl.material.map=T.tex; T.W=W; T.H=H; }
  const d=T.tex.image.data; for (let k=0;k<W*H;k++){ const v=m?Math.sqrt(g[k]/m):0; d[k*4]=138+v*90; d[k*4+1]=31+v*20; d[k*4+2]=184-v*140; d[k*4+3]=v>0.02?40+v*170:0; }
  T.tex.needsUpdate=true; T.pl.material.needsUpdate=true;
}
function addHeatAndImagery(){
  const [x0,y0,x1,y1]=S.site.extent, tex=new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat);
  const pl=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,y1-y0), new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false}));
  pl.position.set((x0+x1)/2,(y0+y1)/2,0.7); root3.add(pl); OBJ.heat={pl, tex, W:1, H:1};
  if (GROUND_IMG && GROUND_IMG.site===S.site.id){ const t=new THREE.TextureLoader().load(GROUND_IMG.url, () => render()); t.encoding=THREE.sRGBEncoding;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,y1-y0), new THREE.MeshBasicMaterial({map:t})); m.position.set((x0+x1)/2,(y0+y1)/2,0.3); root3.add(m); }
}

/* ───────────────────────── maps: bundled imagery, OSM context, the site grid and the map read-out ───────────────────────── */
const BM_TEX = {};
function addBasemap(bm, s){
  const [bx0,by0,bx1,by1]=bm.bounds;
  let t=BM_TEX[s.id];
  if (!t){ t=new THREE.TextureLoader().load(bm.img, () => render()); t.encoding=THREE.sRGBEncoding; t.anisotropy=8; BM_TEX[s.id]=t; }
  const seg = GZ.flat ? [1,1] : [Math.ceil((bx1-bx0)/20), Math.ceil((by1-by0)/20)];        // 20 m facets where the ground has relief
  const sheet = dz => drape(new THREE.PlaneGeometry(bx1-bx0, by1-by0, ...seg).translate((bx0+bx1)/2, (by0+by1)/2, dz));
  const img=new THREE.Mesh(sheet(0.02), GZ.flat ? new THREE.MeshBasicMaterial({map:t, toneMapped:false}) : std({map:t, roughness:1, metalness:0}));
  img.receiveShadow=!GZ.flat; root3.add(img);
  const sh=new THREE.Mesh(sheet(0.05), new THREE.ShadowMaterial({opacity:.28}));   // shadows of the massing on the photo
  sh.receiveShadow=true; root3.add(sh);
  addRelief(bm, s);
  const [x0,y0,x1,y1]=s.extent;                                              // the site extent, as a fine frame on the map
  root3.add(line([V(x0,y0,.3),V(x1,y0,.3),V(x1,y1,.3),V(x0,y1,.3),V(x0,y0,.3)], s.lunar?0xffffff:0x141418, 0, .55));
  const mat=std({color:C3.mass, roughness:.55, transparent:true, opacity:.9});
  for (const b of bm.buildings){
    const shp=new THREE.Shape(b.p.map(p => new THREE.Vector2(p[0],p[1]))), h=b.roof?0.8:Math.max(3,b.h);
    const m=new THREE.Mesh(drape(new THREE.ExtrudeGeometry(shp, {depth:h, bevelEnabled:false})), mat); m.position.z=b.roof?Math.max(3,b.h-0.8):0.05;
    m.castShadow=m.receiveShadow=true; root3.add(m); }
  for (const pl of bm.piers) root3.add(line(pl.map(p => V(p[0],p[1],.35)), 0xf4f4f2, 0, .9));
}
/* relief: the map as a cut block. Its walls show what is under the datum (sea water down to the seabed, then ground);
   around it, the real land and seabed. Vertical scale 1:1. Barcelona from EMODnet (relief.js), the Moon from LOLA. */
function reliefAt(s){ const R=typeof RELIEF!=='undefined'&&RELIEF[s.id]; if (!R) return null;
  return (x,y)=>{ const i=Math.max(0,Math.min(R.w-1.001,(x-R.x0)/R.step)), j=Math.max(0,Math.min(R.h-1.001,(y-R.y0)/R.step)), i0=Math.floor(i), j0=Math.floor(j), fx=i-i0, fy=j-j0, Z=(a,b)=>R.z[b*R.w+a]/10;
    return (Z(i0,j0)*(1-fx)+Z(i0+1,j0)*fx)*(1-fy)+(Z(i0,j0+1)*(1-fx)+Z(i0+1,j0+1)*fx)*fy; }; }
function wall(pts, top, bot, color, opacity){
  const P=[], I=[]; pts.forEach(([x,y],i)=>{ P.push(x,y,top(x,y), x,y,bot(x,y)); if (i){ const a=2*i-2; I.push(a,a+1,a+2, a+1,a+3,a+2); } });
  const g=new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals();
  return new THREE.Mesh(g, std({color:new THREE.Color(color).multiplyScalar(.55), roughness:1, side:THREE.DoubleSide, transparent:opacity<1, opacity, depthWrite:opacity>=1})); }
function addRelief(bm, s){
  const rf=reliefAt(s); if (GZ.flat && !rf) return;
  const [bx0,by0,bx1,by1]=bm.bounds, n=80, ring=[];
  for (let i=0;i<=n;i++) ring.push([bx0+(bx1-bx0)*i/n, by0]); for (let i=1;i<=n;i++) ring.push([bx1, by0+(by1-by0)*i/n]);
  for (let i=1;i<=n;i++) ring.push([bx1-(bx1-bx0)*i/n, by1]); for (let i=1;i<=n;i++) ring.push([bx0, by1-(by1-by0)*i/n]);
  const G=new THREE.Group(); G.userData.relief=true;
  if (!GZ.flat){                                                     // the Moon: regolith down to a base below the lowest point
    const base=(bm.zmin-GZ.z0)-60; G.add(wall(ring, (x,y)=>GZ(x,y), ()=>base, 0x5e5e62, 1)); }
  else {                                                             // the sea: water from the datum to the seabed, ground below
    const seabed=(x,y)=>Math.min(0, rf(x,y)), base=-60;
    G.add(wall(ring, ()=>0, seabed, 0x3f7aa3, .7), wall(ring, seabed, ()=>base, 0x7a6f5c, 1));
    // surrounding terrain: land rises from the map edge, the seabed runs on at its surveyed depth
    const R=RELIEF[s.id], P=[], C=[], I=[], col=new THREE.Color(), out=(x,y)=>Math.max(bx0-x, x-bx1, by0-y, y-by1, 0);
    for (let j=0;j<R.h;j++) for (let i=0;i<R.w;i++){ const x=R.x0+i*R.step, y=R.y0+j*R.step, r=R.z[j*R.w+i]/10, ramp=Math.min(1,out(x,y)/400);
      const z = r>0 ? r*ramp : r; P.push(x,y,z-0.3);
      if (r>0) col.set(0xcfc7b4).lerp(new THREE.Color(0x8a8068), Math.min(1,r/180)); else col.set(0x6f9cba).lerp(new THREE.Color(0x1d4563), Math.min(1,-r/45));
      col.convertSRGBToLinear(); C.push(col.r,col.g,col.b); }
    for (let j=0;j<R.h-1;j++) for (let i=0;i<R.w-1;i++){ const x=R.x0+(i+.5)*R.step, y=R.y0+(j+.5)*R.step; if (out(x,y)===0) continue;
      const a=j*R.w+i; I.push(a,a+1,a+R.w, a+1,a+R.w+1,a+R.w); }
    const tg=new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(P,3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(C,3)); tg.setIndex(I); tg.computeVertexNormals();
    // the scene's sun is tuned for white massing, so lit terrain is scaled down to read at its true colour
    const terr=new THREE.Mesh(tg, std({vertexColors:true, color:0x9a9a9a, roughness:1})); terr.receiveShadow=true; G.add(terr);
    const sea=new THREE.Shape([new THREE.Vector2(R.x0,R.y0), new THREE.Vector2(R.x0+(R.w-1)*R.step,R.y0), new THREE.Vector2(R.x0+(R.w-1)*R.step,R.y0+(R.h-1)*R.step), new THREE.Vector2(R.x0,R.y0+(R.h-1)*R.step)]);
    sea.holes.push(new THREE.Path([new THREE.Vector2(bx0,by0), new THREE.Vector2(bx0,by1), new THREE.Vector2(bx1,by1), new THREE.Vector2(bx1,by0)]));
    const water=new THREE.Mesh(new THREE.ShapeGeometry(sea), new THREE.MeshBasicMaterial({color:0x5b8db0, transparent:true, opacity:.22, depthWrite:false})); water.position.z=0.01; G.add(water); }
  root3.add(G); }
/* the port node: undersea cable landing, satellite fix, telemetry radio (port-node.js); each item names its layer */
function addInfra(s){
  OBJ.infra=null; const N=typeof PORT_NODE!=='undefined'&&PORT_NODE[s.id]; if (!N) return;
  const G=new THREE.Group(), bm=basemapOf(s), [bx0,by0,bx1,by1]=bm?bm.bounds:s.extent, o={g:G, beams:{}, links:{}, mast:null};
  for (const it of N.infra){
    if (it.kind==='cable'){                                            // off the map: a bearing from the map edge, never a guessed route
      const [X,Y]=it.at, d=Math.hypot(X,Y), ux=X/d, uy=Y/d, k=Math.min((bx1-ORB.cx)/ux, (by1-ORB.cy)/uy), ex=ORB.cx+ux*k, ey=ORB.cy+uy*k, far=900;
      G.add(line([V(ex,ey,1), V(ex+ux*far,ey+uy*far,1)], 0x1f4f6e, 9, .9));
      const pin=new THREE.Mesh(new THREE.ConeGeometry(9,30,4), std({color:0x1f4f6e, roughness:.4})); pin.rotation.x=-Math.PI/2; pin.position.copy(V(ex+ux*far,ey+uy*far,16)); G.add(pin);
      const lab=textSprite(LL(it.label)+' · '+(d/1000).toFixed(1)+' km', 40, '#1f4f6e'); lab.position.copy(V(ex+ux*far,ey+uy*far,80)); lab.scale.set(lab.userData.aspect*48,48,1); G.add(lab); }
    if (it.kind==='telemetry' && it.at){ const m=new THREE.Mesh(new THREE.CylinderGeometry(1.2,2.4,34,10), std({color:0x2b2b30, roughness:.4, metalness:.4})); m.rotation.x=Math.PI/2; m.position.copy(V(it.at[0],it.at[1],17)); G.add(m); o.mast=it.at;
      const lab=textSprite(LL(it.label), 34, '#2b2b30'); lab.position.copy(V(it.at[0],it.at[1],44)); lab.scale.set(lab.userData.aspect*14,14,1); G.add(lab); } }
  for (const ag of s.agents){ if (ag.type!=='boat' && ag.type!=='usv' && ag.type!=='vessel' && !/USV/.test(ag.id)) continue;
    o.beams[ag.id]=line([V(0,0,0),V(0,0,1)], 0x6a3fb0, 4, .7); o.links[ag.id]=line([V(0,0,0),V(0,0,1)], 0x2b2b30, 3, .6); G.add(o.beams[ag.id], o.links[ag.id]); }
  root3.add(G); OBJ.infra=o; }
function updateInfra(k){
  const o=OBJ.infra; if (!o) return; o.g.visible=$('optInfra').checked; if (!o.g.visible) return;
  for (const id in o.beams){ const p=S.run.rows[id][k].pose, gap=!!S.run.rows[id][k].worst.gap;
    o.beams[id].geometry.setFromPoints([V(p[1],p[2],3), V(p[1],p[2],260)]); o.beams[id].computeLineDistances(); o.beams[id].visible=!gap;
    if (o.mast){ o.links[id].geometry.setFromPoints([V(p[1],p[2],3), V(o.mast[0],o.mast[1],32)]); o.links[id].computeLineDistances(); o.links[id].visible=!gap; } } }
/* the live calculation for the selected machine at this moment: every term of the verdict, recomputed from the pose */
function liveCalc(){
  const el=$('calc'); if (!el) return; const on=VIEW==='site' && !GR.on && $('optCalc').checked; el.hidden=!on; if (!on) return;
  const s=S.site, ag=s.agents.find(a=>S.sel?.kind==='agent'&&S.sel.id===a.id)||s.agents[0], row=S.run.rows[ag.id][S.k], p=row.pose, f=v=>Number.isFinite(v)?v.toFixed(2):'—';
  if (row.worst.gap){ el.innerHTML=`<b>${esc(ag.id)} · t = ${S.t.toFixed(1)} s</b><p>${L('No position received: every term is unknown, so v = UNKNOWN (never PASS).','未收到位置：各项未知，故 v = UNKNOWN（绝不为 PASS）。')}</p>`; return; }
  const terms=s.zones.filter(z=>z.applies.includes(ag.type)).map(z=>{ const sd=sdPoly(p[1],p[2],z._poly), h=row.hits.find(x=>x.ref===z.id); return {z, sd, h}; }).filter(x=>x.h).sort((a,b)=>a.h.c-b.h.c).slice(0,4);
  const rowsH=terms.map(({z,sd,h})=>{ const out=z.kind==='keepout';
    return `<tr class="${h.v==='BLOCK'?'b':h.v==='ESCALATE'?'e':''}"><td>${esc(LL(z.name))}</td><td>${out?'':'−'}${f(sd)} − ${f(ag.r)} − ${f(z.d)}</td><td>${f(h.c)}</td><td>${f(z.band)}</td><td>${h.v}</td></tr>`; }).join('');
  el.innerHTML=`<b>${esc(ag.id)} · t = ${S.t.toFixed(1)} s · x = (${f(p[1])}, ${f(p[2])}${p[3]?', '+f(p[3]):''}) m</b>
    <p class="f">c<sub>i</sub> = ±sd<sub>i</sub>(x) − r − d<sub>i</sub> &nbsp; v = BLOCK if c&lt;0, ESCALATE if c&lt;band, else PASS &nbsp; v(x) = worst over i</p>
    <table><tr><th>${L('rule i','规则 i')}</th><th>±sd − r − d</th><th>c (m)</th><th>band</th><th>v</th></tr>${rowsH||`<tr><td colspan="5">${L('No rule applies to this machine here.','此处无适用规则。')}</td></tr>`}</table>
    <p>${L('Signed distance to the rule boundary (+ outside), body radius r, setback d. Recomputed from the recorded pose each frame.','sd 为到规则边界的有向距离（外为正），r 为机体半径，d 为退让距离。每帧由记录位姿重新计算。')}${GZ.flat?'':' '+L('Drawn on the terrain; rules are evaluated in the site frame.','绘于地形之上；规则在场地坐标系中计算。')}</p>`; }
/* synthetic sites: a white pad with a 10 m grid and 50 m index lines, so scale reads at a glance */
function gridTexture(s){
  const [x0,y0,x1,y1]=s.extent, W=x1-x0, H=y1-y0, px=Math.min(4, 2048/Math.max(W,H)), c=document.createElement('canvas');
  c.width=Math.round(W*px); c.height=Math.round(H*px); const g=c.getContext('2d');
  g.fillStyle='#dcdcdb'; g.fillRect(0,0,c.width,c.height);
  for (const [step,col,lw] of [[10,'rgba(20,20,24,.09)',1],[50,'rgba(20,20,24,.22)',1.4]]){
    g.strokeStyle=col; g.lineWidth=lw; g.beginPath();
    for (let x=Math.ceil(x0/step)*step; x<=x1; x+=step){ g.moveTo((x-x0)*px,0); g.lineTo((x-x0)*px,c.height); }
    for (let y=Math.ceil(y0/step)*step; y<=y1; y+=step){ g.moveTo(0,(y1-y)*px); g.lineTo(c.width,(y1-y)*px); }
    g.stroke(); }
  g.fillStyle='rgba(20,20,24,.45)'; g.font=`${Math.round(9*px/2+4)}px ui-monospace,Menlo,monospace`;
  for (let x=Math.ceil(x0/50)*50; x<=x1; x+=50) g.fillText(x+' m', (x-x0)*px+3, c.height-4);
  for (let y=Math.ceil(y0/50)*50; y<=y1; y+=50) g.fillText(y+' m', 3, (y1-y)*px-3);
  const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.anisotropy=8; return t;
}
/* the read-out under the cursor, a scale bar and a north arrow, in the site's coordinate system */
const HUD = {x:null, y:null};
function hudGround(e){
  const r=R3.domElement.getBoundingClientRect(), nx=(e.clientX-r.left)/r.width*2-1, ny=-(e.clientY-r.top)/r.height*2+1;
  const o=cam.position, d=new THREE.Vector3(nx,ny,.5).unproject(cam).sub(o).normalize(); if (d.z>=-1e-6) return null;
  const k=-o.z/d.z; return [o.x+d.x*k, o.y+d.y*k]; }
function elevationAt(bm, x, y){
  const D=bm&&bm.dem; if (!D) return null; const [bx0,by0]=bm.bounds, i=(x-bx0)/D.step, j=(y-by0)/D.step;
  if (i<0||j<0||i>D.w-1||j>D.h-1) return null; const i0=Math.floor(i), j0=Math.floor(j), i1=Math.min(D.w-1,i0+1), j1=Math.min(D.h-1,j0+1), fx=i-i0, fy=j-j0, Z=(a,b)=>D.z[b*D.w+a];
  return (Z(i0,j0)*(1-fx)+Z(i1,j0)*fx)*(1-fy)+(Z(i0,j1)*(1-fx)+Z(i1,j1)*fx)*fy; }
const fmtM = v => v.toLocaleString('en-US',{minimumFractionDigits:1, maximumFractionDigits:1}).replace(/,/g,' ');
function fmtLL(lon, lat){ return `${Math.abs(lat).toFixed(5)}° ${lat<0?'S':'N'} · ${Math.abs(lon).toFixed(5)}° ${lon<0?'W':'E'}`; }
function mapHUD(){
  const el=$('maphud'); if (!el) return; if (VIEW!=='site' || GR.on){ el.hidden=true; return; } el.hidden=false;
  const s=S.site, g=s.geo, bm=basemapOf(s), w=R3.domElement.clientWidth, h=R3.domElement.clientHeight;
  const scr = (x,y) => { const v=new THREE.Vector3(x,y,0).project(cam); return [(v.x+1)/2*w, (1-v.y)/2*h]; };
  const a=scr(ORB.cx,ORB.cy), b=scr(ORB.cx+100,ORB.cy), c=scr(ORB.cx,ORB.cy+100);
  const pxm=Math.hypot(b[0]-a[0],b[1]-a[1])/100, nice=[1,2,5,10,20,50,100,200,500,1000,2000].find(m => m*pxm>=70) || 2000, bar=Math.round(nice*pxm);
  const ang=Math.atan2(c[0]-a[0], -(c[1]-a[1]))*180/Math.PI;
  const where = g ? esc(g.crsName) : s._imported ? L('Local site grid from your files: no real-world position','来自您文件的本地场地格网：无真实位置') : L('Local site grid · synthetic example, no real location','本地场地格网 · 合成示例，无真实位置');
  let cur='';
  if (HUD.x!=null){
    const ll = g ? ETE_AUDIT.toLonLat(g, HUD.x, HUD.y) : null, z=elevationAt(bm, HUD.x, HUD.y);
    cur = g ? `E ${fmtM(g.origin[0]+HUD.x)} · N ${fmtM(g.origin[1]+HUD.y)}${ll?' · '+fmtLL(ll[0],ll[1]):''}${z!=null?` · ${L('height','高程')} ${z.toFixed(0)} m`:''}`
            : `x ${HUD.x.toFixed(1)} m · y ${HUD.y.toFixed(1)} m`;
  }
  const north = g && g.convergence!=null ? L(`Grid north · true north ${Math.abs(g.convergence).toFixed(2)}° ${g.convergence>0?'east':'west'}`,`格网北 · 真北偏${g.convergence>0?'东':'西'} ${Math.abs(g.convergence).toFixed(2)}°`)
    : g && /stere/.test(g.crs) ? L('Grid north: the 0° meridian','格网北：0° 经线') : L('Grid north','格网北');
  el.innerHTML = `<div class="mh-n" style="transform:rotate(${ang.toFixed(1)}deg)" title="${esc(north)}"><svg viewBox="0 0 20 28" width="16" height="22"><path d="M10 1 L17 26 L10 20 L3 26 Z" fill="#141418"/><path d="M10 1 L10 20 L3 26 Z" fill="#fff" stroke="#141418" stroke-width=".8"/></svg></div>
    <div class="mh-b"><div class="mh-bar" style="width:${bar}px"></div><span>${nice>=1000?nice/1000+' km':nice+' m'}</span></div>
    <div class="mh-t"><b>${where}</b>${g?` · ${L('origin','原点')} E ${fmtM(g.origin[0])} N ${fmtM(g.origin[1])}`:''}<br><span class="mono">${cur||L('Move over the map for coordinates','在地图上移动以读取坐标')}</span><br><span>${esc(north)}</span>${bm?`<br><span class="mh-a">${esc(LL(bm.attr))}</span>`:''}</div>`;
}
function readImage(file){ const r=new FileReader(); r.onload = () => { GROUND_IMG={site:S.site.id, url:r.result}; const keep={...ORB}; buildScene(); Object.assign(ORB,keep); updateScene(); toast(L('Imagery placed on the site extent, north up','影像已按场地范围放置，北向朝上')); }; r.readAsDataURL(file); }

/* ───────────────────────── composition: the infrastructure as its governance form ─────────────────────────
   No physical simulation. Each moment's form is a deterministic function of the governance state:
   zones are circles (empty PASS, half ESCALATE, full BLOCK), machines cast fan bundles onto the rule they press on,
   plan checks are beams, breaches become intersecting rings, layers are plates. Tension moves the form;
   a quasi-periodic term scaled by each element's load keeps it from ever returning to a previous state.
   Every form is hashed and chained to the one before it. */
const COMP = {on:true, cv:null, ctx:null, hit:[], forms:null};
const W2 = [Math.SQRT2, Math.PI/2, (1+Math.sqrt(5))/2, Math.E/2];   // incommensurate frequencies: the motion never closes
function compBase(site){
  const [x0,y0,x1,y1]=site.extent, nx=p=>(p[0]-x0)/(x1-x0), ny=p=>1-(p[1]-y0)/(y1-y0);
  const els=[];
  const areas = site.zones.map(z=>polyArea(z._poly)), aMax=Math.max(...areas);
  site.zones.forEach((z,i) => { const c=centroid(z._poly); els.push({id:z.id, kind:'zone', layer:z.layer, bx:nx(c), by:ny(c), r0:0.018+0.05*Math.sqrt(areas[i]/aMax), name:z.name}); });
  site.hazards.forEach(h => els.push({id:h.id, kind:'hazard', layer:h.layer, bx:nx(h.c), by:ny(h.c), r0:0.02, name:h.name}));
  return {els, nx, ny};
}
function compForm(k){
  const s=S.site, B=compBase(s), t=k*s.dt, out={els:[], fans:[], beams:[], k, t};
  const load = {}; for (const e of B.els) load[e.id]=0;
  const pull = {}; for (const e of B.els) pull[e.id]=[0,0];
  // machines press on rules: tension τ = how far into the band they are
  for (const ag of s.agents){ const row=S.run.rows[ag.id][k], p=row.pose, mx=B.nx(p.slice(1)), my=B.ny(p.slice(1));
    for (const h of row.hits){ const z=s.zones.find(z=>z.id===h.ref) || s.hazards.find(x=>x.id===h.ref); const band=(z&&z.band)||4;
      const tau = Math.max(0, Math.min(1, 1 - h.c/(band*4))); if (!tau) continue; load[h.ref]=Math.max(load[h.ref], tau);
      const e=B.els.find(e=>e.id===h.ref); pull[h.ref][0]+=(mx-e.bx)*0.08*tau; pull[h.ref][1]+=(my-e.by)*0.08*tau;
      if (h===row.hits[0]) out.fans.push({from:ag.id, to:h.ref, tau, v:h.v, mx, my}); } }
  // plan checks pull two zones together in proportion to the deficit
  for (const r of S.run.plan){ const a=B.els.find(e=>e.id===r.a), b=B.els.find(e=>e.id===r.b), def=Math.max(0,-r.c)/r.min;
    if (def>0){ pull[r.a][0]+=(b.bx-a.bx)*0.12*def; pull[r.a][1]+=(b.by-a.by)*0.12*def; pull[r.b][0]+=(a.bx-b.bx)*0.12*def; pull[r.b][1]+=(a.by-b.by)*0.12*def; load[r.a]=Math.max(load[r.a],def); load[r.b]=Math.max(load[r.b],def); }
    out.beams.push({a:r.a, b:r.b, v:r.v, def, id:r.id}); }
  // hazards push everything away as they grow
  for (const h of s.hazards){ const R=hazR(h,t); if (R<0) continue; const he=B.els.find(e=>e.id===h.id), q=R/h.rmax; load[h.id]=q;
    for (const e of B.els){ if (e===he) continue; const dx=e.bx-he.bx, dy=e.by-he.by, d=Math.hypot(dx,dy)+1e-3; pull[e.id][0]+=dx/d*0.03*q/(d*4+0.3); pull[e.id][1]+=dy/d*0.03*q/(d*4+0.3); } }
  B.els.forEach((e,i) => { const L=load[e.id], ph=i*0.7;
    const A1 = 0.004 + L*0.022, A2 = 0.003 + L*0.014;   // every element breathes a little; load makes it breathe more
    const bx = e.bx + pull[e.id][0] + A1*Math.sin(W2[0]*t*0.05+ph) + A2*Math.sin(W2[2]*t*0.05+ph*2);
    const by = e.by + pull[e.id][1] + A1*Math.cos(W2[1]*t*0.05+ph) + A2*Math.cos(W2[3]*t*0.05+ph*3);
    let v='PASS'; for (const ag of s.agents){ const h=S.run.rows[ag.id][k].hits.find(x=>x.ref===e.id); if (h && RANK[h.v]>RANK[v]) v=h.v; }
    for (const r of S.run.plan) if ((r.a===e.id||r.b===e.id) && r.v!=='PASS' && v==='PASS') v='ESCALATE';   // a standing breach shows half; full black is kept for live blocks
    if (e.kind==='hazard') v = hazR(s.hazards.find(h=>h.id===e.id),t)>0 ? 'BLOCK' : 'PASS';
    const r = e.kind==='hazard' ? (hazR(s.hazards.find(h=>h.id===e.id),t)>0 ? 0.015+0.06*load[e.id] : 0) : e.r0*(1+0.35*L);
    out.els.push({id:e.id, kind:e.kind, layer:e.layer, x:bx, y:by, r, v, load:L, name:e.name}); });
  return out;
}
/* the coupling tensor field: T(p) = Σ w (u uᵀ)/(d²+ε), drawn along its major eigenvector */
function tensorAt(F, x, y){ let a=0,b=0,c=0;
  for (const e of F.els){ if (!e.r) continue; const dx=e.x-x, dy=e.y-y, d2=dx*dx+dy*dy+0.002, w=(0.15+e.load)/d2, d=Math.sqrt(d2); const ux=dx/d, uy=dy/d; a+=w*ux*ux; b+=w*ux*uy; c+=w*uy*uy; }
  const tr=a+c, det=a*c-b*b, disc=Math.sqrt(Math.max(0,tr*tr/4-det)), l1=tr/2+disc, l2=tr/2-disc, ang=0.5*Math.atan2(2*b, a-c);
  return {l1, l2, ang}; }

/* the form log: each form → SHA-256 leaf, chained to the previous one, committed as one Merkle root over the run */
const formVec = F => F.els.map(e => `${e.id}:${Math.round(e.x*1e4)}:${Math.round(e.y*1e4)}:${Math.round(e.r*1e4)}:${e.v}`).join('|') + `#t=${F.t}`;
async function buildFormLog(){
  const run=S.run, n=run.steps, leaves=[]; let prev='0'.repeat(64); const seen=new Set();
  for (let k=0;k<n;k++){ if (S.run!==run) return; const f=formVec(compForm(k)); seen.add(f.split('#')[0]); const h=hex(await sha(enc.encode(prev+'|'+f))); leaves.push(h); prev=h; }
  const m=await merkle(leaves);
  if (S.run!==run) return;
  COMP.forms = {leaves, root:m.root, distinctShapes:seen.size, n};
}

/* drawing, in the ink-on-paper language of the Audit Nomos sheets */
function compBox(){ const r=document.getElementById('stage').getBoundingClientRect(), wide=r.width>900;
  const L0 = wide ? 340 : 16, R0 = wide ? 430 : 16, T0 = wide ? 130 : 20, B0 = wide ? 120 : 20;
  return {x:L0, y:T0, w:Math.max(120, r.width-L0-R0), h:Math.max(120, r.height-T0-B0), W:r.width, H:r.height}; }
function lerpForm(A, B, f){ if (!B || !f) return A; const out={...A, els:A.els.map(e => { const b=B.els.find(x=>x.id===e.id)||e; return {...e, x:e.x+(b.x-e.x)*f, y:e.y+(b.y-e.y)*f, r:e.r+(b.r-e.r)*f}; }), fans:A.fans.map(fa => { const b=B.fans.find(x=>x.from===fa.from)||fa; return {...fa, mx:fa.mx+(b.mx-fa.mx)*f, my:fa.my+(b.my-fa.my)*f}; })}; return out; }
function sphere(c,x,y,r,kind){
  // contact shadow on the ground plane (light from upper left)
  c.save(); c.translate(x+r*0.32, y+r*0.92); c.scale(1,0.32); const sg=c.createRadialGradient(0,0,0,0,0,r*1.15);
  sg.addColorStop(0,'rgba(39,36,44,.30)'); sg.addColorStop(.6,'rgba(39,36,44,.12)'); sg.addColorStop(1,'rgba(39,36,44,0)'); c.fillStyle=sg; c.beginPath(); c.arc(0,0,r*1.15,0,Math.PI*2); c.fill(); c.restore();
  const hx=x-r*0.38, hy=y-r*0.42;
  const body=(stops)=>{ const g=c.createRadialGradient(hx,hy,r*0.05,x,y,r); stops.forEach(([o,col])=>g.addColorStop(o,col)); c.fillStyle=g; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill(); };
  if (kind==='BLOCK') body([[0,'#6b6478'],[.45,'#2d2634'],[1,'#141118']]);
  else if (kind==='hazard'){ body([[0,'rgba(255,236,226,.55)'],[.7,'rgba(207,97,53,.18)'],[1,'rgba(183,68,40,.35)']]); c.strokeStyle='rgba(183,68,40,.8)'; c.setLineDash([4,4]); c.lineWidth=1; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.stroke(); c.setLineDash([]); return; }
  else { body([[0,'#ffffff'],[.5,'#eeecef'],[.85,'#cfcbd4'],[1,'#a9a4b2']]);
    if (kind==='ESCALATE'){ c.save(); c.beginPath(); c.arc(x,y,r,-Math.PI/2,Math.PI/2); c.closePath(); c.clip(); body([[0,'#6b6478'],[.45,'#2d2634'],[1,'#141118']]); c.restore();
      c.strokeStyle='rgba(20,20,24,.35)'; c.lineWidth=0.8; c.beginPath(); c.moveTo(x,y-r); c.lineTo(x,y+r); c.stroke(); } }
  // specular highlight and rim
  const hl=c.createRadialGradient(hx,hy,0,hx,hy,r*0.45); hl.addColorStop(0,'rgba(255,255,255,.85)'); hl.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle=hl; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
  c.strokeStyle='rgba(20,20,24,.18)'; c.lineWidth=0.8; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.stroke();
}
function machineGlyph(c,x,y){ const r=6;
  c.save(); c.translate(x+3,y+9); c.scale(1,.3); c.fillStyle='rgba(39,36,44,.25)'; c.beginPath(); c.arc(0,0,9,0,Math.PI*2); c.fill(); c.restore();
  c.strokeStyle='#cc32e2'; c.lineWidth=1.4; for (let i=0;i<7;i++){ const a=i/7*Math.PI*2+0.3; c.beginPath(); c.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r); c.lineTo(x+Math.cos(a)*(r+6),y+Math.sin(a)*(r+6)); c.stroke(); c.fillStyle='#cc32e2'; c.beginPath(); c.arc(x+Math.cos(a)*(r+7),y+Math.sin(a)*(r+7),1.6,0,Math.PI*2); c.fill(); }
  const g=c.createRadialGradient(x-2,y-2,0,x,y,r); g.addColorStop(0,'#f3a6ff'); g.addColorStop(1,'#a01fb8'); c.fillStyle=g; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill(); }
function drawComposition(frac){
  if (VIEW==='sig') return drawSignature();
  const cv=COMP.cv; if (!cv || !COMP.on) return; const dpr=Math.min(2, window.devicePixelRatio||1), bx=compBox();
  cv.width=bx.W*dpr; cv.height=bx.H*dpr; const c=cv.getContext('2d'); c.setTransform(dpr,0,0,dpr,0,0);
  c.fillStyle='#ffffff'; c.fillRect(0,0,bx.W,bx.H);
  const F=lerpForm(compForm(S.k), frac && S.k<S.run.steps-1 ? compForm(S.k+1) : null, frac||0), sc=Math.min(bx.w,bx.h), ox=bx.x+(bx.w-sc)/2, oy=bx.y+(bx.h-sc)/2;
  const X=x=>ox+x*sc, Y=y=>oy+y*sc, Rr=r=>r*sc; COMP.hit=[];
  const INK='#141418', GREY='#8a8b90', FAINT='#d6d4d9';
  // ground: a faint mint plane under the form, with a reference grid
  const gg=c.createRadialGradient(ox+sc/2,oy+sc*0.55,sc*0.05,ox+sc/2,oy+sc*0.55,sc*0.62); gg.addColorStop(0,'rgba(194,242,188,.45)'); gg.addColorStop(.6,'rgba(232,240,232,.35)'); gg.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=gg; c.fillRect(0,0,bx.W,bx.H);
  c.strokeStyle='rgba(20,20,24,.05)'; c.lineWidth=1; const gs=sc/20; for (let gx=ox%gs; gx<bx.W; gx+=gs){ c.beginPath(); c.moveTo(gx,0); c.lineTo(gx,bx.H); c.stroke(); } for (let gy=oy%gs; gy<bx.H; gy+=gs){ c.beginPath(); c.moveTo(0,gy); c.lineTo(bx.W,gy); c.stroke(); }
  // tensor field
  if (document.getElementById('optTensor').checked){ c.strokeStyle='#b7b2c2'; c.lineWidth=1;
    const step=sc/26; for (let gy=bx.y+step/2; gy<bx.y+bx.h; gy+=step) for (let gx=bx.x+step/2; gx<bx.x+bx.w; gx+=step){
      const T=tensorAt(F,(gx-ox)/sc,(gy-oy)/sc), an=Math.min(1, Math.log1p((T.l1-T.l2)*0.02)), len=step*0.42*(0.25+an);
      c.globalAlpha=0.3+0.6*an; c.beginPath(); c.moveTo(gx-Math.cos(T.ang)*len, gy-Math.sin(T.ang)*len); c.lineTo(gx+Math.cos(T.ang)*len, gy+Math.sin(T.ang)*len); c.stroke(); }
    c.globalAlpha=1; }
  const byId = id => F.els.find(e=>e.id===id);
  // plates: one per layer, raised cards on the margin tied by thin lines to their zones
  const layers=[...new Set(F.els.filter(e=>e.kind==='zone').map(e=>e.layer))];
  layers.forEach((k,i) => { const left = i%2===0, px = left ? bx.x+8 : bx.x+bx.w-118, py = bx.y + 18 + Math.floor(i/2)*44;
    c.lineWidth=0.8; c.strokeStyle='rgba(20,20,24,.22)'; for (const e of F.els.filter(e=>e.layer===k && e.kind==='zone')){ c.beginPath(); c.moveTo(left?px+110:px, py+11); c.lineTo(X(e.x), Y(e.y)); c.stroke(); }
    c.fillStyle='rgba(39,36,44,.10)'; c.fillRect(px+3, py+4, 110, 22);
    c.fillStyle='#ffffff'; c.fillRect(px, py, 110, 22); c.strokeStyle=INK; c.lineWidth=1; c.strokeRect(px+.5, py+.5, 109, 21);
    c.fillStyle=INK; c.font='9.5px Helvetica Neue, Arial, sans-serif'; c.fillText(`${layerNo(k)} ${layerName(k)}`.toUpperCase(), px+6, py+14, 100);
    COMP.hit.push({x:px, y:py, w:110, h:22, layer:k}); });
  // beams between plan-checked zones; a breach draws the two required rings intersecting
  for (const b of F.beams){ const A=byId(b.a), Bz=byId(b.b); if (!A||!Bz) continue; const ax=X(A.x), ay=Y(A.y), bx2=X(Bz.x), by2=Y(Bz.y);
    const d=Math.hypot(bx2-ax,by2-ay)||1, nx=-(by2-ay)/d*2.5, ny=(bx2-ax)/d*2.5; c.strokeStyle=b.v==='BLOCK'?'#b74428':b.v==='ESCALATE'?'#b7791f':GREY; c.lineWidth=b.v==='PASS'?0.8:1.3;
    for (const s of (b.v==='PASS'?[0]:[-1,1])){ c.beginPath(); c.moveTo(ax+nx*s, ay+ny*s); c.lineTo(bx2+nx*s, by2+ny*s); c.stroke(); }
    if (b.v!=='PASS'){ const mx=(ax+bx2)/2, my=(ay+by2)/2, rr=d*0.22; c.lineWidth=1.1; c.beginPath(); c.arc(mx-rr*0.45, my, rr, 0, Math.PI*2); c.stroke(); c.beginPath(); c.arc(mx+rr*0.45, my, rr*0.72, 0, Math.PI*2); c.stroke(); }
    COMP.hit.push({x:(ax+bx2)/2-10, y:(ay+by2)/2-10, w:20, h:20, pick:'plan:'+b.id}); }
  // machines: rays onto the rule they press on, then the magenta body
  if (fullMachines()) for (const f of F.fans){ const z=byId(f.to); if (!z) continue; const mx=X(f.mx), my=Y(f.my), zx=X(z.x), zy=Y(z.y), zr=Rr(z.r);
    const ang=Math.atan2(my-zy, mx-zx), n=Math.round(4+f.tau*10); c.strokeStyle='rgba(204,50,226,.45)'; c.lineWidth=0.7;
    for (let i=0;i<n;i++){ const a=ang+(i/(n-1)-0.5)*1.1; c.beginPath(); c.moveTo(mx, my); c.lineTo(zx+Math.cos(a)*zr, zy+Math.sin(a)*zr); c.stroke(); }
    COMP.hit.push({x:mx-10, y:my-10, w:20, h:20, pick:'agent:'+f.from}); f._px=[mx,my]; }
  // spheres, back to front so nearer ones overlap: frosted PASS, half-dark ESCALATE, solid BLOCK
  const els=F.els.filter(e=>e.r).slice().sort((a,b)=>a.y-b.y);
  for (const e of els){ const x=X(e.x), y=Y(e.y), r=Rr(e.r);
    sphere(c,x,y,r,e.kind==='hazard'?'hazard':e.v);
    if (S.sel && S.sel.id===e.id){ c.strokeStyle=INK; c.lineWidth=1; c.setLineDash([3,3]); c.beginPath(); c.arc(x,y,r+7,0,Math.PI*2); c.stroke(); c.setLineDash([]); }
    const lab=LL(e.name); c.font='9px Helvetica Neue, Arial, sans-serif'; const tw=Math.min(150, c.measureText(lab.toUpperCase()).width+10);
    c.fillStyle='rgba(255,255,255,.92)'; c.fillRect(x+r*0.7, y-r*0.7-14, tw, 13); c.strokeStyle='rgba(20,20,24,.15)'; c.lineWidth=.8; c.strokeRect(x+r*0.7+.5, y-r*0.7-13.5, tw-1, 12);
    c.fillStyle=INK; c.fillText(lab.toUpperCase(), x+r*0.7+5, y-r*0.7-4, tw-10);
    COMP.hit.push({x:x-r, y:y-r, w:2*r, h:2*r, pick:(e.kind==='hazard'?'hazard:':'zone:')+e.id}); }
  if (fullMachines()) for (const f of F.fans) if (f._px) machineGlyph(c, f._px[0], f._px[1]);
  // the form's own record
  const ph = COMP.forms ? COMP.forms.leaves[S.k] : null;
  c.fillStyle=GREY; c.font='10px ui-monospace, Menlo, monospace';
  c.fillText(`${L('FORM','形态')} ${String(S.k).padStart(3,'0')} · ${ph?ph.slice(0,24)+'…':L('hashing…','哈希中…')}`, bx.x+8, bx.y+bx.h-8);
}

let VIEW='comp', ORB_SITE=null;
const IS3 = m => m==='field';
function setView(mode){
  if (mode===true) mode='comp'; if (mode===false) mode='site';
  if(!R3 && ['field','site'].includes(mode))return toast(L('This view requires WebGL','此视图需要 WebGL'));
  const prev=VIEW; VIEW=mode;
  $('assembly').hidden=!assembled();
  $('vIntent').classList.toggle('on',mode==='intent');
  $('vTopos').classList.toggle('on',mode==='topos');
  if (!assembled()) stageAssembly.stop();
  COMP.on = mode==='comp' || mode==='sig'; const FLAT = COMP.on || assembled();
  if (!IS3(prev) && IS3(mode)){ ORB_SITE={...ORB}; Object.assign(ORB, {th:-1.45, ph:0.5, r:560, cx:0, cy:-10, cz:40}); }
  if (IS3(prev) && !IS3(mode) && ORB_SITE) Object.assign(ORB, ORB_SITE);
  document.getElementById('gl').style.visibility = FLAT?'hidden':'visible';
  document.getElementById('labels').style.visibility = mode==='site'?'visible':'hidden';
  document.getElementById('probe').hidden = !(IS3(mode) || mode==='sig');
  COMP.cv.style.display = COMP.on?'block':'none';
  document.querySelectorAll('.opts label').forEach(l => { const id=l.querySelector('input').id; l.style.display = mode==='sig'||assembled() ? 'none' : mode==='site' ? (id==='optTensor'?'none':'') : (id==='optTensor' ? '' : 'none'); });
  for (const [id,m] of [['vComp','comp'],['vSig','sig'],['vField','field'],['vSite','site']]) document.getElementById(id).classList.toggle('on', mode===m);
  document.querySelector('.hint').style.display = FLAT?'none':'';
  if (assembled()) syncAssembly(); else if (FLAT) drawComposition(); else { resize(); updateScene(); } }
function initComposition(){
  COMP.cv=document.getElementById('comp');
  COMP.cv.addEventListener('click', e => { if (VIEW==='sig') return sigClick(e); const r=COMP.cv.getBoundingClientRect(), x=e.clientX-r.left, y=e.clientY-r.top;
    const h=[...COMP.hit].reverse().find(h => x>=h.x && x<=h.x+h.w && y>=h.y && y<=h.y+h.h); if (!h) return;
    if (h.layer){ S.focus = S.focus===h.layer ? null : h.layer; showLeft('layers'); paneLayers(); return; }
    const [k,id]=h.pick.split(':'); if (k==='agent' && !fullMachines()) return; S.sel={kind:k, id}; if (RV().tabs.includes('verdict')) showTab('verdict'); refreshLive(); });
  document.getElementById('vComp').onclick = () => setView('comp');
  document.getElementById('vSig').onclick = () => setView('sig');
  document.getElementById('vField').onclick = () => setView('field');
  document.getElementById('vSite').onclick = () => setView('site');
  document.getElementById('optTensor').onchange = () => VIEW==='comp' ? drawComposition() : updateScene();
  new ResizeObserver(() => drawComposition()).observe(document.getElementById('stage'));
}

/* ───────────────────────── signature: the governance state as a mixed-sign tensor ─────────────────────────
   M(p) = Σ sᵢ wᵢ (uᵢ uᵢᵀ) / (φᵢ² + ε)        (symmetric, 2×2, indefinite)
     sᵢ = +1  mandate pulls: keep-in zones (the machine must stay in), egress exits and assembly points
     sᵢ = −1  restriction pushes: keep-out zones grown by setback, active hazards, machine envelopes
     uᵢ = ∇φᵢ, the direction in which source i's own clearance changes fastest
     φᵢ = signed clearance to source i in metres, ε = (2% of the site)²
   ω(p) = Σ w (r × v) / (|r|³ + ε)            (antisymmetric part: circulation from moving machines)
   Eigenvalues λ₁ ≥ λ₂ give the signature at p:
     (+,+) open: every direction is pulled toward a mandate
     (−,−) restricted: every direction is pushed by a rule
     (+,−) saddle: one axis pulled, one pushed; q(x) = xᵀMx = 0 on two null directions, where pull and push balance.
           The saddle is where a trade-off is decided, so it is where governance attention belongs.
   Hard verdicts stay with the kernel. This reading is a deterministic function of the committed state, and each
   moment's signature grid is hashed so any reader can check it was drawn from the record. */
const SIG = {cache:{}, hash:{}, probe:null, last:null, stat:null};
const SIG_N = 34;
function sigStatic(){
  const s=S.site, src=[];
  for (const z of s.zones){
    if (z.kind==='keepout') src.push({s:-1, w:1, phi:(x,y)=>sdPoly(x,y,z._poly)-z.d, id:z.id});
    else src.push({s:+1, w:1.2, phi:(x,y)=>-sdPoly(x,y,z._poly)-z.d, id:z.id});
  }
  // egress routes are mandates too: the corridor to safety pulls
  if (s.egress) for (const e of s.egress.edges||[]){ const A=s.egress.nodes.find(n=>n.id===e[0]||n.id===e.a), B=s.egress.nodes.find(n=>n.id===e[1]||n.id===e.b); if (!A||!B) continue;
    src.push({s:+1, w:1.0, phi:(x,y)=>segD(x,y,A.x,A.y,B.x,B.y), id:'route'}); }
  if (s.egress) for (const n of s.egress.nodes) if (n.exit||n.assembly) src.push({s:+1, w:n.exit?1.2:0.9, phi:(x,y)=>Math.hypot(x-n.x,y-n.y), id:n.id});
  return src;
}
function sigSources(k){
  const s=S.site, t=k*s.dt, src=[];
  for (const h of s.hazards){ const R=hazR(h,t); if (R<0) continue; src.push({s:-1, w:1.4, phi:(x,y)=>Math.hypot(x-h.c[0],y-h.c[1])-R-h.d, id:h.id}); }
  const mv=[];
  for (const ag of s.agents){ const p=poseAt(ag,t), q=poseAt(ag,Math.min(s.T,t+s.dt)), vx=(q[1]-p[1])/s.dt, vy=(q[2]-p[2])/s.dt;
    src.push({s:-1, w:0.8, phi:(x,y)=>Math.hypot(x-p[1],y-p[2])-ag.r-2, id:ag.id}); mv.push({x:p[1], y:p[2], vx, vy, id:ag.id, r:ag.r}); }
  return {src, mv, t};
}
function sigAt(SRC, x, y, eps, hgrad){
  let a=0,b=0,c=0,om=0, inside=false;
  for (const q of SRC.src){ const f=q.phi(x,y); if (q.s<0 && f<0) inside=true;
    let gx=(q.phi(x+hgrad,y)-q.phi(x-hgrad,y))/(2*hgrad), gy=(q.phi(x,y+hgrad)-q.phi(x,y-hgrad))/(2*hgrad), g=Math.hypot(gx,gy)||1; gx/=g; gy/=g;
    const w=q.s*q.w/(f*f+eps); a+=w*gx*gx; b+=w*gx*gy; c+=w*gy*gy; }
  for (const m of SRC.mv){ const rx=x-m.x, ry=y-m.y, r=Math.hypot(rx,ry); om += (rx*m.vy-ry*m.vx)/(r*r*r+eps*3); }
  const tr=a+c, det=a*c-b*b, disc=Math.sqrt(Math.max(0,(a-c)*(a-c)/4+b*b)), l1=tr/2+disc, l2=tr/2-disc, ang=0.5*Math.atan2(2*b, a-c);
  return {a,b,c,l1,l2,ang,om,inside};
}
function sigGrid(k){
  if (SIG.cache[S.site.id+':'+k]) return SIG.cache[S.site.id+':'+k];
  const s=S.site, [x0,y0,x1,y1]=s.extent, Lx=x1-x0, Ly=y1-y0, Lm=Math.max(Lx,Ly), eps=(0.02*Lm)**2, hg=Lm*0.004;
  const n=SIG_N;
  if (!SIG.stat){ const st=sigStatic(), cells=[]; for (let j=0;j<n;j++) for (let i=0;i<n;i++){ const x=x0+(i+0.5)/n*Lx, y=y0+(j+0.5)/n*Ly; cells.push({x,y,...sigAt({src:st,mv:[]},x,y,eps,hg)}); } SIG.stat=cells; }
  const SRC=sigSources(k), cells=[]; let mx=0;
  SIG.stat.forEach((st,idx) => { const i=idx%n, j=(idx/n)|0, x=st.x, y=st.y, d=sigAt(SRC,x,y,eps,hg);
    const a=st.a+d.a, b=st.b+d.b, c=st.c+d.c, tr=a+c, disc=Math.sqrt(Math.max(0,(a-c)*(a-c)/4+b*b));
    const m={a,b,c,l1:tr/2+disc,l2:tr/2-disc,ang:0.5*Math.atan2(2*b,a-c),om:d.om,inside:st.inside||d.inside};
    mx=Math.max(mx,Math.abs(m.l1),Math.abs(m.l2)); cells.push({i,j,x,y,...m}); });
  SRC.src = sigStatic().concat(SRC.src);   // full source list for the probe
  const tol = mx*0.004;   // below this an eigenvalue reads as neutral (0)
  const cnt={'++':0,'+-':0,'--':0,'+0':0,'-0':0,'00':0,'in':0};
  for (const e of cells){ const sg=v=>v>tol?'+':v<-tol?'-':'0'; let s1=sg(e.l1), s2=sg(e.l2); e.sig = e.inside ? 'in' : (s1==='0'&&s2==='+'?'+0' : s1+s2).replace('0-','-0').replace('-+','+-'); if (e.sig==='+0'||e.sig==='0+') e.sig='+0'; cnt[e.sig]=(cnt[e.sig]||0)+1; }
  const out={cells, mx, tol, cnt, SRC, n, t:SRC.t}; SIG.cache[S.site.id+':'+k]=out; return out;
}
async function sigHash(k){
  const key=S.site.id+':'+k; if (SIG.hash[key]) return SIG.hash[key];
  const G=sigGrid(k), str=G.cells.map(e=>e.sig).join('')+'#t='+G.t;
  SIG.hash[key]=hex(await sha(enc.encode(str))); return SIG.hash[key];
}
function sigBox(){ const b0=compBox(), wide=b0.W>900, bx={...b0, x:b0.x+(wide?280:0), w:b0.w-(wide?280:0)}, s=S.site, [x0,y0,x1,y1]=s.extent, sc=Math.min(bx.w/(x1-x0), bx.h/(y1-y0)), ox=bx.x+(bx.w-(x1-x0)*sc)/2, oy=bx.y+(bx.h-(y1-y0)*sc)/2;
  return {bx, sc, X:x=>ox+(x-x0)*sc, Y:y=>oy+(y1-y)*sc, IX:px=>x0+(px-ox)/sc, IY:py=>y1-(py-oy)/sc, ox, oy}; }
function drawSignature(){
  const cv=COMP.cv; if (!cv) return; const dpr=Math.min(2, window.devicePixelRatio||1), B=sigBox(), bx=B.bx;
  cv.width=bx.W*dpr; cv.height=bx.H*dpr; const c=cv.getContext('2d'); c.setTransform(dpr,0,0,dpr,0,0);
  const BG='#ffffff', INK='#141418', NEG='#7a3fa0', GREY='#c9c7cc';
  c.fillStyle=BG; c.fillRect(0,0,bx.W,bx.H);
  const s=S.site, G=sigGrid(S.k), cw=(s.extent[2]-s.extent[0])/G.n*B.sc, ch=(s.extent[3]-s.extent[1])/G.n*B.sc, len=Math.min(cw,ch)*0.46;
  // zone outlines, thin, so the field can be read against the plan
  for (const z of s.zones){ c.strokeStyle=z.kind==='keepin'?'#8a8b90':GREY; c.lineWidth=1; c.setLineDash(z.kind==='keepin'?[4,3]:[]);
    c.beginPath(); z._poly.forEach((p,i)=> i?c.lineTo(B.X(p[0]),B.Y(p[1])):c.moveTo(B.X(p[0]),B.Y(p[1]))); c.closePath(); c.stroke(); }
  c.setLineDash([]);
  // glyphs
  const mag = v => Math.min(1, Math.log1p(Math.abs(v)/G.mx*400)/Math.log1p(400));
  for (const e of G.cells){ const px=B.X(e.x), py=B.Y(e.y), ca=Math.cos(e.ang), sa=-Math.sin(e.ang), cb=-sa, sb=ca;   // screen y is flipped
    if (e.sig==='in'){ c.fillStyle=NEG; c.globalAlpha=0.55; c.beginPath(); c.arc(px,py,1.3,0,Math.PI*2); c.fill(); c.globalAlpha=1; continue; }
    const m1=mag(e.l1), m2=mag(e.l2);
    const axis=(ux,uy,L,col,w)=>{ c.strokeStyle=col; c.lineWidth=w; c.beginPath(); c.moveTo(px-ux*L,py-uy*L); c.lineTo(px+ux*L,py+uy*L); c.stroke(); };
    if (e.sig==='+-'){ // saddle: pulled axis light, pushed axis violet, null cone dashed
      c.fillStyle='rgba(20,20,24,0.035)'; c.fillRect(px-cw/2,py-ch/2,cw,ch);
      axis(ca,sa,len*(0.35+0.75*m1),INK,1.3); axis(cb,sb,len*(0.35+0.75*m2),NEG,1.3);
      const th=Math.atan(Math.sqrt(e.l1/(-e.l2))); c.globalAlpha=0.45; c.setLineDash([2,2]);
      for (const sgn of [1,-1]){ const ux=Math.cos(th)*ca+sgn*Math.sin(th)*cb, uy=Math.cos(th)*sa+sgn*Math.sin(th)*sb; axis(ux,uy,len*0.9,INK,0.7); }
      c.setLineDash([]); c.globalAlpha=1; }
    else if (e.sig==='++'){ c.strokeStyle=INK; c.globalAlpha=0.35+0.5*m1; c.lineWidth=0.9; c.beginPath(); c.ellipse(px,py,len*(0.25+0.7*m1),len*(0.12+0.6*m2),-e.ang,0,Math.PI*2); c.stroke(); c.globalAlpha=1; }
    else if (e.sig==='--'){ c.fillStyle=NEG; c.globalAlpha=0.3+0.6*Math.max(Math.abs(m1),Math.abs(m2)); c.beginPath(); c.ellipse(px,py,len*(0.15+0.55*mag(e.l2)),len*(0.1+0.45*mag(e.l1)),-e.ang+Math.PI/2,0,Math.PI*2); c.fill(); c.globalAlpha=1; }
    else if (e.sig==='+0'){ c.globalAlpha=0.5; axis(ca,sa,len*(0.3+0.6*m1),INK,0.8); c.globalAlpha=1; }
    else if (e.sig==='-0'){ c.globalAlpha=0.6; axis(cb,sb,len*(0.3+0.6*m2),NEG,0.8); c.globalAlpha=1; }
    if (fullMachines() && Math.abs(e.om)>G.mx*0.02){ c.strokeStyle=INK; c.globalAlpha=0.5; c.lineWidth=0.7; const r=len*0.55, a0=e.om>0?0:Math.PI; c.beginPath(); c.arc(px,py,r,a0,a0+1.6, e.om<0); c.stroke(); c.globalAlpha=1; }
  }
  // hazards and machines
  for (const h of s.hazards){ const R=hazR(h,G.t); if (R<0) continue; c.strokeStyle=NEG; c.lineWidth=1.2; c.setLineDash([5,4]); c.beginPath(); c.arc(B.X(h.c[0]),B.Y(h.c[1]),(R+h.d)*B.sc,0,Math.PI*2); c.stroke(); c.setLineDash([]); }
  if (fullMachines()) for (const m of G.SRC.mv){ c.fillStyle=BG; c.strokeStyle=INK; c.lineWidth=1.4; c.beginPath(); c.arc(B.X(m.x),B.Y(m.y),5,0,Math.PI*2); c.fill(); c.stroke(); }
  if (s.egress) for (const n of s.egress.nodes) if (n.exit||n.assembly){ c.strokeStyle=INK; c.lineWidth=1; const x=B.X(n.x), y=B.Y(n.y); c.strokeRect(x-4,y-4,8,8); }
  // probe marker
  if (SIG.probe){ const x=B.X(SIG.probe[0]), y=B.Y(SIG.probe[1]); c.strokeStyle=INK; c.lineWidth=1; c.beginPath(); c.arc(x,y,9,0,Math.PI*2); c.moveTo(x-14,y); c.lineTo(x+14,y); c.moveTo(x,y-14); c.lineTo(x,y+14); c.stroke(); }
  // footer: this moment's signature hash
  const key=S.site.id+':'+S.k, hh=SIG.hash[key];
  c.fillStyle='#8a8b90'; c.font='10px ui-monospace, Menlo, monospace';
  c.fillText(`${L('SIGNATURE','号差')} ${String(S.k).padStart(3,'0')} · ${hh?hh.slice(0,24)+'…':L('hashing…','哈希中…')}`, bx.x+8, bx.y+bx.h-8);
  if (!hh) sigHash(S.k).then(() => { if (VIEW==='sig') drawSignature(); });
  sigPanel(G);
}
function sigPanel(G){
  const box=document.getElementById('probe'); if (!box) return; const tot=G.cells.length, pc=k=>Math.round(100*(G.cnt[k]||0)/tot);
  let probe='';
  if (SIG.probe){ const s=S.site, Lm=Math.max(s.extent[2]-s.extent[0], s.extent[3]-s.extent[1]), m=sigAt(G.SRC, SIG.probe[0], SIG.probe[1], (0.02*Lm)**2, Lm*0.004), f=v=>(v/G.mx).toFixed(3);
    const sg=m.inside?L('inside a rule','规则内部'):(m.l1>G.tol&&m.l2<-G.tol?L('saddle (+,−)','鞍点 (+,−)'):m.l1>G.tol&&m.l2>G.tol?L('open (+,+)','开放 (+,+)'):m.l1<-G.tol&&m.l2<-G.tol?L('restricted (−,−)','受限 (−,−)'):L('one axis neutral','一轴中性'));
    const null_=(m.l1>0&&m.l2<0)?(Math.atan(Math.sqrt(m.l1/(-m.l2)))*180/Math.PI).toFixed(1)+'°':'—';
    probe = `<div class="mat" style="grid-template-columns:repeat(2,1fr)"><span class="num">${f(m.a)}</span><span class="num">${f(m.b)}</span><span class="num">${f(m.b)}</span><span class="num">${f(m.c)}</span></div>
     <canvas id="sigConic" width="236" height="120" style="width:100%;height:120px;margin-top:8px"></canvas>
     <dl class="kv"><dt>${L('Signature','号差')}</dt><dd>${sg}</dd><dt>λ₁ · λ₂</dt><dd class="num">${f(m.l1)} · ${f(m.l2)}</dd>
      <dt>${L('Null cone','零锥')}</dt><dd class="num">${null_==='—'?L('none: not a saddle','无：非鞍点'):'±'+null_+' '+L('from the pulled axis','偏离拉轴')}</dd><dt>ω</dt><dd class="num">${(m.om/G.mx).toFixed(4)}</dd>
      <dt>${L('At','位置')}</dt><dd class="num">${SIG.probe.map(v=>v.toFixed(0)).join(', ')} m</dd></dl>`;
    SIG.last=m; }
  box.innerHTML = `<span class="cap">${L('Mixed-sign reading · M = Σ s w uuᵀ/(φ²+ε)','混合符号读法 · M = Σ s w uuᵀ/(φ²+ε)')}</span>
    <dl class="kv"><dt style="color:#141418">+</dt><dd>${L('mandate pulls: keep-in, exits, assembly','授权之拉：限内、出口、集合点')}</dd>
     <dt style="color:#7a3fa0">−</dt><dd>${L('restriction pushes: keep-out + setback, hazards, machines','限制之推：禁入加退距、危险、机器')}</dd>
     <dt>0</dt><dd>${L('null cone: pull and push balance; the trade-off is decided here','零锥：拉与推平衡；取舍在此决定')}</dd></dl>
    <p class="num">${L('saddle','鞍点')} ${pc('+-')}% · ${L('open','开放')} ${pc('++')+pc('+0')}% · ${L('restricted','受限')} ${pc('--')+pc('-0')}% · ${L('inside','内部')} ${pc('in')}%</p>
    ${probe || `<p>${L('Click the field to read the tensor at a point.','点按场以读取某点的张量。')}</p>`}`;
  if (SIG.probe && SIG.last) drawConic(SIG.last);
}
function drawConic(m){
  const cv=document.getElementById('sigConic'); if (!cv) return; const c=cv.getContext('2d'), W=cv.width, H=cv.height, cx=W/2, cy=H/2, R=Math.min(W,H)*0.42;
  c.clearRect(0,0,W,H); const n=Math.max(Math.abs(m.l1),Math.abs(m.l2))||1, l1=m.l1/n, l2=m.l2/n, ca=Math.cos(m.ang), sa=Math.sin(m.ang);
  // level sets q(x) = xᵀMx = ±k, drawn by marching each direction
  for (const [lev,col] of [[0.35,'#141418'],[-0.35,'#7a3fa0'],[0.12,'#8a8b90'],[-0.12,'#b39bc6']]){ c.strokeStyle=col; c.lineWidth=1.1; c.beginPath(); let pen=false;
    for (let i=0;i<=360;i++){ const th=i/360*Math.PI*2, ux=Math.cos(th), uy=Math.sin(th), p=ux*ca+uy*sa, q=-ux*sa+uy*ca, qq=l1*p*p+l2*q*q;
      if (qq*lev<=0){ pen=false; continue; } const r=Math.sqrt(lev/qq)*R; if (r>R*1.6){ pen=false; continue; }
      const x=cx+ux*r, y=cy-uy*r; if (!pen){ c.moveTo(x,y); pen=true; } else c.lineTo(x,y); } c.stroke(); }
  if (l1>0 && l2<0){ const th=Math.atan(Math.sqrt(l1/(-l2))); c.setLineDash([3,3]); c.strokeStyle='#141418'; c.globalAlpha=0.6;
    for (const s of [1,-1]){ const a=m.ang+s*th; c.beginPath(); c.moveTo(cx-Math.cos(a)*R*1.4, cy+Math.sin(a)*R*1.4); c.lineTo(cx+Math.cos(a)*R*1.4, cy-Math.sin(a)*R*1.4); c.stroke(); }
    c.setLineDash([]); c.globalAlpha=1; }
  c.fillStyle='#8a8b90'; c.font='9px ui-monospace, Menlo, monospace'; c.fillText('xᵀMx = ±k', 4, H-4);
}
function sigClick(e){ const r=COMP.cv.getBoundingClientRect(), B=sigBox(); SIG.probe=[B.IX(e.clientX-r.left), B.IY(e.clientY-r.top)]; drawSignature(); }

/* ───────────────────────── Field 3D: the composition as a suspended sculpture, and the 9-component field ─────────────────────────
   Apex: the signed rule pack. Rods to every zone. Each zone is a glass pillar holding oval nodes, one per rule acting on it,
   standing on a form chosen by its layer. Everything sits on a grey ground and moves only as the governance state moves.
   The field: at every point p, T(p) = S(p) + A(p), a 3×3 tensor with nine measured components.
     S = Σ_e w_e (u uᵀ)/(d² + ε)              six components: stress pulled toward rules and hazards
     A = Σ_m w_m (r vᵀ − v rᵀ)/(|r|³ + ε)    three components: circulation from machine motion
   Strokes follow S's major eigenvector; the probe prints all nine numbers. */
const SC = {scene:null, group:null, field:null, probe:null, objs:[], k:-1};
const SW = 220;                                  // sculpture extent, world units
const sX = x => (x-0.5)*SW, sY = y => (0.5-y)*SW;
function terrainZ(x, y){ return 3.2*Math.sin(x*0.031)*Math.cos(y*0.027) + 2.1*Math.sin((x+y)*0.052+1.3) + 1.2*Math.cos(x*0.09-y*0.07); }
function initSculpt(){
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x8f9094); sc.fog = new THREE.Fog(0x8f9094, 520, 1100);
  sc.add(new THREE.HemisphereLight(0xf1f1f3, 0x2e2f33, 0.42));
  const sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.position.set(-200, -90, 210); sun.castShadow = true; sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera, {left:-180, right:180, top:180, bottom:-180, near:10, far:700}); sun.shadow.bias=-0.0008; sc.add(sun);
  const g = new THREE.PlaneGeometry(900, 900, 220, 220), pos = g.attributes.position;
  for (let i=0;i<pos.count;i++) pos.setZ(i, terrainZ(pos.getX(i), pos.getY(i)));
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({color:0x6f7074, roughness:.96})); ground.receiveShadow = true; ground.userData.ground = true; sc.add(ground);
  SC.scene = sc; SC.ground = ground; SC.group = new THREE.Group(); sc.add(SC.group);
}
const glassMat = () => new THREE.MeshStandardMaterial({color:0xffffff, roughness:.08, metalness:.1, transparent:true, opacity:.22, depthWrite:false});
const whiteMat = () => new THREE.MeshStandardMaterial({color:0xdedfe2, roughness:.35, metalness:.15});
const ovalMat  = () => new THREE.MeshStandardMaterial({color:0xe9eaec, roughness:.12, metalness:.55});
function rod(a, b, r, mat){ const d=new THREE.Vector3().subVectors(b,a), L=d.length(); const m=new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 10), mat);
  m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), d.clone().normalize()); m.castShadow=true; return m; }
function baseForm(layer, v){
  const g = new THREE.Group(), w = whiteMat();
  const hex = (r,h) => { const m=new THREE.Mesh(new THREE.CylinderGeometry(r, r*1.08, h, 6), w); m.rotation.x=Math.PI/2; m.position.z=h/2; m.castShadow=m.receiveShadow=true; return m; };
  if (layer==='hum'){ const s=new THREE.Mesh(new THREE.SphereGeometry(10, 40, 28), w); s.position.z=10; s.castShadow=true; g.add(s); }
  else if (layer==='elec'){ const c=new THREE.Mesh(new THREE.ConeGeometry(14, 9, 48, 1, true), w); c.rotation.x=-Math.PI/2; c.position.z=4.5; c.castShadow=true; const d=new THREE.Mesh(new THREE.CircleGeometry(14,48), w); d.position.z=0.2; g.add(c,d); }
  else if (layer==='sov' || layer==='net' || layer==='mine'){ g.add(hex(9, 3.2));
    const cage = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(7,7,7)), new THREE.LineBasicMaterial({color: layer==='mine'?0xb06fd8:0x9b7bc0})); cage.position.z=7; cage.rotation.z=0.4; g.add(cage);
    if (layer==='mine'){ for (let i=0;i<14;i++){ const a=i/14*Math.PI*2; g.add(rod(new THREE.Vector3(0,0,4), new THREE.Vector3(Math.cos(a)*7, Math.sin(a)*7, 6+Math.sin(i)*2), .12, new THREE.MeshBasicMaterial({color:0xb06fd8}))); } } }
  else if (layer==='eng'){ const c=new THREE.Mesh(new THREE.CylinderGeometry(4.2,4.2,18,32), w); c.rotation.z=Math.PI/2.6; c.position.z=6; c.castShadow=true; g.add(c); }
  else if (layer==='bots' || layer==='hitl'){ for (let i=0;i<7;i++){ const o=new THREE.Mesh(new THREE.SphereGeometry(1,20,14), ovalMat()); o.scale.set(1.6,1.6,2.6); o.position.z=3+i*4.6; o.castShadow=true; g.add(o); } }
  else { for (let i=0;i<3;i++){ const b=new THREE.Mesh(new THREE.BoxGeometry(5,1.2,10), new THREE.MeshStandardMaterial({color:0x6f7075, roughness:.6, transparent:true, opacity:.75})); b.position.set(-6+i*6, 0, 5); b.castShadow=true; g.add(b); } }
  return g;
}
function clearGroup(g){ while (g.children.length){ const o=g.children.pop(); o.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material && x.material.dispose) x.material.dispose(); }); } }

/* the nine-component tensor at a point, in sculpture coordinates */
function tensor9(F, p){
  const S=[[0,0,0],[0,0,0],[0,0,0]], A=[[0,0,0],[0,0,0],[0,0,0]];
  for (const e of F.els){ if (!e.r) continue; const c=new THREE.Vector3(sX(e.x), sY(e.y), e.h||20);
    const d=new THREE.Vector3().subVectors(c, p), d2=d.lengthSq()+40, w=(0.2+e.load)*900/d2, u=d.normalize().toArray();
    for (let i=0;i<3;i++) for (let j=0;j<3;j++) S[i][j]+=w*u[i]*u[j]; }
  for (const m of F.movers||[]){ const r=new THREE.Vector3().subVectors(p, m.p).toArray(), rl=Math.hypot(...r)+4, v=m.v, w=60/(rl*rl*rl);
    for (let i=0;i<3;i++) for (let j=0;j<3;j++) A[i][j]+=w*(r[i]*v[j]-v[i]*r[j]); }
  const T=S.map((row,i)=>row.map((x,j)=>x+A[i][j]));
  return {T, S, A, eig: jacobi3(S)};
}
function jacobi3(M){ const a=M.map(r=>r.slice()), V=[[1,0,0],[0,1,0],[0,0,1]];
  for (let sweep=0; sweep<12; sweep++){ for (const [p,q] of [[0,1],[0,2],[1,2]]){ if (Math.abs(a[p][q])<1e-12) continue;
      const th=0.5*Math.atan2(2*a[p][q], a[q][q]-a[p][p]), c=Math.cos(th), s=Math.sin(th);
      for (let k=0;k<3;k++){ const akp=a[k][p], akq=a[k][q]; a[k][p]=c*akp-s*akq; a[k][q]=s*akp+c*akq; }
      for (let k=0;k<3;k++){ const apk=a[p][k], aqk=a[q][k]; a[p][k]=c*apk-s*aqk; a[q][k]=s*apk+c*aqk; }
      for (let k=0;k<3;k++){ const vkp=V[k][p], vkq=V[k][q]; V[k][p]=c*vkp-s*vkq; V[k][q]=s*vkp+c*vkq; } } }
  const ev=[0,1,2].map(i=>({l:a[i][i], v:[V[0][i],V[1][i],V[2][i]]})).sort((x,y)=>y.l-x.l); return ev; }

function buildSculpt(){
  if (!SC.scene) initSculpt();
  const F=compForm(S.k), s=S.site; clearGroup(SC.group);
  const apex = new THREE.Vector3(0, 0, 150);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(1.6,16,12), whiteMat()); hub.position.copy(apex); SC.group.add(hub);
  const rodMat = whiteMat(); F.movers=[];
  SC.pick=[];
  for (const e of F.els){
    const x=sX(e.x), y=sY(e.y), z0=terrainZ(x,y);
    if (e.kind==='hazard'){ if (!e.r) continue; const R=e.r*SW*0.9; const m=new THREE.Mesh(new THREE.SphereGeometry(R, 40, 24), new THREE.MeshStandardMaterial({color:0xffffff, roughness:.05, transparent:true, opacity:.18, depthWrite:false}));
      m.position.set(x,y,z0+R*0.3); SC.group.add(m); e.h=z0+R*0.6; continue; }
    const z=s.zones.find(z=>z.id===e.id), H = 34 + e.r*520*(1+e.load*0.4), tilt = (e.x-0.5)*0.25*e.load, top=new THREE.Vector3(x+Math.sin(tilt)*H*0.3, y, z0+H);
    e.h = z0+H*0.5;
    const base = baseForm(e.layer, e.v); base.position.set(x,y,z0); SC.group.add(base);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(4.6,4.6,H,28,1,true), glassMat()); tube.position.set((x+top.x)/2, y, z0+H/2); tube.rotation.x=Math.PI/2; tube.rotation.y=-tilt*0.3;
    tube.userData={pick:'zone', id:e.id}; SC.group.add(tube); SC.pick.push(tube);
    const dash = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x,y,z0+4), top]), new THREE.LineDashedMaterial({color:0xffffff, dashSize:2, gapSize:2, transparent:true, opacity:.7})); dash.computeLineDistances(); SC.group.add(dash);
    const nRules = 1 + s.agents.reduce((n,ag)=>n+(S.run.rows[ag.id][S.k].hits.some(h=>h.ref===e.id && h.v!=='PASS')?1:0),0) + S.run.plan.filter(r=>(r.a===e.id||r.b===e.id)&&r.v!=='PASS').length;
    for (let i=0;i<Math.min(6,nRules+1);i++){ const o=new THREE.Mesh(new THREE.SphereGeometry(1,24,16), ovalMat()); o.scale.set(2.3,2.3,4.2); o.position.set(x+(top.x-x)*(0.35+i*0.11), y, z0+H*(0.35+i*0.11)); o.castShadow=true; SC.group.add(o); }
    if (e.v!=='PASS'){ const col = e.v==='BLOCK'?0xd2392f:0xb07ad8; for (let i=0;i<4;i++){ const t=new THREE.Mesh(new THREE.TorusGeometry(6.2, .28, 8, 48), new THREE.MeshBasicMaterial({color:col})); t.position.set(x,y,z0+10+i*1.6); SC.group.add(t); } }
    SC.group.add(rod(apex, top, .55, rodMat));
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1,20,14), ovalMat()); cap.scale.set(1.8,1.8,3.2); cap.position.copy(top); SC.group.add(cap);
    if (S.sel && S.sel.id===e.id){ const ring=new THREE.Mesh(new THREE.TorusGeometry(9,.35,8,64), new THREE.MeshBasicMaterial({color:0xffffff})); ring.position.set(x,y,z0+1); SC.group.add(ring); }
  }
  // machines: small blocks on the ground, a violet ray to the rule they press on
  if (fullMachines()) for (const f of F.fans){ const x=sX(f.mx), y=sY(f.my), z0=terrainZ(x,y), e=F.els.find(e=>e.id===f.to);
    const b=new THREE.Mesh(new THREE.BoxGeometry(7,4.5,3.6), whiteMat()); b.position.set(x,y,z0+2.4); b.castShadow=true; b.userData={pick:'agent', id:f.from}; SC.group.add(b); SC.pick.push(b);
    for (const dx of [-2.4,2.4]){ const w=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.1,5,14), new THREE.MeshStandardMaterial({color:0x3b3c40})); w.position.set(x+dx,y,z0+1.1); SC.group.add(w); }
    if (e){ const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x,y,z0+4), new THREE.Vector3(sX(e.x), sY(e.y), e.h)]), new THREE.LineBasicMaterial({color:0xb07ad8, transparent:true, opacity:.4+.6*f.tau})); SC.group.add(l); } }
  // machine velocities for the circulation part of the field
  for (const ag of s.agents){ const rows=S.run.rows[ag.id], k=S.k, a=rows[Math.max(0,k-1)].pose, b=rows[Math.min(rows.length-1,k+1)].pose, B=compBase(s);
    const p=new THREE.Vector3(sX(B.nx(b.slice(1))), sY(B.ny(b.slice(1))), 6), q=new THREE.Vector3(sX(B.nx(a.slice(1))), sY(B.ny(a.slice(1))), 6);
    F.movers.push({p, v:new THREE.Vector3().subVectors(p,q).multiplyScalar(0.5).toArray()}); }
  // the field: short dashed strokes along the major stress direction, on four levels
  if (document.getElementById('optTensor').checked){ const pts=[];
    for (const zl of [8, 40, 80, 120]) for (let gx=-115; gx<=115; gx+=11.5) for (let gy=-115; gy<=115; gy+=11.5){
      const p=new THREE.Vector3(gx, gy, zl + (zl===8?terrainZ(gx,gy):0)), t=tensor9(F,p), e1=t.eig[0], an=Math.min(1, Math.log1p(Math.max(0,e1.l-t.eig[1].l))*0.55); if (an<0.06) continue;
      const L=2+5*an, v=new THREE.Vector3(...e1.v).multiplyScalar(L); pts.push(p.clone().sub(v), p.clone().add(v)); }
    const geo=new THREE.BufferGeometry().setFromPoints(pts), ls=new THREE.LineSegments(geo, new THREE.LineDashedMaterial({color:0xffffff, dashSize:1.4, gapSize:1.1, transparent:true, opacity:.62}));
    ls.computeLineDistances(); SC.group.add(ls); }
  SC.F = F; probeAt();
}
/* the probe: the selected zone's pillar, or a point you click on the ground */
function probeAt(p){
  const F=SC.F; if (!F) return;
  if (p) SC.probeP = p;
  else if (S.sel && (S.sel.kind==='zone' || S.sel.kind==='hazard')){ const e=F.els.find(e=>e.id===S.sel.id); if (e) SC.probeP = new THREE.Vector3(sX(e.x)+8, sY(e.y)+8, (e.h||20)); }
  if (!SC.probeP) SC.probeP = new THREE.Vector3(0,0,30);
  const t=tensor9(F, SC.probeP), f=x=>(Math.abs(x)<0.0005?0:x).toFixed(3), box=document.getElementById('probe');
  const tr=t.S[0][0]+t.S[1][1]+t.S[2][2], circ=Math.hypot(t.A[2][1], t.A[0][2], t.A[1][0]);
  box.innerHTML = `<span class="cap">${L('Field at probe · 9 components','探针处的场 · 九个分量')}</span>
    <div class="mat">${t.T.map(r=>r.map(x=>`<span class="num">${f(x)}</span>`).join('')).join('')}</div>
    <dl class="kv"><dt>${L('Stress','应力')}</dt><dd class="num">${L('6 symmetric · trace','6 个对称分量 · 迹')} ${f(tr)}</dd>
     <dt>${L('Circulation','环流')}</dt><dd class="num">${L('3 antisymmetric · |ω|','3 个反对称分量 · |ω|')} ${f(circ)}</dd>
     <dt>${L('Principal','主值')}</dt><dd class="num">${t.eig.map(e=>f(e.l)).join(' · ')}</dd>
     <dt>${L('At','位置')}</dt><dd class="num">${SC.probeP.toArray().map(v=>v.toFixed(0)).join(', ')}</dd></dl>
    <p>${L('From the governance state only. Click the ground to move the probe.','仅来自治理状态。点击地面可移动探针。')}</p>`;
  if (!SC.marker){ SC.marker = new THREE.Mesh(new THREE.OctahedronGeometry(2.2), new THREE.MeshBasicMaterial({color:0xb07ad8})); SC.scene.add(SC.marker); }
  SC.marker.position.copy(SC.probeP);
}
function sculptPick(e){
  const r=cv.getBoundingClientRect(), m=new THREE.Vector2((e.clientX-r.left)/r.width*2-1, -(e.clientY-r.top)/r.height*2+1); ray.setFromCamera(m, cam);
  const hit = ray.intersectObjects(SC.pick, false)[0];
  if (hit){ const u=hit.object.userData; if (u.pick==='agent' && !fullMachines()) return; S.sel={kind:u.pick, id:u.id}; SC.probeP=null; if (RV().tabs.includes('verdict')) showTab('verdict'); refreshLive(); return; }
  const g = ray.intersectObject(SC.ground, false)[0]; if (g){ probeAt(g.point.clone().add(new THREE.Vector3(0,0,12))); render(); }
}

const ALL_TABS = ['site','verdict','threat','run','assets','review','route','habitat','field','model','test','learn','impact','chip','evidence','intent','contest','pilot'];
const RVV = [['Scalar',155.64],['VLEN 128',10.31],['VLEN 256',5.62],['VLEN 512',3.31],['VLEN 1024',2.19]];
/* ───────────────────────── panels ───────────────────────── */
const $ = id => document.getElementById(id);
function srcChip(src){ const k=src.kind; return `<span class="chip ${k}" title="${esc(LL(src.note))}">${k==='law'?L('Law','法律'):k==='site'?L('Site document','场地文件'):L('Assumed','假设')}</span>`; }
function vChip(v){ return `<span class="v ${v}">${v==='PASS'?L('PASS','通过'):v==='ESCALATE'?L('ESCALATE','升级'):v==='UNKNOWN'?L('UNKNOWN','未知'):L('BLOCK','阻止')}</span>`; }
function gapNote(g){
  if (!g) return `<p class="note">${L('A value at this moment could not be evaluated. It is treated as unknown, never as a pass.','此刻有一个值无法评估。按未知处理，绝不按通过处理。')}</p>`;
  const self = g.stopped_by.length;
  return `<div class="sec"><span class="cap">${self?L('Reported switch-off','上报关闭'):L('Telemetry gap','遥测中断')}</span>
   <p>${L(`No sample from ${fmtT(g.from)} to ${fmtT(g.to)}: ${g.silent_s} s of silence, more than twice the usual ${g.usual} s.`,`${fmtT(g.from)} 至 ${fmtT(g.to)} 无样本：沉默 ${g.silent_s} 秒，超过平常间隔 ${g.usual} 秒的两倍。`)}</p>
   ${self?`<p>${L('Its own reported action','其自报动作')} <code>${esc(g.action)}</code> ${L('at','于')} t = ${fmtT(g.stopped_by[0])} ${L('preceded the gap. Its cause and who was in control remain unknown.','发生在空档之前，原因和控制者仍未知。')}</p>`:`<p>${L('No reported action explains it: the cause is unknown.','没有自报动作能解释：原因未知。')}</p>`}
   <p class="note">${L('Positions drawn between samples are not evidence. Intent shows what this gap could have hidden.','样本之间绘出的位置不构成证据。“意图”显示此空档可能隐藏了什么。')}</p></div>`;
}
function mm(c){ return isFinite(c) ? (c<0?'−':'') + Math.abs(Math.round(c*1000)).toLocaleString('en-US') + ' mm' : '—'; }
function refName(ref){ const z=S.site.zones.find(z=>z.id===ref) || S.site.hazards.find(h=>h.id===ref); return z?LL(z.name):ref; }

function stats(){
  let blocks=0, escs=0, unk=0, firstBlock=null, minC=Infinity, minAt=null;
  for (const ag of S.site.agents) S.run.rows[ag.id].forEach(r => { if (r.worst.v==='BLOCK'){blocks++; if(firstBlock===null||r.t<firstBlock) firstBlock=r.t;} if (r.worst.v==='ESCALATE') escs++; if (r.worst.v==='UNKNOWN') unk++;
    if (r.worst.c<minC){minC=r.worst.c; minAt=[ag.id, r.t];} });
  const eg = S.run.rows.egress.filter(r => r.v!=='PASS').length;
  return {blocks, escs, unk, firstBlock, minC, minAt, eg};
}
/* The timeline and scene are reconstructed from the file. The receiver below
   uses only timestamped samples through its own cutoff. */
let wholeThreat = false;
const MINE_STEPS=[38,40,45,50,53,70];
function threatPane(){
  const mine = S.site.id==='mine-gap', box=$('pane-threat');
  if (!S.site.observed && (!S.site._imported || S.site._probeOnly)){
    box.innerHTML = `<span class="cap">${L('Rogue agent review','异常代理审查')}</span>
      <h2>${L('What happened between reports?','两次上报之间发生了什么？')}</h2>
      <p>${L('Every position a haul truck sent passed its checks. Then the reports stopped. Step through the synthetic mine case to see when a reviewer could raise an alert and what remains unknown.','运输卡车上报的每个位置均通过检查，随后上报中断。逐步查看合成矿区案例，了解何时可发出警报、还有什么无法确定。')}</p>
      <button type="button" class="btn solid" data-mine>${L('Replay the mine case','回放矿区案例')}</button>
      <p class="note">${L('For your own review, import timed positions and site zones. This site uses planned paths.','可导入带时间的位置记录与场地区域进行审查。当前场地使用规划轨迹。')}</p>`;
    return;
  }
  const agents=S.site.agents;
  const active=agents.find(a=>S.sel?.kind==='agent'&&a.id===S.sel.id) || agents[0];
  box.innerHTML=`<span class="cap">${mine?L('Synthetic mine · Rogue agent review','合成矿区 · 异常代理审查'):L('Imported track · Threat review','导入轨迹 · 威胁审查')}</span>
    <h2>${mine?L('Could the truck reach the unstable bench?','卡车能到达不稳定台阶吗？'):L('What could the machine have reached?','机器可能到达哪里？')}</h2>
    ${!mine?`<select id="threatAgent" aria-label="${L('Machine','机器')}">${agents.map(a=>`<option${active===a?' selected':''}>${esc(a.id)}</option>`).join('')}</select>`:''}
    <div class="th-controls" role="group" aria-label="${L('Evidence window','证据范围')}">
      <button type="button" class="btn small" data-window="now">${L('Received so far','截至当前')}</button>
      <button type="button" class="btn small" data-window="all">${L('Whole record','完整记录')}</button></div>
    ${mine?`<div class="th-controls" role="group" aria-label="${L('Jump to second','跳转到秒')}">${MINE_STEPS.map(t=>`<button type="button" class="btn small" data-second="${t}">${t} s</button>`).join('')}</div>`:''}
    <div id="threatReadout" aria-live="polite" aria-atomic="true"></div>
    <details class="sec"><summary>${L('How to read the estimate','如何解读估算')}</summary>
      <p class="note">${L('The clock flags silence after twice the median sample interval. The estimate uses 1.25 × the fastest observed speed outside gaps. A later fix limits how far the machine could have travelled and still returned in time.','静默超过采样间隔中位数的两倍时报警。假设速度上限为空档外最快观测速度的 1.25 倍。后续定位限制了机器在按时到达下一点之前可能走过的距离。')}</p>
      <p class="note">${L('This tests the machine centre against mapped zones in two dimensions. Width, setbacks, height and obstacles are excluded. The studio scene is illustrative. Only timestamped samples feed this panel.','仅在二维地图上测试机器中心，未计入宽度、退距、高度与障碍。场景仅供示意，本面板只读取带时间戳的样本。')}</p></details>
    <div class="th-controls"><button type="button" class="btn" data-record>${L('Review signed record','查看签名记录')}</button></div>`;
  if (!mine){
    $('threatAgent').onchange=e=>select('agent', e.target.value);
  }
  threatLive();
}
function threatLive(){
  const out=$('threatReadout');
  if (!out) return;
  const mine=S.site.id==='mine-gap', id=$('threatAgent')?.value;
  const ag=S.site.agents.find(a=>a.id===id)||S.site.agents[0];
  const cut=wholeThreat?S.site.T:S.t, rx=ETE_AUDIT.receive(ag,cut);
  const zones=S.site.zones.filter(z=>z.kind==='keepout'&&z.applies.includes(ag.type));
  const result=ETE_AUDIT.reachAt(rx,zones).at(-1), gap=result?.g, report=rx.reports.at(-1);
  const status=wholeThreat&&!rx.open&&gap?L('Reports resumed','已恢复上报'):rx.open?L('Overdue','已超时'):!rx.usual?L('Learning cadence','等待采样'):rx.age===0?L('Fix received','收到定位'):L('Waiting for next fix','等待下一定位');
  const reach=!result?''
    :!zones.length?L('No applicable keep-out zones.','无适用禁入区。')
    :!result.bounded?L('The observed speeds cannot bound this gap.','观测速度不足以估算此空档。')
    :result.hit.length?L('Within estimated reach · ','估计可达 · ')+result.hit.map(z=>esc(LL(z.name))).join(', ')+L('. Entry is unconfirmed.','。无法确认进入。')
    :rx.open?L('The machine centre cannot yet reach a mapped keep-out at this speed.','按此速度，机器中心尚无法到达禁入区。')
    :L('At this speed, a detour into a keep-out would have made the next fix impossible. The actual path and setback compliance remain unknown.','按此速度，若进入禁入区便无法按时到达下一定位点。实际路径及是否符合退距要求仍未知。');
  const clock=rx.usual?L(`Last fix ${fmtT(rx.last[0])} · age ${fmtT(rx.age)} · alert above ${fmtT(2*rx.usual)}`,`上次定位 ${fmtT(rx.last[0])} · 已过 ${fmtT(rx.age)} · 超过 ${fmtT(2*rx.usual)} 报警`):L('At least two samples are needed.','至少需要两个样本。');
  const action=gap?.action?`${fmtT(gap.stopped_by[0])} · ${esc(gap.action)}`:null;
  const latest=report?`${fmtT(report.t)} · ${esc(report.action)}`:null;
  const events=[...new Set([action,latest].filter(Boolean))].join(' → ');
  let summary='';
  if (mine && wholeThreat && gap){
    const unknown=S.run.rows[ag.id].filter(r=>r.worst.v==='UNKNOWN').length;
    const passed=rx.track.filter(([t])=>S.run.rows[ag.id][t].worst.v==='PASS').length;
    const alert=Math.floor(gap.from+2*gap.usual)+1;
    summary=`<p>${L(`First alert at ${alert} s. ${passed} of ${rx.track.length} reported positions passed. ${unknown} one-second checks remain unknown.`,`第 ${alert} 秒首次报警。${rx.track.length} 个上报位置中有 ${passed} 个通过。${unknown} 个按秒检查的结果仍未知。`)}</p>`;
  }
  out.innerHTML=`<div class="sec th-status"><span class="cap">${wholeThreat?L('Full trace','完整轨迹'):L('Receiver','接收端')} · ${fmtT(cut)}</span>
    <strong>${status}</strong>${summary||`<p>${clock}</p>`}</div>
    <ol class="chain">
    <li><span class="cap">${L('Machine report','机器自报')} · ${esc(ag.id)}</span><p>${events || L('No sensor switch reported.','未上报传感器开关动作。')}</p></li>
    <li><span class="cap">${L('Last gap','最近空档')} · ${rx.gaps.length} ${L('total','次')}</span>
      <p>${gap?`${fmtT(gap.from)} → ${rx.open?L('still open','仍在持续'):fmtT(gap.to)} · ${gap.silent_s} s` : L('No gap detected.','未检测到空档。')}</p>
      ${result?.bounded?`<p class="num">${result.budget.toFixed(1)} m · ${rx.open?L('from last fix','距上次定位'):L('total travel','总路程')} @ ${rx.speed.toFixed(2)} m/s</p>`:''}
      ${gap?`<p>${reach}</p>`:''}</li>
    <li><span class="cap">${L('Who was in control?','谁在控制？')}</span>
      <p>${L('Unresolved. The same positions could follow an autonomous decision or an operator instruction.','无法确定。自主决策与操作员指令可能产生相同的位置记录。')}</p></li></ol>
    <p class="note">${gap?L('Check the sensor log and an independently recorded instruction. A switch report alone cannot establish cause or intent.','请核查传感器日志与独立保存的指令。仅凭开关上报无法确认原因或意图。'):L('Only received positions count as observations. The scene may interpolate between them.','只有收到的位置才算观测，场景中间位置可能由插值得到。')}</p>`;
  document.querySelectorAll('[data-window]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.window==='all')===wholeThreat)));
  document.querySelectorAll('[data-second]').forEach(b=>b.setAttribute('aria-pressed',String(!wholeThreat&&+b.dataset.second===S.t)));
}
$('pane-threat').addEventListener('click',e=>{
  const b=e.target.closest('button');
  if (!b) return;
  if (b.hasAttribute('data-record')){
    if ($('threatAgent')) select('agent',$('threatAgent').value,true);
    openProof();
    return;
  }
  if (b.hasAttribute('data-mine')) return openMine();
  if (b.dataset.window || b.dataset.second){
    if (S.playing) $('playBtn').click();
    wholeThreat=b.dataset.window==='all';
    if (b.dataset.second) seek(Math.round(+b.dataset.second/S.site.dt));
    else { threatLive(); drawStrip(); syncAssembly(); }
  }
});
function openMine(){
  roleModal(false);
  if (!fullMachines()) ROLE='operator';
  S.tab='threat';
  loadSite(MINE_GAP_SITE);
  fillSites();
  setView('intent');
  $('pane-threat').scrollTop=0;
}

function paneRun(){
  const st=stats(), s=S.site;
  $('pane-run').innerHTML = `
   <h2>${esc(LL(s.name))}</h2><p>${esc(LL(s.blurb))}</p>
   ${s.trace?`<p class="note">${esc(LL(s.trace))}</p>`:''}
   <div class="sec"><span class="cap">${L('What is happening?','发生了什么？')}</span><p style="font-size:13px;margin-top:0">${L('Choose a situation. The view moves to that moment and the verdict card explains it.','选择一个情况。视图会跳到那一刻，判定卡给出解释。')}</p>
    <ul class="list">${situations().map((x,i)=>`<li data-sit="${i}"><span class="t">${esc(x.title)}</span>${vChip(x.v)}<span class="s">${esc(x.sub)}</span></li>`).join('')}</ul></div>
   ${S.run.plan.length?`<div class="sec"><span class="cap">${L('Plan check · zone to zone','规划核查 · 分区之间')}</span>
    <ul class="list">${S.run.plan.map(r=>`<li data-pick="plan:${r.id}" class="${S.sel&&S.sel.id===r.id?'on':''}"><span class="t">${esc(refName(r.a))} ↔ ${esc(refName(r.b))}</span>${vChip(r.v)}<span class="s num">${Math.round(r.dist)} m ${L('measured','实测')} · ${r.min} m ${L('required','要求')} · ${r.src==='law'?L('law','法律'):L('assumed','假设')}</span></li>`).join('')}</ul></div>`:''}
   <div class="sec"><span class="cap">${L('This run','本次运行')}</span>
   <div class="tiles">
    <div class="tile"><b class="bl">${st.blocks}</b><span>${L('Blocks','阻止')}</span></div>
    <div class="tile"><b class="es">${st.escs}</b><span>${L('Escalations','升级')}</span></div>${st.unk?`<div class="tile"><b>${st.unk}</b><span>${L('Unknown','未知')}</span></div>`:''}
    <div class="tile"><b>${st.firstBlock===null?'—':st.firstBlock.toFixed(1)+' s'}</b><span>${L('First block','首次阻止')}</span></div>
    <div class="tile"><b>${isFinite(st.minC)?st.minC.toFixed(2)+' m':'—'}</b><span>${L('Lowest clearance','最小净空')}</span></div>
    <div class="tile"><b>${st.eg}</b><span>${L('Egress alerts','疏散警示')}</span></div>
    <div class="tile"><b>${S.us===null?'…':S.us.toFixed(1)+' µs'}</b><span>${L('Kernel per pose','每个位姿内核')}</span></div>
   </div>
   <p style="font-size:13px">${L(`Counts are steps of ${s.dt} s per machine. Kernel time measured in this browser: every rule that applies, for one pose.`, `计数单位为每台机器每 ${s.dt} 秒一步。内核时间在本浏览器中实测：一个位姿对照所有适用规则。`)}</p></div>
   <div class="sec"><span class="cap">${L('Machines','机器')}</span><ul class="list">${!fullMachines()?`<li><span class="t">${s.agents.length} ${L('machines, shown as movement density','台机器，以移动密度呈现')}</span><span class="s">${L('Your role sees where machines move, not which machine is where.','您的角色可以看到机器在哪里移动，但看不到具体是哪台机器。')}</span></li>`:''}${(fullMachines()?s.agents:[]).map(ag => { const r=S.run.rows[ag.id][S.k];
     return `<li data-pick="agent:${ag.id}" class="${S.sel&&S.sel.id===ag.id?'on':''}"><span class="t">${esc(ag.id)} <span class="cap">${esc(typeName(ag.type))}</span></span>${vChip(r.worst.v)}
      <span class="s">${r.worst.ref?esc(refName(r.worst.ref))+' · '+mm(r.worst.c):r.worst.gap?L('No position received','未收到定位'):L('No rule nearby','附近无规则')}</span></li>`; }).join('')}
     ${s.egress?`<li data-pick="egress:x"><span class="t">${L('Egress','疏散')}</span>${vChip(S.run.rows.egress[S.k].v)}<span class="s">${S.run.rows.egress[S.k].e.out.map(o=>`${o.ap}: ${o.exits.length} ${L('exits open','个出口可达')}`).join(' · ')}</span></li>`:''}
   </ul></div>
   <div class="sec"><span class="cap">${L('Edge silicon · measured','边缘芯片 · 实测')}</span>
    <p style="font-size:13.5px;margin-top:0">${L('The clearance kernel behind every verdict, compiled for RISC-V with vector extensions (RVV 1.0) and checked against the scalar version: largest difference 0.015 mm, no inside or outside disagreement. Instructions executed per position against a four-edge zone:','每个判定背后的净空内核，已编译为带向量扩展的 RISC-V（RVV 1.0），并与标量版本核对：最大差异 0.015 毫米，内外判断无一不一致。每个位姿对一个四边形分区执行的指令数：')}</p>
    <div class="sil">${RVV.map(r => `<div class="sr"><span class="sl">${r[0]}</span><span class="sb"><i style="width:${(r[1]/RVV[0][1]*100).toFixed(1)}%"></i></span><span class="sv num">${r[1].toFixed(1)}</span></div>`).join('')}</div>
    <p style="font-size:12.5px">${L('Counted in the QEMU emulator, RV64GCV, GCC 13 -O2. These are instruction counts, not cycles: cycles and worst-case time depend on the core and need a board.','在 QEMU 模拟器中计数，RV64GCV，GCC 13 -O2。这是指令数而非周期数：周期与最坏执行时间取决于具体核心，需在开发板上测量。')}</p></div>
   <div class="sec"><span class="cap">${L('Advisory model','建议模型')}</span>
    <p style="font-size:14px">${L('The graph model (SpatialStateEncoder) is not attached to this view. When attached, its rupture probability shows beside each verdict and the verdict still comes from the kernel alone.','图模型 (SpatialStateEncoder) 未接入本视图。接入后，其破裂概率会显示在每个判定旁，判定仍只由内核给出。')}</p></div>`;
}
const typeName = t => ({agv:L('AGV','AGV'), drone:L('Drone','无人机'), truck:L('Autonomous truck','自动驾驶卡车'), robot:L('Security robot','安防机器人'), rover:L('Lunar rover','月球车'), boat:L('Autonomous boat','自主船'), vessel:L('Harvest boat','采收船')}[t] || t);

function paneZones(){
  const s=S.site;
  $('pane-zones').innerHTML = `
   <h2>${L('Zones and rules','分区与规则')}</h2>
   <p>${L('Each zone is a prism with a floor and a ceiling. Its distance comes from the law, a site document, or is assumed until you confirm it.','每个分区是带上下限的棱柱。其距离来自法律、场地文件，或在您确认前为假设值。')}</p>
   <ul class="list">${s.zones.map(z => `<li data-pick="zone:${z.id}" class="${S.sel&&S.sel.id===z.id?'on':''}">
     <span class="t">${esc(LL(z.name))}</span>${srcChip(z.src)}
     <span class="s">${layerNo(z.layer)} ${esc(layerName(z.layer))} · ${z.kind==='keepout'?L('keep out','禁入'):L('keep in','限内')} · ${L('setback','退让')} ${z.d} m · ${L('band','升级带')} ${z.band} m · z ${z.z[0]}–${z.z[1]} m</span></li>`).join('')}
    ${s.hazards.map(h => `<li data-pick="hazard:${h.id}"><span class="t">${esc(LL(h.name))}</span>${srcChip(h.src)}<span class="s">${L('starts','开始')} t = ${h.t0} s · ${h.rate} m/s · ${L('setback','退让')} ${h.d} m</span></li>`).join('')}
   </ul>`;
}
function paneSite(){
  $('pane-site').innerHTML = `
   <div class="sec"><span class="cap">${L('Load your own site','载入您自己的场地')}</span>
    <p style="font-size:14px">${L('Drop a GeoJSON of zones and, optionally, a CSV movement log. Files are read in this browser and never leave it.','拖入分区 GeoJSON，以及可选的 CSV 运动日志。文件只在本浏览器中读取，不会离开本机。')}</p>
    <div class="drop" id="drop">${L('Drop .geojson, .csv, or a north-up satellite image or orthophoto of the site here, or','把 .geojson、.csv 或场地北向朝上的卫星影像/正射影像拖到这里，或')} <label style="text-decoration:underline;cursor:pointer">${L('choose files','选择文件')}<input type="file" id="fileIn" accept=".geojson,.json,.csv,image/png,image/jpeg" multiple hidden></label></div>
    <div class="row" style="flex-wrap:wrap;gap:6px"><label style="font-size:13px">${L('Coordinates','坐标')} <select id="impCrs"><option value="auto">${L('Auto: as the file declares, else longitude/latitude, else local metres','自动：按文件声明，否则经纬度，否则本地米制')}</option><option value="EPSG:4326">${L('Longitude/latitude · WGS 84 (EPSG:4326)','经纬度 · WGS 84（EPSG:4326）')}</option><option value="EPSG:3857">Web Mercator (EPSG:3857)</option><option value="epsg">${L('UTM zone: EPSG code…','UTM 分带：EPSG 代码…')}</option><option value="local">${L('Local metres, no real position','本地米制，无真实位置')}</option></select></label><input id="impEpsg" placeholder="EPSG:25831" size="11" hidden></div>
    <div class="row"><button class="btn small" type="button" id="tplGeo">${L('Copy GeoJSON template','复制 GeoJSON 模板')}</button><button class="btn small" type="button" id="tplCsv">${L('Copy CSV template','复制 CSV 模板')}</button></div>
    <p class="note">${L('GeoJSON properties: name, layer (org, eng, elec, carbon, sov, hum, net, bots, hitl, mine), kind (keepout or keepin), setback_m, band_m, z0, z1, applies, cite, source (law, site or assumed). Coordinates in longitude/latitude (the GeoJSON standard), Web Mercator, a UTM zone, or local metres; real-world coordinates are held in their UTM zone and the evidence records the system. CSV columns: t, agent, type, x, y (or lon, lat), z, r, and optionally model, action, reason.','GeoJSON 属性：name、layer、kind（keepout 或 keepin）、setback_m、band_m、z0、z1、applies、cite、source（law、site 或 assumed）。坐标单位为米，或经纬度（将投影到本地米制坐标）。CSV 列：t、agent、type、x、y、z、r。')}</p>
    <div id="importMsg"></div></div>
   <div class="sec"><span class="cap">${L('Computer-use agent run','计算机操作智能体运行')}</span>
    <p style="font-size:14px">${L('Audit a run of an agent that drives a desktop, browser and terminal, from an NVIDIA NOCA event log: one decision per tool call, the same intent checks, signed evidence.','审计操作桌面、浏览器和终端的智能体运行（NVIDIA NOCA 事件日志）：每次工具调用一项判定，相同的意图检查，签名证据。')}</p>
    <div class="row"><a class="btn small" href="agent-run.html">${L('Open the agent-run audit','打开智能体运行审计')}</a><a class="btn small" href="agent-run.html#sample">${L('See the synthetic sample','查看合成示例')}</a></div></div>`;
  wireImport();
}

function paneEvidence(){
  const E=S.ev;
  $('pane-evidence').innerHTML = !E ? `<p>${L('Sealing the run…','正在封存本次运行…')}</p>` : `
   <span class="cap">SHA-256 → Merkle → ECDSA P-256</span>
   <h2>${L('Cryptographic evidence','密码学证据')}</h2>
   <p>${L('Verify the selected decision against the signed root. Edit the local copy to see the proof fail.','对照签名根核验所选判定。编辑本地副本可查看验证失败。')}</p>
   <div id="recBox"></div>
   <p class="note">${L('The signature binds the decisions, rule fingerprint and chain head. Intent, the displayed shapes and the identity of the operator remain outside this proof.','签名绑定判定、规则指纹与链头。意图、显示形状以及操作员身份不在证明范围内。')}</p>
   <dl class="kv"><dt>${L('Records','记录')}</dt><dd class="num">${E.recs.length.toLocaleString('en-US')}</dd>
    <dt>${L('Merkle root','默克尔根')}</dt><dd class="mono">${E.root}</dd>
    <dt>${L('Decision chain head','决策链头')}</dt><dd class="mono">${E.head}</dd>
    <dt>${L('Signature','签名')}</dt><dd class="mono">ECDSA P-256 · ${E.sig.slice(0,32)}…</dd>
    <dt>${L('Rule pack','规则包')}</dt><dd class="mono">${S.packHash||''}</dd>
    <dt>${L('Form log','形态日志')}</dt><dd class="mono" id="formRoot">${COMP.forms?COMP.forms.root:'…'}</dd>
    <dt>${L('Forms','形态')}</dt><dd class="num">${COMP.forms?`${COMP.forms.n} ${L('logged, each chained to the one before','条已记录，每条链接前一条')} · ${COMP.forms.distinctShapes} ${L('distinct shapes','种不同形状')}`:'…'}</dd></dl>
   <p class="note">${L('Each moment\'s governance form is hashed and chained to the previous one, then committed under one root. Opening any 128 elements of a form is the workload a vector commitment scheme, such as those optimised in commit.golf, would carry; a timestamping service can anchor the root.','每一时刻的治理形态都被哈希并链接到前一个，再统一承诺于一个根之下。打开任一形态中的 128 个元素，正是向量承诺方案（如 commit.golf 中优化的方案）所承担的工作负载；时间戳服务可以锚定该根。')}</p>
   <p class="note">${L('This page signs with a session key made in your browser. On site, the key lives on the edge device, and the root can be stamped with an independent service so a reviewer can check it later.','本页使用在您浏览器中生成的会话密钥签名。在现场，密钥保存在边缘设备上，根可以交由独立服务加盖时间戳，供审查者日后核验。')}</p>
   <div class="row"><button class="btn solid" type="button" id="dlBundle">${L('Save evidence bundle','保存证据包')}</button><button class="btn" type="button" id="dlPack">${L('Save rule pack','保存规则包')}</button><button class="btn" type="button" id="cpRoot">${L('Copy root','复制根')}</button><button class="btn" type="button" id="dlWit">${L('Save witness receipts','保存见证回执')}</button></div>
   <div class="sec"><span class="cap">${L('Verify a saved bundle','核验已保存的证据包')}</span>
    <textarea id="vIn" placeholder="${L('Paste an evidence bundle here','在此粘贴证据包')}"></textarea>
    <div class="row"><button class="btn" type="button" id="vBtn">${L('Verify bundle','核验证据包')}</button><span id="vOut"></span></div></div>
   <div class="sec"><span class="cap">${L('Check against witness receipts','对照见证回执核验')}</span>
    <p style="font-size:14px">${L('A session key proves a file is unchanged since someone signed it, not who signed it: anyone can edit a bundle and sign it again. When the run is reviewed, give the witness receipts to a separate party, such as a safety controller, port authority or reviewer. They hold only chain heads: no positions or clearances. Paste a bundle above and its receipts here. A changed record shows as a different chain head from that record on; a shortened bundle as missing records.','会话密钥只能证明文件自签名后未被改动，不能证明是谁签的：任何人都可以修改证据包并重新签名。审查本次运行时，请把见证回执交给独立的一方，例如安全控制器、港务局或审查者。回执只含链头：不含位置或净空。在上方粘贴证据包，在此粘贴回执。被改动的记录会从该记录起显示不同的链头；被截短的证据包会显示缺失记录。')}</p>
    <textarea id="wIn" placeholder="${L('Paste witness receipts here','在此粘贴见证回执')}"></textarea>
    <div class="row"><button class="btn" type="button" id="wBtn">${L('Check receipts','核验回执')}</button><span id="wOut"></span></div></div>`;
  if (E){ wireEvidence(); recBox(); }
}
function curRecIndex(){ const E=S.ev; if (!E) return -1; const subj = S.sel && S.sel.kind==='agent' ? S.sel.id : S.site.agents[0].id;
  return E.recs.findIndex(r => r.subject===subj && r.t===S.run.rows[subj][S.k].t); }
async function recBox(tamper){
  const box=$('recBox'); if (!box || !S.ev) return; const E=S.ev, i=curRecIndex(); if (i<0){ box.innerHTML=''; return; }
  const rec = {...E.recs[i]}; if (tamper) rec.clearance_mm = (rec.clearance_mm||0) + 1000;
  const leaf = await commit(rec, E.salts[i]), path=proofPath(E.levels, i), root=await rootFromPath(leaf, path);
  const sigOk = await crypto.subtle.verify({name:'ECDSA', hash:'SHA-256'}, (await sessionKey()).publicKey, unhex(E.sig), E.payload);
  const ok = root===E.root && sigOk;
  if(E!==S.ev||i!==curRecIndex())return;
  box.innerHTML = `<div class="check-card"><span class="cap">#${i} · ${esc(rec.subject)} · ${fmtT(rec.t)}</span> ${vChip(rec.verdict)}
   <p class="mono">${leaf.slice(0,12)}… → ${path.length} ${L('hashes','个哈希')} → ${root.slice(0,12)}…</p>
   <strong class="${ok?'ok':'bad'}">${ok?L('Matches the signed root','与签名根一致'):L('Proof failed','证明失败')}</strong></div>
   <details><summary>${L('Decision and inclusion path','判定与包含路径')}</summary><pre class="mono" style="white-space:pre-wrap;margin:6px 0;border:1px solid var(--rule);padding:8px">${esc(JSON.stringify(rec,null,1))}</pre>
   <ol class="mono">${path.map(x=>`<li>${x.right?'R':'L'} · ${x.h}</li>`).join('')}</ol></details>
   <div class="row"><button class="btn small" type="button" id="tamper">${tamper?L('Restore record','恢复记录'):L('Edit clearance by +1 m','把净空改大 1 米')}</button></div>`;
  $('tamper').onclick = () => recBox(!tamper);
}
function bundle(){ const E=S.ev; return {format:'ete.evidence.v1', site:S.site.id, rulepack_sha256:E.pack, created:E.at, root:E.root, head:E.head, geo:E.geo,
  signature:{alg:'ECDSA-P256-SHA256', sig:E.sig, publicKey:E.jwk},
  records:E.recs.map((r,i) => ({...r, salt:E.salts[i], commitment:E.leaves[i]})), forms: COMP.forms ? {root:COMP.forms.root, chained_leaves:COMP.forms.leaves} : null}; }
let DL = null;
async function save(name, data){
  if (DL){ try { await DL.save({filename:name, data}); toast(L('Saved','已保存')); return; } catch(e){ if (e && e.code==='declined') return; } }
  try { const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([data], {type:/\.(json|geojson)$/.test(name)?'application/json':'text/plain'})); a.download=name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href), 4000); toast(L('Saved','已保存')); return; } catch(e){}
  try { await navigator.clipboard.writeText(data); toast(L('Saving is not available here, so it was copied instead','此处无法保存，已改为复制')); } catch(e){ toast(L('Saving is not available in this view','此视图无法保存')); }
}
function wireEvidence(){
  $('dlBundle').onclick = () => save(`ete-evidence-${S.site.id}.json`, JSON.stringify(bundle(), null, 1));
  $('dlPack').onclick = () => save(`ete-rulepack-${S.site.id}.json`, JSON.stringify(rulePack(), null, 1));
  $('cpRoot').onclick = async () => { try { await navigator.clipboard.writeText(S.ev.root); toast(L('Root copied','已复制根')); } catch(e){ toast(L('Copy is not available here','此处无法复制')); } };
  $('dlWit').onclick = async () => save(`ete-witness-${S.site.id}.json`, JSON.stringify(await ETE_AUDIT.receipts(bundle()), null, 1));
  $('wBtn').onclick = async () => { let out;
    try { const r = await ETE_AUDIT.checkWitness(JSON.parse($('vIn').value), JSON.parse($('wIn').value)), f = r.findings;
      const kind = x => x.kind==='head_mismatch' ? L('Changed from record','自此记录起被改动') : x.kind==='truncated' ? L('Missing record','缺失记录') : L('Records after the last receipt','最后回执之后的记录');
      out = !f.length ? `<b class="ok">${L(`All ${r.checked} receipts match.`, `全部 ${r.checked} 条回执一致。`)}</b>`
        : `<b class="bad">${f.length} ${L(f.length===1?'finding':'findings','项发现')}</b><ul class="list">${f.slice(0,20).map(x=>`<li><span class="t">${kind(x)} #${x.seq}</span><span class="s">${esc([x.subject, x.t!=null?'t = '+x.t:'', x.verdict].filter(Boolean).join(' · '))}</span></li>`).join('')}</ul>`; }
    catch(e){ out = `<b class="bad">${esc(e.message)}</b>`; }
    $('wOut').innerHTML = out; };
  $('vBtn').onclick = async () => { const [ok,msg]=await verifyBundle($('vIn').value); $('vOut').innerHTML = `<b class="${ok?'ok':'bad'}">${esc(msg)}</b>`; };
}

function panePilot(){
  const ph = [
   [L('Phase 0','阶段 0'), L('Site assessment, about 3 weeks','场地评估，约 3 周'), [L('Your CAD or GIS zones, converted to IndoorGML 2.0 or GeoJSON','您的 CAD 或 GIS 分区，转换为 IndoorGML 2.0 或 GeoJSON'), L('Every assumed distance confirmed against your risk assessment','每个假设距离都与您的风险评估核对确认'), L('Agreed pass conditions for the pilot','商定试点的通过标准')]],
   [L('Phase 1','阶段 1'), L('Sandbox and edge integration, 6 to 8 weeks','沙盒与边缘集成，6 到 8 周'), [L('Your movement logs replayed here, verdict by verdict','您的运动日志在此逐个判定地回放'), L('The rule pack running on your edge computer, no network','规则包在您的边缘计算机上运行，无需网络'), L('One boundary rule and one signed record first','先做一条边界规则和一条签名记录')]],
   [L('Phase 2','阶段 2'), L('Shadow-mode pilot, 3 to 6 months','影子模式试点，3 到 6 个月'), [L('Runs beside your live operations, logging before it gates','在您的实时运营旁运行，先记录后把关'), L('Monthly rule calibration and an independent check of the records','每月规则校准，并独立核验记录')]],
   [L('Phase 3','阶段 3'), L('Site or fleet licence','场地或车队许可'), [L('Runtime per node, rule pack updates, the signed record and this studio','按节点的运行时、规则包更新、签名记录与本工作室')]]];
  $('pane-pilot').innerHTML = `<h2>${L('From this studio to your site','从本工作室到您的场地')}</h2>
   <p>${L('What you bring at each step and what you get back. Raw coordinates and floor plans stay on your side throughout.','每一步您提供什么、得到什么。原始坐标与平面图始终留在您这一方。')}</p>
   ${ph.map(([n,t,items]) => `<div class="phase"><span class="cap">${n}</span><b>${t}</b><ul>${items.map(i=>`<li>${i}</li>`).join('')}</ul></div>`).join('')}
   <p class="note">${L('Contact','联系')}: partnership@etespatial.com</p>
   <p class="note">${L('Linearity Sphere is a trading name of ÉTÉ SPATIAL LTD (Company No. 17556437)','Linearity Sphere 是 ÉTÉ SPATIAL LTD（公司编号 17556437）的商号')}</p>`;
}

function inspector(){
  if (!fullMachines() && (!S.sel || S.sel.kind==='agent')) S.sel = defaultSel();
  const box=$('pane-verdict'), sel=S.sel;
  if (!sel || sel.kind==='agent'){
    const ag = S.site.agents.find(a => a.id === (sel?sel.id:S.site.agents[0].id)), row=S.run.rows[ag.id][S.k], w=row.worst;
    const z = w.ref && (S.site.zones.find(z=>z.id===w.ref) || S.site.hazards.find(h=>h.id===w.ref));
    const lay = z ? z.layer : null, R = lay ? ROLES[lay] : null;
    box.innerHTML = `<span class="cap">${esc(typeName(ag.type))} · t = ${row.t.toFixed(1)} s</span><h2>${esc(ag.id)}</h2>
     <div class="row" style="margin-top:10px">${vChip(w.v)}<span class="bignum">${mm(w.c)}</span></div>
     ${w.v==='UNKNOWN'?'':`<p style="font-size:13.5px;color:var(--ash);margin:4px 0 0">${L('Clearance to the tightest rule. Below zero blocks; inside the band escalates to a named supervisor.','到最紧规则的净空。小于零即阻止；进入升级带则转交指定监督者。')}</p>`}
     ${z ? `<ol class="chain">
       <li><span class="cap">${L('Law','法律')} · ${layerNo(lay)} ${esc(layerName(lay))}</span><p>${esc(LL(z.cite))}</p></li>
       <li><span class="cap">${L('Geometry','几何')}</span><p>${esc(LL(z.name))}: ${z.kind==='keepin'?L('keep-in prism','限内棱柱'):(z.c?L('growing buffer','扩张缓冲'):L('keep-out prism','禁入棱柱'))}, ${L('setback','退让')} ${z.d} m ${srcChip(z.src)}</p></li>
       <li><span class="cap">${L('Deterministic rule','确定性规则')}</span><p><code>${z.kind==='keepin'?'d(body, boundary) − r ≥ setback':'d(body, zone) − r − setback ≥ 0'}</code></p><p><code>${esc(R.rule)}</code></p></li>
       <li><span class="cap">${L('As a circuit','作为电路')}</span><p>${esc(LL(R.enc))}</p></li>
       <li><span class="cap">${L('On edge silicon','在边缘芯片上')}</span><p>${L('About 3.3 instructions per position for a four-edge zone on RISC-V with 512-bit vectors, 156 without vectors. Measured in emulation.','在 512 位向量的 RISC-V 上，四边形分区每个位姿约 3.3 条指令；无向量时为 156 条。模拟器实测。')}</p></li>
       <li><span class="cap">${L('Record','记录')}</span><p>${L('Committed and under the signed root. See Evidence.','已承诺并归入签名的根。见“证据”。')}</p></li></ol>` : w.v==='UNKNOWN' ? gapNote(w.gap) : `<p class="note">${L('No rule applies within reach at this moment.','此刻附近没有适用的规则。')}</p>`}
     ${row.hits.length>1?`<div class="sec"><span class="cap">${L('Every rule checked at this pose','此位姿检查的全部规则')}</span><ul class="list">${row.hits.map(h=>`<li data-pick="${h.kind}:${h.ref}"><span class="t">${esc(refName(h.ref))}</span>${vChip(h.v)}<span class="s num">${mm(h.c)}</span></li>`).join('')}</ul></div>`:''}`;
  } else if (sel.kind==='zone' || sel.kind==='hazard'){
    const z = sel.kind==='zone' ? S.site.zones.find(z=>z.id===sel.id) : S.site.hazards.find(h=>h.id===sel.id), R=ROLES[z.layer];
    const hitsNow = S.site.agents.map(ag => [ag, S.run.rows[ag.id][S.k].hits.find(h=>h.ref===z.id)]).filter(x=>x[1]);
    box.innerHTML = `<span class="cap">${layerNo(z.layer)} ${esc(layerName(z.layer))}</span><h2>${esc(LL(z.name))}</h2>
     <ol class="chain">
      <li><span class="cap">${L('Law','法律')}</span><p>${esc(LL(z.cite))}</p><p style="font-size:13px">${esc(LL(R.law))}</p></li>
      <li><span class="cap">${L('Geometry','几何')}</span><p>${sel.kind==='zone'?`${z.kind==='keepin'?L('Keep-in prism','限内棱柱'):L('Keep-out prism','禁入棱柱')}, z ${z.z[0]}–${z.z[1]} m, ${L('setback','退让')} ${z.d} m, ${L('band','升级带')} ${z.band} m`:`${L('Buffer from','缓冲始于')} t = ${z.t0} s, ${z.r0} m + ${z.rate} m/s, ${L('max','最大')} ${z.rmax} m, ${L('setback','退让')} ${z.d} m`}</p><p>${srcChip(z.src)} <span style="font-size:13px">${esc(LL(z.src.note))}</span></p></li>
      <li><span class="cap">${L('Deterministic rule','确定性规则')}</span><p><code>${esc(R.rule)}</code></p></li>
      <li><span class="cap">${L('As a circuit','作为电路')}</span><p>${esc(LL(R.enc))}</p></li></ol>
     <div class="sec"><span class="cap">${L('Machines checked against it now','此刻对照的机器')}</span>${hitsNow.length?`<ul class="list">${hitsNow.map(([ag,h])=>`<li data-pick="agent:${ag.id}"><span class="t">${esc(ag.id)}</span>${vChip(h.v)}<span class="s num">${mm(h.c)}</span></li>`).join('')}</ul>`:`<p class="note">${L('None in this rule\'s height band.','无机器在该规则的高度范围内。')}</p>`}</div>`;
  } else if (sel.kind==='plan'){
    const r=S.run.plan.find(x=>x.id===sel.id), za=S.site.zones.find(z=>z.id===r.a), zb=S.site.zones.find(z=>z.id===r.b);
    box.innerHTML = `<span class="cap">${L('Plan check','规划核查')}</span><h2>${esc(LL(za.name))} ↔ ${esc(LL(zb.name))}</h2>
     <div class="row" style="margin-top:10px">${vChip(r.v)}<span class="bignum">${Math.round(r.dist)} m</span></div>
     <p style="font-size:13.5px;color:var(--ash);margin:4px 0 0">${L(`Closest distance between the two zones on the plan. Required: ${r.min} m.`, `两个分区在平面上的最近距离。要求：${r.min} 米。`)}</p>
     <ol class="chain"><li><span class="cap">${L('Law','法律')}</span><p>${esc(LL(r.cite))}</p></li>
      <li><span class="cap">${L('Geometry','几何')}</span><p>${L('Two zone polygons; the measure is the shortest segment between their edges.','两个分区多边形；度量为其边界之间的最短线段。')} <span class="chip ${r.src}">${r.src==='law'?L('Law','法律'):L('Assumed','假设')}</span></p></li>
      <li><span class="cap">${L('Deterministic rule','确定性规则')}</span><p><code>d(A, B) ≥ ${r.min} m</code></p><p><code>${L('below → BLOCK · within 10 m → ESCALATE','低于 → 阻止 · 10 米以内 → 升级')}</code></p></li>
      <li><span class="cap">${L('What to do','如何处理')}</span><p>${r.v==='PASS'?L('Nothing: the plan keeps this distance.','无需处理：规划满足该距离。'):r.v==='ESCALATE'?L('Within 10 m of the limit. Confirm both edges on survey before building.','距限值不足 10 米。施工前请经测量确认两侧边界。'):L(`Move the zone edge back by at least ${Math.ceil(-r.c)} m, or obtain the written authority the regulation names.`, `将分区边界至少后退 ${Math.ceil(-r.c)} 米，或取得条例所规定的书面许可。`)}</p></li></ol>
     ${S.site.trace?`<p class="note">${esc(LL(S.site.trace))}</p>`:''}`;
  } else if (sel.kind==='egress'){
    const e=S.run.rows.egress[S.k].e;
    box.innerHTML = `<span class="cap">06 ${esc(layerName('hum'))} · 09 ${esc(layerName('hitl'))}</span><h2>${L('Egress','疏散')}</h2>
     <ol class="chain"><li><span class="cap">${L('Law','法律')}</span><p>${esc(LL(S.site.egress.cite))}</p></li>
      <li><span class="cap">${L('Geometry','几何')}</span><p>${L('Route graph from each assembly point to the exits. A route closes when a hazard buffer reaches it.','从每个集合点到出口的路线图。危险缓冲到达时该路线关闭。')}</p></li>
      <li><span class="cap">${L('Deterministic rule','确定性规则')}</span><p><code>${L('exits reachable ≥ 2 → PASS · = 1 → ESCALATE · = 0 → BLOCK','可达出口 ≥ 2 → 通过 · = 1 → 升级 · = 0 → 阻止')}</code></p></li></ol>
     <ul class="list">${e.out.map(o=>`<li><span class="t">${o.ap}</span>${vChip(o.v)}<span class="s">${o.exits.length?o.exits.join(', '):L('no exit reachable','无可达出口')}</span></li>`).join('')}</ul>
     <p class="note">${L('People are protected as zones and routes. No person is tracked.','人员以分区与路线受到保护，不追踪任何个人。')}</p>`;
  }
}

/* ───────────────────────── timeline ───────────────────────── */
const strip=$('strip');
function drawStrip(){
  const dpr=Math.min(2, window.devicePixelRatio||1), w=strip.clientWidth, h=strip.clientHeight; strip.width=w*dpr; strip.height=h*dpr;
  const c=strip.getContext('2d'); c.setTransform(dpr,0,0,dpr,0,0); c.clearRect(0,0,w,h);
  const prefix=S.tab==='threat' && !wholeThreat && (S.site.observed || S.site._imported&&!S.site._probeOnly);
  const rows=[...S.site.agents.map(a=>a.id), ...(S.site.egress?['egress']:[])], n=S.run.steps, rh=(h-6)/rows.length;
  rows.forEach((id,ri) => { const R=S.run.rows[id];
    if (prefix){
      const ag=S.site.agents.find(a=>a.id===id);
      if (!ag) return;
      const rx=ETE_AUDIT.receive(ag,S.t);
      c.fillStyle=COL.rule;
      for (const [t] of rx.track) c.fillRect(t/S.site.dt/n*w,ri*rh+2,Math.max(1,w/n),rh-2);
      c.fillStyle=COL.unk;
      for (const g of rx.gaps) c.fillRect(g.from/S.site.dt/n*w,ri*rh+2,g.silent_s/S.site.dt/n*w,rh-2);
      return;
    }
    for (let k=0;k<n;k++){ const v = id==='egress'?R[k].v:R[k].worst.v; c.fillStyle = v==='BLOCK'?COL.block:(v==='ESCALATE'?COL.esc:(v==='UNKNOWN'?COL.unk:COL.rule));
      c.fillRect(k/n*w, ri*rh+2, Math.ceil(w/n)+0.5, rh-2); } });
  const x=S.k/(n-1)*w; c.fillStyle=COL.ink; c.fillRect(Math.round(x)-1, 0, 2, h);
  document.body.classList.toggle('receiver-strip',!!prefix);
  $('rowsLbl').textContent = (prefix?L('Samples · shaded gaps · ','样本 · 阴影为空档 · '):L('Rows: ','行：')) + rows.map(r => r==='egress'?L('egress','疏散'):r).join(' · ');
}
function seek(k){ S.k=Math.max(0, Math.min(S.run.steps-1, k)); S.t=S.k*S.site.dt; $('clock').textContent=`t = ${S.t.toFixed(1)} s`; refreshLive(); }
let stripDrag=false;
strip.addEventListener('pointerdown', e => { stripDrag=true; strip.setPointerCapture(e.pointerId); seekX(e); });
strip.addEventListener('pointermove', e => { if (stripDrag) seekX(e); });
strip.addEventListener('pointerup', () => stripDrag=false);
function seekX(e){ const r=strip.getBoundingClientRect(); seek(Math.round((e.clientX-r.left)/r.width*(S.run.steps-1))); }
$('nextBlock').onclick = () => {
  if (S.tab==='threat' && S.site.id==='mine-gap'){
    if (S.playing) $('playBtn').click();
    wholeThreat=false;
    seek(MINE_STEPS.find(t=>t>S.t)??MINE_STEPS[0]);
    return;
  }
  for (let k=S.k+1;k<S.run.steps;k++){ for (const ag of S.site.agents){ if (S.run.rows[ag.id][k].worst.v==='BLOCK'){ select('agent', ag.id, true); seek(k); return; } } } toast(L('No later block in this run','本次运行之后没有阻止')); };
let lastT=0;
function tick(ts){ if (!S.playing) return; if (!lastT) lastT=ts; const dt=(ts-lastT)/1000; if (dt < S.site.dt/2 && VIEW==='comp') drawComposition(dt/(S.site.dt/2));
  if (dt >= S.site.dt/2){ lastT=ts; if (S.k>=S.run.steps-1){ S.playing=false; $('playBtn').textContent=L('Play','播放'); return; } seek(S.k+1); } requestAnimationFrame(tick); }
$('playBtn').onclick = () => { S.playing=!S.playing; $('playBtn').textContent = S.playing?L('Pause','暂停'):L('Play','播放'); if (S.playing){ if (S.k>=S.run.steps-1) seek(0); lastT=0; requestAnimationFrame(tick); } };
document.addEventListener('keydown', e => { if (e.target.closest('textarea,input,select,button,summary') || !$('roleModal').hidden) return; if (e.key==='ArrowRight') seek(S.k+1); else if (e.key==='ArrowLeft') seek(S.k-1); else if (e.key===' '){ e.preventDefault(); $('playBtn').click(); } });

/* ───────────────────────── selection and refresh ───────────────────────── */
function select(kind, id, quiet){ S.sel={kind, id}; if (!quiet) refreshLive(); }
document.addEventListener('click', e => { const el=e.target.closest('[data-pick]'); if (!el) return; e.preventDefault(); const [k,id]=el.dataset.pick.split(':'); S.sel={kind:k, id}; if (S.tab!=='verdict' && S.tab!=='evidence') showTab('verdict'); refreshLive(); });
function refreshLive(){ updateScene(); drawStrip(); if (S.tab==='threat') threatLive(); if (S.tab==='verdict') inspector(); if (S.tab==='run') paneRun(); if (S.tab==='evidence') recBox(); if (S.tab==='intent') ETE_INTENT.live(); if (S.tab==='chip') paneChip(); if (S.ltab==='layers') paneLayers(); else if(S.ltab==='site') markSel('pane-zones'); syncAssembly(); }
function markSel(p){ document.querySelectorAll('#'+p+' [data-pick]').forEach(li => li.classList.toggle('on', !!S.sel && li.dataset.pick===S.sel.kind+':'+S.sel.id)); }
function showTab(t){ S.tab=t; for (const n of ALL_TABS){ $('tab-'+n).setAttribute('aria-selected', n===t); $('pane-'+n).hidden = n!==t; }
  syncFolders(t);
  if(t==='intent' && !assembled()) setView('intent');
  const tab=$('tab-'+t), nav=tab.parentElement;
  if (tab.offsetLeft<nav.scrollLeft || tab.offsetLeft+tab.offsetWidth>nav.scrollLeft+nav.clientWidth) nav.scrollLeft=tab.offsetLeft-10;
  document.body.classList.toggle('reviewing-threat',t==='threat');
  $('nextBlock').textContent=t==='threat' && S.site.id==='mine-gap'?L('Next event','下一事件'):L('Next block','下一次阻止');
  drawStrip();
  ({site:paneSite, threat:threatPane, verdict:inspector, run:paneRun, impact:paneImpact, chip:paneChip, evidence:paneEvidence, intent:()=>ETE_INTENT.pane(), contest:paneContest, pilot:panePilot, test:()=>paneTest(), learn:()=>paneLearn(), review:()=>paneReview(), field:()=>paneField(), assets:()=>paneAssets(), model:()=>paneModel(), route:()=>paneRoute(), habitat:()=>paneHabitat()})[t](); syncAssembly(); }
function showLeft(t){ S.ltab=t; for (const n of ['safety','layers','site']){ $('ltab-'+n).setAttribute('aria-selected', n===t); $('pane-'+(n==='site'?'zones':n)).hidden = n!==t; }
  ({safety:paneSafety,layers:paneLayers, site:paneZones})[t](); }
for (const n of ALL_TABS) $('tab-'+n).onclick = () => showTab(n);
for (const n of ['safety','layers','site']) $('ltab-'+n).onclick = () => showLeft(n);
for (const id of ['optSetback','optEgress','optField','optInfra','optCalc']) $(id).onchange = updateScene;
$('optTop').onchange = render;

async function loadSite(site){
  wholeThreat=false;
  S.site = prepare(site); S.run = runSite(S.site); S.sel = {kind:'agent', id:S.site.agents[0].id}; S.ev=null; S.us=null; S.playing=false; $('playBtn').textContent=L('Play','播放');
  // open on the first moment that needs attention, so the view starts in a working state
  let k0 = 0, found = false; for (const want of ['BLOCK','UNKNOWN']){ outer: for (let k=0;k<S.run.steps;k++) for (const ag of S.site.agents) if (S.run.rows[ag.id][k].worst.v===want){ k0=k; S.sel={kind:'agent', id:ag.id}; found=true; break outer; } if (found) break; }
  if (!fullMachines()) S.sel = defaultSel();
  if (S.tab==='threat' && site.id==='mine-gap') k0=50;
  if (S.tab==='threat') $('pane-threat').replaceChildren();
  COMP.forms=null; S.packHash=null;
  buildScene(); seek(k0); applyRole(); showTab(S.tab); showLeft(S.ltab);
  $('srcChip').textContent = site._imported ? L('Your data · this browser only','您的数据 · 仅本浏览器') : site.id==='mine-gap' ? L('Synthetic mine','合成矿区') : site.trace ? L('Traced from your masterplan','取自您的总体规划') : L('Illustrative geometry','示意几何');
  const run=S.run;
  setTimeout(async () => {
    if (run!==S.run) return;
    const hash=await rulePackHash();
    if (run!==S.run) return;
    S.packHash=hash;
    await buildEvidence();
    if (run!==S.run) return;
    syncAssembly();
    if (S.tab==='evidence') paneEvidence();
    if (S.tab==='assets') paneAssets();
    if (S.tab==='model') paneModel();
    await buildFormLog();
    if (run!==S.run) return;
    drawComposition();
    S.us=benchKernel(site);
    if (S.tab==='run') paneRun();
    if ($('formRoot') && COMP.forms) $('formRoot').textContent=COMP.forms.root;
  }, 30);
}
function fillSites(){ const cur=S.site?S.site.id:SITES[0].id; $('sitePills').innerHTML = `<select class="site-sel" id="siteSel" aria-label="${L('Site','场地')}">${SITES.map(s => `<option value="${s.id}"${s.id===cur?' selected':''}>${esc(LL(s.name))}</option>`).join('')}</select>`; }
$('sitePills').addEventListener('change', e => { if (e.target.id!=='siteSel') return; loadSite(SITES.find(s => s.id===e.target.value)).then(fillSites); });

/* ───────────────────────── import ───────────────────────── */
let PENDING = {geo:null, csv:null};
function wireImport(){
  const d=$('drop'), fi=$('fileIn'); if ($('impCrs')) $('impCrs').onchange = () => { $('impEpsg').hidden = $('impCrs').value!=='epsg'; };
  ['dragenter','dragover'].forEach(ev => d.addEventListener(ev, e => { e.preventDefault(); d.classList.add('over'); }));
  ['dragleave','drop'].forEach(ev => d.addEventListener(ev, e => { e.preventDefault(); d.classList.remove('over'); }));
  d.addEventListener('drop', e => readFiles(e.dataTransfer.files)); fi.onchange = () => readFiles(fi.files);
  $('tplGeo').onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify(TPL_GEO,null,1)); toast(L('Template copied','模板已复制')); } catch(e){ toast(L('Copy is not available here','此处无法复制')); } };
  $('tplCsv').onclick = async () => { try { await navigator.clipboard.writeText(TPL_CSV); toast(L('Template copied','模板已复制')); } catch(e){ toast(L('Copy is not available here','此处无法复制')); } };
}
async function readFiles(files){
  const msg=$('importMsg'); const notes=[];
  for (const f of files){ const txt = await f.text();
    if (/^image\//.test(f.type)){ readImage(f); continue; }
    if (/\.csv$/i.test(f.name)) PENDING.csv = txt; else { try { PENDING.geo = JSON.parse(txt); } catch(e){ notes.push(L(`${f.name} is not valid JSON.`, `${f.name} 不是有效的 JSON。`)); } } }
  if (![...files].some(f=>!/^image\//.test(f.type))) return;
  if (!PENDING.geo){ msg.innerHTML = `<p class="bad">${esc(notes.join(' ') || L('Add a GeoJSON of zones to build a site.','请加入分区 GeoJSON 以生成场地。'))}</p>`; return; }
  try { const sel=$('impCrs'), crsOpt = !sel ? 'auto' : sel.value==='epsg' ? ($('impEpsg').value.trim()||'auto') : sel.value; const site = siteFromImport(PENDING.geo, PENDING.csv, crsOpt); SITES.push(site); await loadSite(site); fillSites();
    toast(L(`Loaded ${site.zones.length} zones and ${site.agents.length} machines`, `已载入 ${site.zones.length} 个分区与 ${site.agents.length} 台机器`)); }
  catch(e){ msg.innerHTML = `<p class="bad">${esc(e.message)}</p>`; }
}
function situations(){
  const s=S.site, out=[];
  for (const r of S.run.plan) if (r.v!=='PASS') out.push({title:`${refName(r.a)} ${L('is','距')} ${Math.round(r.dist)} m ${L('from','')} ${refName(r.b)}`, sub:`${L('Needs','要求')} ${r.min} m · ${LL(r.cite).split(':')[0].split('：')[0]}`, v:r.v, k:S.k, pick:['plan', r.id]});
  for (const ag of s.agents){ const rows=S.run.rows[ag.id]; let k=rows.findIndex(r=>r.worst.v==='BLOCK'); if (k<0) k=rows.findIndex(r=>r.worst.v==='ESCALATE');
    if (k>=0){ const w=rows[k].worst, fm=fullMachines(); out.push({title:`${fm?ag.id:L('A machine','一台机器')} ${L('reaches','到达')} ${refName(w.ref)}`, sub:`t = ${fmtT(rows[k].t)} · ${mm(w.c)}`, v:w.v, k, pick: fm?['agent', ag.id]:[s.hazards.some(h=>h.id===w.ref)?'hazard':'zone', w.ref]}); } }
  for (const ag of s.agents){ const rows=S.run.rows[ag.id], k=rows.findIndex(r=>r.worst.v==='UNKNOWN'); if (k<0) continue; const g=rows[k].worst.gap, fm=fullMachines();
    out.push({title:`${fm?ag.id:L('A machine','一台机器')} ${g&&g.stopped_by.length?L('reported a switch-off before going silent','上报关闭传感器后停止上报'):L('went silent','停止上报')}`,
      sub:g?`${fmtT(g.from)} → ${fmtT(g.to)} · ${g.silent_s} s${g.action?' · '+g.action:''}`:L('a value could not be evaluated','有值无法评估'), v:'UNKNOWN', k, pick:['agent', ag.id]}); }
  for (const h of s.hazards){ out.push({title:LL(h.name), sub:`t = ${fmtT(h.t0)} · ${h.rate} m/s`, v:'ESCALATE', k:Math.round(h.t0/s.dt)+2, pick:['hazard', h.id]}); }
  if (s.egress){ const k=S.run.rows.egress.findIndex(r=>r.v!=='PASS'); if (k>=0) out.push({title:L('Escape routes reduced','疏散路线减少'), sub:`t = ${fmtT(S.run.rows.egress[k].t)}`, v:S.run.rows.egress[k].v, k, pick:['egress','x']}); }
  return out; }
document.addEventListener('click', e => { const el=e.target.closest('[data-sit]'); if (!el) return; const x=situations()[+el.dataset.sit]; if (!x) return;
  S.sel={kind:x.pick[0], id:x.pick[1]}; seek(x.k); showTab('verdict'); });

/* ───────────────────────── chip: where the rule runs, and the protocol around it ───────────────────────── */
const CHIP_OF = {org:'P-07 Polis', eng:'K-02 Kinesis', elec:'P-07 Polis', carbon:'A-08 Aeon', sov:'H-06 Harbour', hum:'V-04 Veil', net:'V-04 Veil', bots:'K-02 Kinesis', hitl:'K-02 Kinesis', mine:'K-02 Kinesis'};
const ON_MACHINE = {robot:'K-02 Kinesis', agv:'K-02 Kinesis', truck:'K-02 Kinesis', drone:'H-06 Harbour', rover:'S-05 Selene', boat:'K-02 Kinesis', vessel:'K-02 Kinesis'};
function paneChip(){
  const s=S.site, ag = S.sel && S.sel.kind==='agent' ? s.agents.find(a=>a.id===S.sel.id) : s.agents[0];
  const steps = [
   [L('Sense','感知'), L(`The machine's own localisation publishes its pose, for example a ROS 2 pose topic. Nothing else is read.`,'机器自身的定位发布位姿，例如 ROS 2 的位姿话题。不读取其他数据。'), 'geometry_msgs/PoseStamped'],
   [L('Load','加载'), L('At start-up the chip loads the signed rule pack for this site and checks its hash and signature. An unsigned or changed pack is refused.','启动时芯片加载本场地的签名规则包，并核验其哈希与签名。未签名或被改动的规则包会被拒绝。'), `ete.rulepack.v0 · sha256 ${(S.packHash||'').slice(0,16)}…`],
   [L('Decide','判定'), L('For each pose, the kernel computes the clearance to every rule that applies and returns PASS, ESCALATE or BLOCK. Measured in emulation: about 3.3 instructions per pose for a four-edge zone with 512-bit RISC-V vectors.','每个位姿，内核计算到每条适用规则的净空，并返回通过、升级或阻止。模拟器实测：512 位 RISC-V 向量下，四边形分区每个位姿约 3.3 条指令。'), 'verdict ∈ {PASS, ESCALATE, BLOCK} · clearance_mm'],
   [L('Act','执行'), L('PASS continues. ESCALATE slows the machine and asks a named supervisor. BLOCK stops it before the line. The machine\'s certified emergency stop always stays in charge.','通过则继续。升级则减速并请求指定监督者。阻止则在边界前停下。机器经认证的紧急停止始终优先。'), 'stop | slow | continue → motion controller'],
   [L('Record','记录'), L('Each verdict becomes a salted SHA-256 commitment; commitments form a Merkle tree whose root is signed on the device. Positions stay on the device.','每个判定成为一个加盐 SHA-256 承诺；承诺构成默克尔树，其根在设备上签名。位置留在设备上。'), 'ete.evidence.v0 · Merkle root · signature'],
   [L('Anchor','锚定'), L('When the site gateway is online, only the 32-byte root is sent to an independent timestamping service, so a reviewer can trust when it existed.','当场地网关联网时，只把 32 字节的根发送给独立的时间戳服务，审查者因此可以确认其存在时间。'), 'root (32 bytes) → timestamp proof'],
   [L('Review','审查'), L('A reviewer checks any single record with its salt, its Merkle path and the signed root, without seeing the site plan.','审查者用盐值、默克尔路径与签名的根核验任意一条记录，无需看到场地平面。'), L('Evidence tab → check one record','证据标签 → 核验单条记录')]];
  const layers=[...new Set(s.zones.map(z=>z.layer))];
  $('pane-chip').innerHTML = `<h2>${L('Where the chip sits','芯片的位置')}</h2>
   <p>${L('Between the machine\'s sensors and its motion controller. It reads one thing, the pose, and writes two: a command and a record.','位于机器传感器与运动控制器之间。它只读取一样东西：位姿；只写出两样：指令与记录。')}</p>
   <ol class="chain">${steps.map(([h,p,code],i)=>`<li><span class="cap">${String(i+1).padStart(2,'0')} · ${h}</span><p>${p}</p><code>${esc(code)}</code></li>`).join('')}</ol>
   <div class="sec"><span class="cap">${L('On this machine','在这台机器上')}</span>
    <div class="note"><b style="color:#141418">${esc(ag.id)}</b> · ${esc(typeName(ag.type))} · ${L('runs','运行')} ÉTÈ ${ON_MACHINE[ag.type]||'K-02 Kinesis'} ${L('on N-01 Nomos','基于 N-01 Nomos')}</div></div>
   <div class="sec"><span class="cap">${L('Which chip carries which layer here','本场地各层面由哪颗芯片承载')}</span>
    <ul class="list">${layers.map(k=>`<li data-layer-go="${k}"><span class="t">${layerNo(k)} ${esc(layerName(k))}</span><span class="chip">${CHIP_OF[k]}</span><span class="s">${s.zones.filter(z=>z.layer===k).map(z=>esc(LL(z.name))).join(' · ')}</span></li>`).join('')}</ul></div>
   <p class="note">${L('Today each chip is a software module that runs on the machine\'s own computer or a RISC-V edge board. Dedicated silicon is on the roadmap. The rule pack and the record are the same in both.','目前每颗芯片都是软件模块，运行在机器自带的计算机或 RISC-V 边缘板上。专用芯片在路线图中。两者使用同样的规则包与记录。')}</p>`;
}

/* ───────────────────────── testfield: change the parameters, rerun the kernel, reseal the record ─────────────────────────
   Not a node editor. A few structured controls over the rule pack; every change yields a new rule-pack hash,
   a rerun of the deterministic kernel, a new evidence root, and a comparison against the site as published. */
const TF = {base:null, baseStats:null, basePack:null, p:null, busy:false};
const TF_DEF = () => ({setback:1, band:1, spread:1, off:[]});
TF.p = TF_DEF();
function tfStats(site, run){
  let blk=0, esc=0, first=null, eg=0;
  for (let k=0;k<run.steps;k++){ let w='PASS';
    for (const ag of site.agents){ const v=run.rows[ag.id][k].worst.v; if (RANK[v]>RANK[w]) w=v; }
    if (w==='BLOCK'){ blk++; if (first==null) first=k*site.dt; } else if (w==='ESCALATE') esc++;
    if (run.rows.egress[k].v!=='PASS') eg++; }
  return {blk, esc, first, eg, plan: run.plan.filter(r=>r.v==='BLOCK').length, planEsc: run.plan.filter(r=>r.v==='ESCALATE').length, steps:run.steps};
}
function tfVariant(raw, p){
  const s = JSON.parse(JSON.stringify(raw, (k,v) => k==='_poly' ? undefined : v));
  s.zones = s.zones.filter(z => !p.off.includes(z.layer));
  for (const z of s.zones){ z.d = +(z.d*p.setback).toFixed(2); z.band = +(z.band*p.band).toFixed(2); }
  s.hazards = s.hazards.filter(h => !p.off.includes(h.layer));
  for (const h of s.hazards){ h.rate = +(h.rate*p.spread).toFixed(4); h.d = +(h.d*p.setback).toFixed(2); }
  const ids = new Set(s.zones.map(z=>z.id));
  s.plan = (s.plan||[]).filter(r => ids.has(r.a) && ids.has(r.b)).map(r => ({...r, min:+(r.min*p.setback).toFixed(1)}));
  s._tf = {...p, off:[...p.off]}; return s;
}
const tfIsBase = p => p.setback===1 && p.band===1 && p.spread===1 && !p.off.length;
const _loadSiteBase = loadSite;
loadSite = async function(site){
  if (!site._tf){ TF.base=site; TF.p=TF_DEF(); TF.baseStats=null; TF.basePack=null; }
  await _loadSiteBase(site);
  SIG.probe=null; SIG.cache={}; SIG.hash={}; SIG.stat=null;
  if (!site._tf){ TF.baseStats = tfStats(S.site, S.run); setTimeout(async () => { TF.basePack = await rulePackHash(); if (S.tab==='test') paneTest(); }, 60); }
  if (S.tab==='test') paneTest();
};
async function tfApply(){
  if (!TF.base || TF.busy) return; TF.busy=true; const k=S.k, tab=S.tab;
  const site = tfIsBase(TF.p) ? TF.base : tfVariant(TF.base, TF.p);
  if (site._tf){ site.id = TF.base.id; site.name = TF.base.name; }
  SIG.cache={}; SIG.hash={}; SIG.stat=null;
  await _loadSiteBase(site); seek(Math.min(k, S.run.steps-1)); showTab(tab); TF.busy=false; paneTest();
  if (VIEW==='sig') drawSignature();
}
function paneTest(){
  const el=$('pane-test'); if (!el || !S.site || !TF.base) return; const p=TF.p, b=TF.baseStats, v=tfStats(S.site, S.run);
  const layers=[...new Set(TF.base.zones.map(z=>z.layer).concat(TF.base.hazards.map(h=>h.layer)))];
  const slider=(id,lab,min,max,step,val)=>`<label class="tf-row"><span>${lab}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"><b class="num" id="${id}V">× ${(+val).toFixed(2)}</b></label>`;
  const row=(lab,a,c)=>`<tr><td>${lab}</td><td class="num">${a}</td><td class="num ${a!==c?'chg':''}">${c}</td></tr>`;
  const ft=x=>x==null?'—':x.toFixed(1)+' s';
  el.innerHTML = `<h2>${L('Testfield','测试场')}</h2>
   <p class="note">${L('Change the rule pack, not the drawing. The kernel reruns on every change and the record is sealed again, so each variant carries its own hashes.','改变规则包，而非图纸。每次改动内核都会重新运行，记录重新封存，因此每个变体都有自己的哈希。')}</p>
   <div class="cgroup">
    ${slider('tfSet', L('All setbacks and plan distances','全部退距与规划间距'), 0.5, 2, 0.05, p.setback)}
    ${slider('tfBand', L('Escalation bands','升级带'), 0.5, 3, 0.1, p.band)}
    ${slider('tfSpr', L('Hazard spread rate','危险扩散速率'), 0.25, 3, 0.05, p.spread)}
   </div>
   <span class="cap">${L('Layers in force','生效层面')}</span>
   <div class="tf-chips">${layers.map(k=>`<button type="button" class="pill ${p.off.includes(k)?'':'on'}" data-tfl="${k}">${layerNo(k)} ${esc(layerName(k))}</button>`).join('')}</div>
   <table class="tf-tab"><thead><tr><th></th><th>${L('Published','已发布')}</th><th>${L('This variant','本变体')}</th></tr></thead><tbody>
    ${b?row(L('Moments with a block','阻断时刻'), b.blk, v.blk)+row(L('Moments escalated','升级时刻'), b.esc, v.esc)+row(L('First block','首次阻断'), ft(b.first), ft(v.first))+row(L('Plan breaches','规划违规'), b.plan, v.plan)+row(L('Plan escalations','规划升级'), b.planEsc, v.planEsc)+row(L('Egress constrained','疏散受限'), b.eg, v.eg):''}
   </tbody></table>
   <dl class="kv">
    <dt>${L('Rule pack','规则包')}</dt><dd class="num" id="tfPack">…</dd>
    <dt>${L('Published pack','已发布规则包')}</dt><dd class="num">${TF.basePack?TF.basePack.slice(0,16)+'…':'…'}</dd>
    <dt>${L('Evidence root','证据根')}</dt><dd class="num">${S.ev?S.ev.root.slice(0,16)+'…':L('sealing…','封存中…')}</dd>
    <dt>${L('Signature now','当前号差')}</dt><dd class="num">${SIG.hash[S.site.id+':'+S.k]?SIG.hash[S.site.id+':'+S.k].slice(0,16)+'…':'—'}</dd></dl>
   <div class="row-b"><button type="button" class="btn" id="tfReset">${L('Back to published','恢复已发布')}</button>
    <button type="button" class="btn solid" id="tfRec">${L('Save variant record','保存变体记录')}</button></div>
   <h3>${L('Bring geometry from your tools','从您的工具带入几何')}</h3>
   <p class="note">${L('Rhino and Grasshopper, QGIS or any GIS stay where the form is made. Export GeoJSON with the rule properties and drop it in the Site tab. The studio is the governance compiler downstream.','Rhino 与 Grasshopper、QGIS 或任何 GIS 仍是生成形体之处。导出带规则属性的 GeoJSON，拖入“场地”标签。本工作室位于下游，作为治理编译器。')}</p>
   <div class="row-b"><button type="button" class="btn" id="tfGh">${L('Grasshopper exporter (.py)','Grasshopper 导出器 (.py)')}</button>
    <button type="button" class="btn" id="tfGeo">${L('This variant as GeoJSON','本变体导出为 GeoJSON')}</button></div>`;
  const wire=(id,key)=>{ const i=$(id); i.oninput=()=>{ $(id+'V').textContent='× '+(+i.value).toFixed(2); }; i.onchange=()=>{ TF.p[key]=+i.value; tfApply(); }; };
  wire('tfSet','setback'); wire('tfBand','band'); wire('tfSpr','spread');
  el.querySelectorAll('[data-tfl]').forEach(bn => bn.onclick = () => { const k=bn.dataset.tfl; TF.p.off = TF.p.off.includes(k) ? TF.p.off.filter(x=>x!==k) : [...TF.p.off, k]; tfApply(); });
  $('tfReset').onclick = () => { TF.p=TF_DEF(); tfApply(); };
  $('tfRec').onclick = async () => save(`ete-variant-${S.site.id}.json`, JSON.stringify({kind:'ete.testfield.variant.v0', site:S.site.id, params:TF.p,
     published_rule_pack:TF.basePack, variant_rule_pack:await rulePackHash(), evidence_root:S.ev?S.ev.root:null, form_root:COMP.forms?COMP.forms.root:null,
     published:TF.baseStats, variant:tfStats(S.site,S.run), note:'Variant of the published rule pack. Verdicts come from the deterministic kernel.'}, null, 1));
  $('tfGh').onclick = () => save('ete_grasshopper_export.py', GH_EXPORTER);
  $('tfGeo').onclick = () => save(`ete-${S.site.id}-rules.geojson`, JSON.stringify(siteToGeo(S.site), null, 1));
  rulePackHash().then(h => { const d=$('tfPack'); if (d) d.textContent = h.slice(0,16)+'…'; });
}
function siteToGeo(s){
  return {type:'FeatureCollection', crs_note:'local metric frame of the site, metres', features: s.zones.map(z => ({type:'Feature',
    properties:{name:LL(z.name), layer:z.layer, kind:z.kind, setback_m:z.d, band_m:z.band, z0:z.z[0], z1:z.z[1], applies:z.applies, cite:z.cite[0], source:z.src?z.src.kind:'assumed'},
    geometry:{type:'Polygon', coordinates:[[...z._poly, z._poly[0]].map(p=>[+p[0].toFixed(2), +p[1].toFixed(2)])]}}))};
}
const GH_EXPORTER = `# ÉTÈ Spatial · Grasshopper (GHPython) exporter → GeoJSON for Coupling Space Studio
# Inputs (set type hints in the GHPython component):
#   curves  : list of closed planar curves (Rhino units = metres)
#   names   : list of str      layers : list of str (org, eng, elec, carbon, sov, hum, net, bots, hitl, mine)
#   kinds   : list of str (keepout | keepin)      setbacks : list of float (m)    bands : list of float (m)
#   z0, z1  : list of float (m)                   cites    : list of str          sources : list of str (law | site | assumed)
#   path    : str, file to write                  run      : bool
# Missing list items fall back to the first item, then to defaults.
import json, Rhino
def pick(lst, i, d):
    try:
        return lst[i] if lst and i < len(lst) and lst[i] is not None else (lst[0] if lst else d)
    except Exception:
        return d
feats = []
for i, crv in enumerate(curves or []):
    ok, pl = crv.TryGetPolyline()
    if not ok:
        ok, pl = crv.ToPolyline(0.05, 0.05, 0.5, 0).TryGetPolyline()
    pts = [[round(p.X, 3), round(p.Y, 3)] for p in pl]
    if pts[0] != pts[-1]:
        pts.append(pts[0])
    props = {"name": pick(names, i, "Zone %d" % (i+1)), "layer": pick(layers, i, "org"), "kind": pick(kinds, i, "keepout"),
             "setback_m": float(pick(setbacks, i, 0)), "band_m": float(pick(bands, i, 2)),
             "z0": float(pick(z0, i, 0)), "z1": float(pick(z1, i, 20)),
             "cite": pick(cites, i, "Citation not given"), "source": pick(sources, i, "assumed")}
    feats.append({"type": "Feature", "properties": props, "geometry": {"type": "Polygon", "coordinates": [pts]}})
gj = {"type": "FeatureCollection", "features": feats}
out = json.dumps(gj, indent=1)
if run and path:
    with open(path, "w") as f:
        f.write(out)
a = out
`;

/* ───────────────────────── Principles: the mathematics, step by step, each computed on the run in front of you ─────────────────────────
   Invariant Geometric Capture & Cryptographic Audit Tensor. Every card states one idea, the formula, and a live result. */
const LEARN = {res:{}};
const minC = r => r.hits.length ? Math.min(...r.hits.map(h=>h.c)) : Infinity;
/* quaternions: q = (w, x, y, z); rotation of v is q v q*. Products do not commute. */
const qmul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3], a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2], a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1], a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
const qaxis=(ax,ang)=>{ const s=Math.sin(ang/2), n=Math.hypot(...ax); return [Math.cos(ang/2), ax[0]/n*s, ax[1]/n*s, ax[2]/n*s]; };
const qrot=(q,v)=>{ const p=qmul(qmul(q,[0,...v]),[q[0],-q[1],-q[2],-q[3]]); return [p[1],p[2],p[3]]; };
/* move a whole site by one rigid motion: a turn about the vertical (gravity fixes the vertical) and a slide */
function moveSite(site, q, tx, ty){
  const M=([x,y])=>{ const v=qrot(q,[x,y,0]); return [v[0]+tx, v[1]+ty]; };
  const s=JSON.parse(JSON.stringify(site,(k,v)=>k==='_poly'?undefined:v));
  s.zones.forEach((z,i)=>{ z.shape={t:'poly', pts:site.zones[i]._poly.map(M)}; });
  s.hazards.forEach(h=>{ h.c=M(h.c); });
  s.agents.forEach(a=>{ a.track=a.track.map(p=>{ const m=M([p[1],p[2]]); return [p[0],m[0],m[1],...p.slice(3)]; }); });
  if (s.egress) s.egress.nodes.forEach(n=>{ const m=M([n.x,n.y]); n.x=m[0]; n.y=m[1]; });
  return prepare(s);
}
async function verdictHash(site, run){ const parts=[]; for (const ag of site.agents) for (const r of run.rows[ag.id]) parts.push(ag.id+':'+r.worst.v+':'+Math.round(minC(r)*1000));
  return hex(await sha(enc.encode(parts.join('|')))); }
/* certified sampling: the clearance field changes no faster than distance (1-Lipschitz), so between two samples
   the clearance is at least (c₀ + c₁ − L − growth)/2. Where that bound is not enough, halve the step (a geometric progression). */
function certify(site, run){
  let intervals=0, direct=0, refined=0, evals=0, hidden=0, depthMax=0;
  const grow=Math.max(0,...site.hazards.map(h=>h.rate||0));
  const cAt=(ag,t)=>{ const p=poseAt(ag,t); evals++; const h=evalPose(site,ag,p[1],p[2],p[3]||0,t); return {c:h.length?Math.min(...h.map(x=>x.c)):Infinity, p}; };
  const ok=(a,b,dt)=>{ const L=Math.hypot(b.p[1]-a.p[1],b.p[2]-a.p[2],(b.p[3]||0)-(a.p[3]||0)); return (Math.min(a.c,1e6)+Math.min(b.c,1e6)-L-grow*dt)/2>=0; };
  function rec(ag,t0,a,t1,b,depth){ depthMax=Math.max(depthMax,depth); if (ok(a,b,t1-t0)) return true; if (depth>=10){ return false; }
    const tm=(t0+t1)/2, m=cAt(ag,tm); if (m.c<0){ hidden++; return false; } return rec(ag,t0,a,tm,m,depth+1) && rec(ag,tm,m,t1,b,depth+1); }
  for (const ag of site.agents){ const rows=run.rows[ag.id];
    for (let k=0;k+1<rows.length;k++){ const a={c:minC(rows[k]),p:rows[k].pose}, b={c:minC(rows[k+1]),p:rows[k+1].pose};
      if (a.c<0||b.c<0) continue; intervals++; const dt=rows[k+1].t-rows[k].t;
      if (ok(a,b,dt)){ direct++; continue; } refined++; rec(ag,rows[k].t,a,rows[k+1].t,b,1); } }
  return {intervals, direct, refined, evals, hidden, depthMax};
}
function gradAt(ag, t){ const p=poseAt(ag,t), h=1e-3; const f=(x,y)=>{ const H=evalPose(S.site,ag,x,y,p[3]||0,t); return H.length?Math.min(...H.map(q=>q.c)):NaN; };
  const gx=(f(p[1]+h,p[2])-f(p[1]-h,p[2]))/(2*h), gy=(f(p[1],p[2]+h)-f(p[1],p[2]-h))/(2*h); return {gx,gy,n:Math.hypot(gx,gy),c:f(p[1],p[2])}; }

const STEPS = [
 {id:'collide', t:['Collide','碰撞'], k:['Crisis first','危机优先'],
  p:['Perception is not the first layer. The first layer is the collision: the moment two things, or a thing and a rule, meet. Everything else is read back from there.','感知不是第一层。第一层是碰撞：两个事物、或事物与规则相遇的那一刻。其余一切都从那里回读。'],
  f:'first k : min_i φᵢ(x_k) < 0',
  run:()=>{ for (let k=0;k<S.run.steps;k++) for (const ag of S.site.agents) if (S.run.rows[ag.id][k].worst.v==='BLOCK') return {k,ag:ag.id,ref:S.run.rows[ag.id][k].worst.ref,c:S.run.rows[ag.id][k].worst.c}; return null; },
  show:r=>r?L(`First collision at t = ${(r.k*S.site.dt).toFixed(1)} s: ${r.ag} against ${refName(r.ref)}, ${(r.c*1000).toFixed(0)} mm.`,`首次碰撞于 t = ${(r.k*S.site.dt).toFixed(1)} 秒：${r.ag} 对 ${refName(r.ref)}，${(r.c*1000).toFixed(0)} 毫米。`):L('No collision in this run.','本次运行没有碰撞。'),
  go:r=>{ if (r){ setView('comp'); select('agent', r.ag, true); seek(r.k); } }},
 {id:'move', t:['Rotate and slide','旋转与滑动'], k:['Invariant geometry','不变几何'],
  p:['The basic moves that cause change are rotating and sliding. Turn the whole site and slide it, and every verdict must stay the same: that is what invariant means. Rotations in 3D do not commute, and neither do the quaternions that encode them, so the order of moves is part of the record.','引起变化的基本动作是旋转与滑动。将整个场地旋转并平移，每一个判定都必须保持不变：这就是“不变”。三维旋转不可交换，编码它们的四元数也不可交换，因此动作的顺序是记录的一部分。'],
  f:'v(g·x) = v(x)  for g ∈ SE(3) · q₁q₂ ≠ q₂q₁',
  run:async()=>{ const q=qaxis([0,0,1],0.7317), s2=moveSite(S.site,q,812.4,-305.9), r2=runSite(s2);
    let maxd=0, diff=0; for (const ag of S.site.agents) S.run.rows[ag.id].forEach((r,k)=>{ const r2k=r2.rows[ag.id][k]; if (r.worst.v!==r2k.worst.v) diff++; const a=minC(r), b=minC(r2k); if (isFinite(a)&&isFinite(b)) maxd=Math.max(maxd,Math.abs(a-b)); });
    const A=qaxis([1,0,0],Math.PI/2), B=qaxis([0,0,1],Math.PI/2), v=[1,0,0], ab=qrot(qmul(A,B),v), ba=qrot(qmul(B,A),v);
    return {diff, maxd, n:S.site.agents.length*S.run.steps, ab, ba}; },
  show:r=>L(`Turned 41.9° and slid 868 m: ${r.diff} of ${r.n} verdicts changed; largest clearance difference ${(r.maxd*1000).toExponential(1)} mm. Quarter turn about x then z sends (1,0,0) to (${r.ab.map(v=>v.toFixed(0)).join(',')}); z then x sends it to (${r.ba.map(v=>v.toFixed(0)).join(',')}).`,
                     `旋转 41.9° 并平移 868 米：${r.n} 个判定中有 ${r.diff} 个改变；最大净距差 ${(r.maxd*1000).toExponential(1)} 毫米。先绕 x 后绕 z 转四分之一圈，(1,0,0) 变为 (${r.ab.map(v=>v.toFixed(0)).join(',')})；先 z 后 x 则为 (${r.ba.map(v=>v.toFixed(0)).join(',')})。`)},
 {id:'measure', t:['Measure','度量'], k:['Inner product, Hilbert space','内积，希尔伯特空间'],
  p:['A whole run is one vector: the clearance of every machine at every moment. Polynomials, signals and runs all live in vector spaces; give one an inner product and make it complete, and it is a Hilbert space. There, lawful runs form a set, and the distance from a run to that set is a single number: how far it is from the law.','一次完整运行就是一个向量：每台机器在每一时刻的净距。多项式、信号与运行都存在于向量空间中；赋予内积并使之完备，便是希尔伯特空间。在其中，合法运行构成一个集合，一次运行到该集合的距离是一个数：它离法律有多远。'],
  f:'d(c, lawful) = ‖min(c, 0)‖₂ = ( Σ_k min(c_k,0)² Δt )^½',
  run:()=>{ const out=[]; for (const ag of S.site.agents){ let s=0; for (const r of S.run.rows[ag.id]){ const c=minC(r); if (c<0) s+=c*c*S.site.dt; } out.push([ag.id,Math.sqrt(s)]); } return out.sort((a,b)=>b[1]-a[1]); },
  show:r=>r.map(([id,d])=>`${id}: ${d.toFixed(2)} m·s^½`).join(' · ')+L(' (0 means the run is already lawful)',' （0 表示该运行已合法）')},
 {id:'continue', t:['Continue','延拓'], k:['One and only','唯一'],
  p:['A function known on a small region is fixed wherever it extends: its analytic continuation is one and only. What matters is not that the kernel is deterministic, but what makes it so: a fixed rule pack, fixed inputs and a fixed rule. Run it twice and compare.','一个函数在小区域上已知，便在其延拓之处处处确定：解析延拓唯一。重要的不是内核确定，而是使它确定的条件：固定的规则包、固定的输入与固定的规则。运行两次并比较。'],
  f:'H(rule pack, inputs) → H(verdicts), identical on every run',
  run:async()=>{ const a=await verdictHash(S.site,S.run), b=await verdictHash(S.site,runSite(S.site)), p=await rulePackHash(); return {a,b,p}; },
  show:r=>L(`Rule pack ${r.p.slice(0,10)}… · run 1 ${r.a.slice(0,10)}… · run 2 ${r.b.slice(0,10)}… · ${r.a===r.b?'identical':'different'}. The evidence salts are random on purpose, so positions stay private; the verdicts underneath are the same.`,
                     `规则包 ${r.p.slice(0,10)}… · 第一次 ${r.a.slice(0,10)}… · 第二次 ${r.b.slice(0,10)}… · ${r.a===r.b?'完全相同':'不同'}。证据中的盐有意随机以保护位置隐私；其下的判定完全相同。`)},
 {id:'couple', t:['Couple','耦合'], k:['Dual coordination','双重协调'],
  p:['A complex number holds two coordinates in one value, and a complex function maps one plane to another. Here the two planes are input space, what a machine senses, and output space, what it does. The tensor field couples them; its sign tells where rules pull, where they push, and where a trade-off sits.','复数在一个值中包含两个坐标，复函数把一个平面映射到另一个平面。这里两个平面是输入空间（机器所感知）与输出空间（机器所执行）。张量场将二者耦合；其符号指示规则在哪里拉、在哪里推、取舍在哪里。'],
  f:'M = Σ s w uuᵀ/(φ²+ε) · signature (+,+), (+,−), (−,−)',
  run:()=>{ const G=sigGrid(S.k), n=G.cells.length, pc=k=>Math.round(100*(G.cnt[k]||0)/n); return {sad:pc('+-'),open:pc('++')+pc('+0'),res:pc('--')+pc('-0'),inn:pc('in')}; },
  show:r=>L(`At this moment: saddle ${r.sad}%, open ${r.open}%, restricted ${r.res}%, inside a rule ${r.inn}%.`,`此刻：鞍点 ${r.sad}%，开放 ${r.open}%，受限 ${r.res}%，规则内部 ${r.inn}%。`),
  go:()=>setView('sig')},
 {id:'sample', t:['Sample','采样'], k:['Geometric progression','等比数列'],
  p:['An arithmetic progression adds the same step; a geometric progression multiplies by the same ratio. The kernel samples time in even steps, then proves the gaps: clearance cannot change faster than distance, so between two samples it is bounded below. Where the bound is not enough, the step is halved again and again, a geometric progression, until every gap is certified.','等差数列每次加同一步长；等比数列每次乘同一比值。内核以等间隔采样时间，再证明间隙：净距的变化不会快于距离，因此两次采样之间有下界。下界不足之处，步长一再减半（等比数列），直到每个间隙都被证明。'],
  f:'φ(x(t)) ≥ ½(φ₀ + φ₁ − L − ṙΔt) · Δt, Δt/2, Δt/4, …',
  run:()=>certify(S.site,S.run),
  show:r=>L(`${r.intervals} gaps between lawful samples: ${r.direct} certified at once, ${r.refined} refined (deepest ${r.depthMax} halvings, ${r.evals} extra checks), ${r.hidden} hidden breaches found.`,`合法采样之间共 ${r.intervals} 个间隙：${r.direct} 个直接证明，${r.refined} 个细分（最深 ${r.depthMax} 次减半，额外 ${r.evals} 次检查），发现 ${r.hidden} 个隐藏违规。`)},
 {id:'diff', t:['Differentiate','微分'], k:['Gradient, then judgment','先梯度，后判断'],
  p:['Automatic differentiation lets a model learn by following gradients. The gradient of clearance points to the nearest lawful direction, and its length is 1 wherever the field is a true distance. Classification into PASS, ESCALATE and BLOCK comes after, and it is the debatable layer: where the bands sit is a choice people can contest.','自动微分让模型沿梯度学习。净距的梯度指向最近的合法方向，在场为真实距离之处其长度为 1。归类为通过、升级、阻断在其之后，是可争议的一层：阈值放在哪里，是人们可以质询的选择。'],
  f:'∇φ, ‖∇φ‖ = 1 · v = classify(φ, band)',
  run:()=>{ const ag=(S.sel&&S.sel.kind==='agent')?S.site.agents.find(a=>a.id===S.sel.id):S.site.agents[0]; return {id:ag.id,...gradAt(ag,S.t)}; },
  show:r=>L(`${r.id} at t = ${S.t.toFixed(1)} s: clearance ${r.c.toFixed(2)} m, gradient (${r.gx.toFixed(3)}, ${r.gy.toFixed(3)}), length ${r.n.toFixed(3)}.`+(r.n<0.95?' Below 1: the machine sits on a ridge where two rules are equally near (the medial axis), the safest line between them.':''),`${r.id} 于 t = ${S.t.toFixed(1)} 秒：净距 ${r.c.toFixed(2)} 米，梯度 (${r.gx.toFixed(3)}, ${r.gy.toFixed(3)})，长度 ${r.n.toFixed(3)}。`+(r.n<0.95?'小于 1：机器位于两条规则等距的脊线上（中轴），即二者之间最安全的线。':''))},
 {id:'seal', t:['Seal','封存'], k:['Exponents and logarithms','指数与对数'],
  p:['Logarithms turn multiplication into addition and division into subtraction. The record uses exactly this: double the number of verdicts and the proof for any one of them grows by a single hash. A billion verdicts need a proof of thirty.','对数把乘法变为加法、把除法变为减法。记录正是如此：判定数量翻倍，任一判定的证明只多一个哈希。十亿个判定只需三十个哈希的证明。'],
  f:'proof length = ⌈log₂ n⌉ · log(ab) = log a + log b',
  run:()=>{ const n=S.ev?S.ev.recs.length:0; return {n, p:Math.ceil(Math.log2(Math.max(2,n)))}; },
  show:r=>L(`This run: ${r.n} sealed records, proof of ${r.p} hashes each. 2n records would need ${r.p+1}.`,`本次运行：${r.n} 条封存记录，每条证明 ${r.p} 个哈希。2n 条记录需要 ${r.p+1} 个。`),
  go:()=>showTab('evidence')}
];
function paneLearn(){
  const el=$('pane-learn'); if (!el) return;
  el.innerHTML = `<h2>${L('Principles','原理')}</h2>
   <p class="note">${L('Invariant Geometric Capture & Cryptographic Audit Tensor, in eight steps. Each step is computed on the run in front of you.','不变几何捕获与密码审计张量，共八步。每一步都在你眼前的运行上计算。')}</p>
   <ol class="learn">${STEPS.map((s,i)=>`<li data-step="${s.id}"><div class="lh"><span class="num">${String(i+1).padStart(2,'0')}</span><b>${esc(L(...s.t))}</b><span class="cap">${esc(L(...s.k))}</span></div>
     <p>${esc(L(...s.p))}</p><code>${esc(s.f)}</code><div class="lr" id="lr-${s.id}">${LEARN.res[s.id]!==undefined?esc(s.show(LEARN.res[s.id])):''}</div>
     <div class="row-b"><button type="button" class="btn" data-lrun="${s.id}">${L('Compute','计算')}</button>${s.go?`<button type="button" class="btn" data-lgo="${s.id}">${L('Show me','带我看')}</button>`:''}</div></li>`).join('')}</ol>
   <p class="note">${L('Narrative for a new AGI model: collision before perception; geometry before classification; a record before trust. Humour, the one thing it may never reach, is kept for people.','新 AGI 模型的叙事：碰撞先于感知；几何先于分类；记录先于信任。幽默，它也许永远达不到的东西，留给人。')}</p>`;
  el.querySelectorAll('[data-lrun]').forEach(b=>b.onclick=async()=>{ const s=STEPS.find(x=>x.id===b.dataset.lrun); const out=$('lr-'+s.id); out.textContent=L('computing…','计算中…'); await new Promise(r=>setTimeout(r,20)); LEARN.res[s.id]=await s.run(); out.textContent=s.show(LEARN.res[s.id]); });
  el.querySelectorAll('[data-lgo]').forEach(b=>b.onclick=async()=>{ const s=STEPS.find(x=>x.id===b.dataset.lgo); if (LEARN.res[s.id]===undefined) LEARN.res[s.id]=await s.run(); s.go(LEARN.res[s.id]); });
}

/* Review tab: condition → versioned boundary → replay result, for a port safety reviewer. Runs on the loaded site and run. */
const RVW={v:0, rec:null, sig:null, key:null, res:null};
function rvCfg(){
  const s=S.site, r=s.review||{};
  const z=s.zones.find(z=>z.id===(r.rule))||s.zones.find(z=>z.kind==='keepin')||s.zones[0];
  const ag=r.agent||(s.agents.find(a=>a.type!=='vessel')||s.agents[0]).id;
  const versions=(r.versions||[{version:'1.0',effective:'—',change:['Published rule','已发布规则']}]);
  return {z, ag, versions, start:r.start||'00:00', window:r.window||null, dropout:r.dropout||null, acc:r.accuracy??2, gap:r.gap??10,
    clause:r.clause||z.cite, issuer:r.issuer||['Source as cited','见引用'], part:r.part||z.name, interp:r.interp||[`${z.kind}, setback ${z.d} m`,`${z.kind}，退距 ${z.d} 米`],
    approver:r.approver||['Named reviewer (to be agreed)','指定审查员（待定）'], flag:r.flag||null, sim:!!s.review};
}
function rvPoly(sh){ if (sh.t==='rect') return [[sh.x0,sh.y0],[sh.x1,sh.y0],[sh.x1,sh.y1],[sh.x0,sh.y1]]; if (sh.t==='poly') return sh.pts; return null; }
function rvDist(p,sh){
  if (sh.t==='circle'){ const d=Math.hypot(p[0]-sh.cx,p[1]-sh.cy)-sh.r; return {d:Math.abs(d), inside:d<0}; }
  const P=rvPoly(sh); let d=1e9, c=false;
  for (let i=0,j=P.length-1;i<P.length;j=i++){ const a=P[i], b=P[j];
    const dx=b[0]-a[0], dy=b[1]-a[1]; let t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1); t=Math.max(0,Math.min(1,t));
    d=Math.min(d,Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy));
    if ((a[1]>p[1])!==(b[1]>p[1]) && p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]) c=!c; }
  return {d, inside:c};
}
function rvShape(cfg){ const v=cfg.versions[RVW.v]; return v.pts?{t:'poly',pts:v.pts}:cfg.z.shape; }
function rvRun(cfg){
  const sh=rvShape(cfg), rows=S.run.rows[cfg.ag], st=[];
  rows.forEach((r,k)=>{ const t=r.t; if (cfg.dropout && t>=cfg.dropout[0] && t<cfg.dropout[1]) return;
    const q=rvDist([r.pose[1],r.pose[2]],sh); const raw=cfg.z.kind==='keepin'?(q.inside?q.d:-q.d):(q.inside?-q.d:q.d); const c=raw-(cfg.z.d||0);
    st.push({t,k,c,s:c>=cfg.acc?'within':c<-cfg.acc?'outside':'insufficient'}); });
  const ints=[]; let cur=null; const close=()=>{ if(cur){ints.push(cur);cur=null;} };
  st.forEach((x,i)=>{ if (i>0 && x.t-st[i-1].t>cfg.gap){ close(); ints.push({s:'insufficient',a:st[i-1].t,b:x.t,k:st[i-1].k,m:null,gap:true}); }
    if (x.s==='within'){ close(); return; }
    if (cur && cur.s===x.s){ cur.b=x.t; if (x.c<cur.m){cur.m=x.c; cur.k=x.k;} } else { close(); cur={s:x.s,a:x.t,b:x.t,k:x.k,m:x.c}; } });
  close();
  const T=rows[rows.length-1].t, v=ints.some(x=>x.s==='outside')?'outside':ints.length?'insufficient':'within';
  return {st,ints,T,v};
}
const rvFmt=t=>`${Math.floor(t/60)} min ${String(Math.round(t%60)).padStart(2,'0')} s`;
const rvClock=(st,t)=>{ const [h,m]=st.split(':').map(Number), x=h*3600+m*60+t; return `${String(Math.floor(x/3600)%24).padStart(2,'0')}:${String(Math.floor(x%3600/60)).padStart(2,'0')}`; };
const rvSha=async str=>'sha256:'+hex(await sha(new TextEncoder().encode(str)));
async function paneReview(){
  const el=$('pane-review'); if (!el || !S.run) return;
  const cfg=rvCfg(); if (RVW.v>=cfg.versions.length) RVW.v=0;
  const v=cfg.versions[RVW.v], R=rvRun(cfg); RVW.res=R;
  const ruleObj={rule_id:`${S.site.id.toUpperCase()}-${cfg.z.id}`, version:v.version, effective:v.effective, kind:cfg.z.kind, setback_m:cfg.z.d||0, clause_part:LL(cfg.part), source:LL(cfg.issuer), geometry:rvShape(cfg)};
  const fp=await rvSha(JSON.stringify(ruleObj));
  const W={within:['Within rule','符合规则'],outside:['Outside rule','超出规则'],insufficient:['Insufficient data','数据不足']};
  const col={outside:'var(--block,#b3412e)',insufficient:'var(--esc,#b7791f)'};
  el.innerHTML=`<h2>${L('Review','审查')}</h2>
   ${cfg.sim?`<p class="rv-sim">${L('Simulation · placeholder rules','模拟 · 占位规则')}</p>`:''}
   <p class="note">${L('For a port safety reviewer: trace the result back to the rule that was checked.','面向港口安全审查员：把结果追溯到被检查的规则。')}</p>
   <ol class="rv">
    <li><span class="cap">1 · ${L('Condition','条件')}</span>
      <blockquote>${esc(LL(cfg.clause))}</blockquote>
      <dl class="rv-kv"><dt>${L('Issued by','签发方')}</dt><dd>${esc(LL(cfg.issuer))}</dd><dt>${L('Part checked','检查部分')}</dt><dd>${esc(LL(cfg.part))}</dd>
      <dt>${L('Interpretation','解释')}</dt><dd>${esc(LL(cfg.interp))}</dd><dt>${L('Approved by','批准人')}</dt><dd>${esc(LL(cfg.approver))}</dd>
      ${cfg.window?`<dt>${L('Time window','时间窗')}</dt><dd>${cfg.window} · ${L('mission','任务')} ${cfg.start}–${rvClock(cfg.start,R.T)}</dd>`:''}</dl>
      ${cfg.flag?`<p class="rv-flag"><b>${L('Flagged for human review','待人工审查')}</b>${esc(LL(cfg.flag))}</p>`:''}</li>
    <li><span class="cap">2 · ${L('Versioned boundary','版本化边界')}</span>
      <div class="row-b">${cfg.versions.map((x,i)=>`<button type="button" class="btn${i===RVW.v?' on':''}" data-rvv="${i}">v${x.version}</button>`).join('')}
        <button type="button" class="btn" data-rvzone>${L('Show on map','在地图上显示')}</button></div>
      <dl class="rv-kv"><dt>${L('Rule','规则')}</dt><dd>${esc(ruleObj.rule_id)} · ${esc(LL(cfg.z.name))}</dd><dt>${L('Version','版本')}</dt><dd>${v.version} · ${esc(LL(v.change))}</dd>
      <dt>${L('Effective','生效')}</dt><dd>${esc(v.effective)}</dd><dt>${L('Fingerprint','指纹')}</dt><dd class="rv-fp">${fp}</dd></dl></li>
    <li><span class="cap">3 · ${L('Replay result','回放结果')}</span>
      <div class="rv-verdict rv-${R.v}">${L(...W[R.v])}</div>
      <p class="note">${L(`Checked against v${v.version}. ${R.st.length} fixes over ${rvFmt(R.T)}. Within rule needs at least ±${cfg.acc} m clearance; a gap over ${cfg.gap} s or a fix nearer the edge than that is insufficient data.`,`对照 v${v.version} 检查。${R.st.length} 个定位点，共 ${rvFmt(R.T)}。符合规则需至少 ±${cfg.acc} 米间距；超过 ${cfg.gap} 秒的空缺或距边缘更近的点为数据不足。`)}</p>
      <div class="rv-bar">${R.ints.map(x=>`<span style="left:${x.a/R.T*100}%;width:${Math.max(.6,(x.b-x.a)/R.T*100)}%;background:${col[x.s]}"></span>`).join('')}</div>
      <table class="rv-t">${R.ints.map((x,i)=>`<tr><td>${i+1}</td><td>${rvFmt(x.a)} → ${rvFmt(x.b)}</td><td style="color:${col[x.s]}">${x.gap?L(`No fixes for ${x.b-x.a} s`,`${x.b-x.a} 秒无定位`):x.s==='outside'?L(`Outside by up to ${(-x.m).toFixed(1)} m`,`最多超出 ${(-x.m).toFixed(1)} 米`):L(`Within ${cfg.acc} m of the edge`,`距边缘不足 ${cfg.acc} 米`)}</td><td>${x.gap?'':`<button type="button" class="btn" data-rvk="${x.k}">${L('Show','显示')}</button>`}</td></tr>`).join('')||`<tr><td>${L('No findings','无发现')}</td></tr>`}</table></li>
    <li><span class="cap">4 · ${L('Evidence record','证据记录')}</span>
      <p class="note">${L('A signed result, not a zero-knowledge proof. The signature shows who issued it and that it is unchanged; it does not prove the calculation or the sensors. The raw track stays with the operator: the record holds a salted commitment to it.','这是签名结果，而非零知识证明。签名表明签发者以及内容未被更改；它不证明计算或传感器读数。原始轨迹留在运营方，记录中只有其加盐承诺。')}</p>
      <div class="row-b"><button type="button" class="btn" data-rvver>${L('Verify signature','验证签名')}</button><button type="button" class="btn" data-rvtam>${L('Alter one field','修改一个字段')}</button>${DL?`<button type="button" class="btn" data-rvdl>${L('Download JSON','下载 JSON')}</button>`:''}</div>
      <div class="lr" id="rv-out"></div><pre class="rv-rec" id="rv-rec"></pre></li></ol>`;
  const salt=hex(crypto.getRandomValues(new Uint8Array(16)));
  const trk=R.st.map(x=>S.run.rows[cfg.ag][x.k].pose);
  RVW.rec={record_type:'ete.replay.result/0.1', simulation:cfg.sim, placeholder_rules:cfg.sim, site:S.site.id,
    rule:{id:ruleObj.rule_id, version:v.version, fingerprint:fp, clause_part:ruleObj.clause_part, source:ruleObj.source, interpretation_approved_by:LL(cfg.approver)},
    mission:{agent:cfg.ag, fixes:R.st.length, duration_s:R.T, track_commitment:await rvSha(salt+JSON.stringify(trk)), track_custody:'operator'},
    method:{position_accuracy_m:cfg.acc, max_gap_s:cfg.gap}, result:{within:'within rule',outside:'outside rule',insufficient:'insufficient data'}[R.v],
    intervals:R.ints.map(x=>({from_s:x.a,to_s:x.b,finding:x.gap?'gap':x.s,worst_clearance_m:x.m==null?null:+x.m.toFixed(2)})),
    flagged_for_review:cfg.flag?[cfg.flag[0]]:[], advisory_model:(typeof MODEL!=='undefined'&&MODEL.fp)?{file:MODEL.name,fingerprint:MODEL.fp,role:'advisory only'}:null, proof_type:'signature (ECDSA P-256), not zero-knowledge', issued_at:new Date().toISOString(), issuer:'ÉTÈ Spatial session key'};
  RVW.key=await sessionKey();
  RVW.sig=hex(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},RVW.key.privateKey,new TextEncoder().encode(JSON.stringify(RVW.rec))));
  const show=()=>{ $('rv-rec').textContent=JSON.stringify({...RVW.rec,signature:RVW.sig},null,1); }; show();
  el.querySelectorAll('[data-rvv]').forEach(b=>b.onclick=()=>{ RVW.v=+b.dataset.rvv; paneReview(); });
  el.querySelector('[data-rvzone]').onclick=()=>{ setView('site'); select('zone',cfg.z.id,true); };
  el.querySelectorAll('[data-rvk]').forEach(b=>b.onclick=()=>{ setView('site'); select('agent',cfg.ag,true); seek(+b.dataset.rvk); });
  el.querySelector('[data-rvver]').onclick=async()=>{ const ok=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},RVW.key.publicKey,unhex(RVW.sig),new TextEncoder().encode(JSON.stringify(RVW.rec)));
    $('rv-out').textContent=ok?L('Signature valid: issued by this session key and unchanged.','签名有效：由本会话密钥签发且未被更改。'):L('Signature invalid: the record changed after signing.','签名无效：记录在签名后被更改。'); };
  el.querySelector('[data-rvtam]').onclick=()=>{ RVW.rec.result='within rule'; show(); $('rv-out').textContent=L('Changed “result”. Press Verify.','已修改 “result”。请按验证。'); };
  const d=el.querySelector('[data-rvdl]'); if (d) d.onclick=async()=>{ try{ await save(`ete-review-${S.site.id}-v${v.version}.json`, JSON.stringify({...RVW.rec,signature:RVW.sig},null,2)); }catch(e){ $('rv-out').textContent=L('Download not saved.','未保存下载。'); } };
}
const _loadSiteRv = loadSite;
loadSite = async function(site){ RVW.v=0; const r=await _loadSiteRv(site); if (S.tab==='review') paneReview(); return r; };

/* Field tab: live positions (phone GPS, serial LoRa / GNSS / radar, NMEA paste) checked against the loaded site on this device. */
const FD={src:'sim',fixes:[],steps:[],chain:'0'.repeat(64),timer:null,i:0,targets:[],rec:null,sig:null,geo:null,anchor:[41.3740,2.1795]};
function fdClear(p){ // per zone signed clearance minus setback; returns [{z,c,v}]
  return S.site.zones.map(z=>{ const q=rvDist(p,z.shape); const raw=z.kind==='keepin'?(q.inside?q.d:-q.d):(q.inside?-q.d:q.d); const c=raw-(z.d||0);
    return {z, c, v:c<0?'BLOCK':c<(z.band||0)?'ESCALATE':'PASS'}; });
}
function fdLocal(lat,lon){ const [a,o]=FD.anchor, R=6371008.8; return [(lon-o)*Math.PI/180*R*Math.cos(a*Math.PI/180), (lat-a)*Math.PI/180*R]; }
function fdParse(line){
  line=line.trim(); if(!line) return null;
  if(/^\$..RMC/.test(line)){ const f=line.split(','); if(f[2]!=='A') return null; const dm=(v,h)=>{const d=Math.floor(+v/100),x=d+(+v-d*100)/60;return (h==='S'||h==='W')?-x:x};
    const h=f[1]; return {t:(+h.slice(0,2))*3600+(+h.slice(2,4))*60+(+h.slice(4)), p:fdLocal(dm(f[3],f[4]),dm(f[5],f[6]))}; }
  if(/^\$..TTM/.test(line)){ const f=line.split(','); return {target:{id:f[1],dist:+f[2],brg:+f[3]}}; }
  const f=line.split(/[,;\t]/).map(Number); if(f.length>=3 && f.every(x=>!isNaN(x))) return {t:f[0], raw:[f[1],f[2]]};
  return null;
}
async function fdStep(fix){
  const H=fdClear(fix.p), rank={PASS:0,ESCALATE:1,BLOCK:2};
  const w=H.reduce((a,b)=>rank[b.v]>rank[a.v]||(rank[b.v]===rank[a.v]&&b.c<a.c)?b:a, H[0]);
  const s={t:+fix.t.toFixed(1),x:+fix.p[0].toFixed(2),y:+fix.p[1].toFixed(2),v:w.v,ref:w.z.id,c:+w.c.toFixed(2)};
  const prev=FD.steps[FD.steps.length-1]; if(prev && s.t-prev.t>10) s.gap=+(s.t-prev.t).toFixed(1);
  FD.chain=hex(await sha(new TextEncoder().encode(FD.chain+JSON.stringify(s)))); FD.steps.push(s); FD.fixes.push(fix); fdDraw(H,w);
}
function fdReset(){ clearInterval(FD.timer); FD.timer=null; if(FD.geo!=null){navigator.geolocation.clearWatch(FD.geo);FD.geo=null;} FD.fixes=[];FD.steps=[];FD.chain='0'.repeat(64);FD.i=0;FD.targets=[];FD.rec=null; if($('pane-field')) paneField(); }
function fdPlay(){
  if(FD.src==='sim'||FD.src==='file'){
    const ag=(S.site.review&&S.site.review.agent)||S.site.agents[0].id;
    const src=FD.src==='sim'?S.run.rows[ag].map(r=>({t:r.t,p:[r.pose[1],r.pose[2]]})):(FD.loaded||[]);
    if(!src.length){ $('fd-msg').textContent=L('Load a file first.','请先载入文件。'); return; }
    clearInterval(FD.timer); FD.timer=setInterval(async()=>{ if(FD.i>=src.length){clearInterval(FD.timer);FD.timer=null;return;} await fdStep(src[FD.i++]); },40);
  }
  if(FD.src==='gps'){ if(!navigator.geolocation){ $('fd-msg').textContent=L('Location unavailable here.','此处无法定位。'); return; } let t0=null;
    FD.geo=navigator.geolocation.watchPosition(p=>{ if(t0==null)t0=p.timestamp; fdStep({t:(p.timestamp-t0)/1000,p:fdLocal(p.coords.latitude,p.coords.longitude)}); }, e=>{$('fd-msg').textContent=e.message;}, {enableHighAccuracy:true}); }
  if(FD.src==='serial') fdSerial();
}
async function fdSerial(){
  if(!('serial' in navigator)){ $('fd-msg').textContent=L('Serial is unavailable in this browser. Use the hosted app in Chrome or Edge.','此浏览器不支持串口。请在 Chrome 或 Edge 中打开托管版。'); return; }
  try{ const port=await navigator.serial.requestPort(); await port.open({baudRate:+($('fd-baud').value||4800)});
    const rd=port.readable.pipeThrough(new TextDecoderStream()).getReader(); let buf='',t0=null; $('fd-msg').textContent=L('Serial connected','串口已连接');
    for(;;){ const {value,done}=await rd.read(); if(done)break; buf+=value; let i;
      while((i=buf.indexOf('\n'))>=0){ const r=fdParse(buf.slice(0,i)); buf=buf.slice(i+1); if(!r)continue;
        if(r.target){ FD.targets=[...FD.targets.filter(x=>x.id!==r.target.id),r.target]; continue; }
        if(r.raw) r.p=r.raw; if(t0==null)t0=r.t; r.t-=t0; await fdStep(r); } } }
  catch(e){ $('fd-msg').textContent='Serial: '+e.message; }
}
const FDC={PASS:'#3c4652',ESCALATE:'#b7791f',BLOCK:'#b3412e',UNKNOWN:'#6f6f77'};
function fdShape(z){ const s=z.shape, st=z.kind==='keepin'?'fill="#eef1ed" stroke="#141418" stroke-width="1.4"':'fill="#f3e5e1" stroke="#b3412e"';
  if(s.t==='circle') return `<circle cx="${s.cx}" cy="${s.cy}" r="${s.r}" ${st}/>`;
  const P=rvPoly(s); return P?`<polygon points="${P.map(p=>p.join(',')).join(' ')}" ${st}/>`:''; }
function fdDraw(H,w){
  const e=S.site.extent; let s=`<g transform="matrix(1 0 0 -1 0 ${e[1]+e[3]})"><rect x="${e[0]}" y="${e[1]}" width="${e[2]-e[0]}" height="${e[3]-e[1]}" fill="#fbfaf7"/>`+S.site.zones.map(fdShape).join('');
  if(FD.fixes.length) s+=`<polyline points="${FD.fixes.map(f=>f.p.join(',')).join(' ')}" fill="none" stroke="#141418" stroke-width=".7" opacity=".45"/>`;
  FD.steps.forEach(x=>{ if(x.v!=='PASS') s+=`<circle cx="${x.x}" cy="${x.y}" r="2.6" fill="${FDC[x.v]}"/>`; });
  const last=FD.steps[FD.steps.length-1];
  if(last){ s+=`<circle cx="${last.x}" cy="${last.y}" r="7" fill="#fff" stroke="${FDC[last.v]}" stroke-width="2.5"/>`;
    FD.targets.forEach(t=>{ const a=(t.brg-90)*Math.PI/180,d=t.dist*1852; s+=`<rect x="${last.x+Math.cos(a)*d-4}" y="${last.y+Math.sin(a)*d-4}" width="8" height="8" fill="none" stroke="#1f4e79"/>`; }); }
  s+='</g>'; const m=$('fd-map'); if(m){ m.setAttribute('viewBox',`${e[0]} ${e[1]} ${e[2]-e[0]} ${e[3]-e[1]}`); m.innerHTML=s; }
  if(w && $('fd-v')){ const W={PASS:L('PASS','通过'),ESCALATE:L('ESCALATE','上报'),BLOCK:L('BLOCK','阻止')};
    $('fd-v').textContent=W[w.v]; $('fd-v').style.color=FDC[w.v];
    $('fd-why').textContent=`${LL(w.z.name)} · ${w.c.toFixed(1)} m · t = ${last.t.toFixed(0)} s`;
    $('fd-clr').innerHTML=H.slice().sort((a,b)=>a.c-b.c).map(h=>`<tr><td>${esc(LL(h.z.name))}</td><td style="text-align:right;color:${FDC[h.v]}">${h.c.toFixed(1)}</td><td style="color:${FDC[h.v]}">${h.v}</td></tr>`).join(''); }
  const n=FD.steps.length,c={PASS:0,ESCALATE:0,BLOCK:0}; FD.steps.forEach(x=>c[x.v]++);
  if($('fd-cnt')) $('fd-cnt').textContent=n?L(`${n} steps · ${c.PASS} pass · ${c.ESCALATE} escalate · ${c.BLOCK} block · chain ${FD.chain.slice(0,12)}…`,`${n} 步 · ${c.PASS} 通过 · ${c.ESCALATE} 上报 · ${c.BLOCK} 阻止 · 链 ${FD.chain.slice(0,12)}…`):'';
}
async function fdSeal(){
  if(!FD.steps.length){ $('fd-out').textContent=L('Nothing to seal yet.','尚无可封存内容。'); return; }
  const c={PASS:0,ESCALATE:0,BLOCK:0}; FD.steps.forEach(x=>c[x.v]++);
  const salt=hex(crypto.getRandomValues(new Uint8Array(16)));
  const zfp=await Promise.all(S.site.zones.map(async z=>({rule:z.id, fingerprint:'sha256:'+hex(await sha(new TextEncoder().encode(JSON.stringify({id:z.id,kind:z.kind,d:z.d,band:z.band,shape:z.shape}))))})));
  FD.rec={record_type:'ete.field.mission/0.1', site:S.site.id, simulation:FD.src==='sim', placeholder_rules:!!S.site.review, source:FD.src, rules:zfp,
    mission:{steps:FD.steps.length, duration_s:FD.steps[FD.steps.length-1].t, counts:c, hash_chain_head:'sha256:'+FD.chain,
      track_commitment:'sha256:'+hex(await sha(new TextEncoder().encode(salt+JSON.stringify(FD.fixes.map(f=>[f.t,f.p]))))), track_custody:'this device'},
    advisory_model:(typeof MODEL!=='undefined'&&MODEL.fp)?{file:MODEL.name,fingerprint:MODEL.fp,role:'advisory only'}:null, proof_type:'signature (ECDSA P-256), not zero-knowledge', issued_at:new Date().toISOString(), issuer:'ÉTÈ Spatial session key'};
  const k=await sessionKey(); FD.sig=hex(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},k.privateKey,new TextEncoder().encode(JSON.stringify(FD.rec))));
  $('fd-rec').textContent=JSON.stringify({...FD.rec,signature:FD.sig},null,1); $('fd-out').textContent=L('Sealed.','已封存。');
}
function paneField(){
  const el=$('pane-field'); if(!el||!S.run) return;
  const B=(s,en,zh)=>`<button type="button" class="btn small${FD.src===s?' on':''}" data-fds="${s}">${L(en,zh)}</button>`;
  el.innerHTML=`<h2>${L('Field','现场')}</h2>
   ${S.site.review?`<p class="rv-sim">${L(FD.src==='sim'?'Simulation · placeholder rules':'Live data · placeholder rules',FD.src==='sim'?'模拟 · 占位规则':'实时数据 · 占位规则')}</p>`:''}
   <p class="note">${L('Check a craft against this site’s rules on this device, from live positions or a recorded file.','在本机根据实时位置或记录文件，对照本场地规则检查载具。')}</p>
   <div class="row-b">${B('sim','Site run','场地运行')}${B('file','NMEA / CSV file','NMEA/CSV 文件')}${B('gps','Phone GPS','手机定位')}${B('serial','Serial: LoRa · radar · GNSS','串口：LoRa · 雷达 · GNSS')}</div>
   ${FD.src==='file'?`<textarea id="fd-paste" class="rv-rec" style="width:100%;min-height:90px" placeholder="t,x,y  ·  t,lat,lon  ·  $GPRMC…"></textarea><div class="row-b"><button type="button" class="btn small" id="fd-load">${L('Load','载入')}</button></div>
     <p class="note">${L('For a full mission with several craft, use Bring your own site, which runs the whole pipeline.','若需多载具完整任务，请使用“导入你的场地”，它会运行完整流程。')}</p>`:''}
   ${FD.src==='serial'||FD.src==='gps'||FD.src==='file'?`<p class="note">${L('Anchor for real coordinates (illustrative):','真实坐标锚点（示意）：')} <input id="fd-lat" value="${FD.anchor[0]}" size="8"> <input id="fd-lon" value="${FD.anchor[1]}" size="8"> ${FD.src==='serial'?`baud <input id="fd-baud" value="4800" size="5">`:''}</p>`:''}
   <div class="row-b"><button type="button" class="btn small" id="fd-play">${L('Start','开始')}</button><button type="button" class="btn small" id="fd-stop">${L('Stop','停止')}</button><button type="button" class="btn small" id="fd-reset">${L('Reset','重置')}</button><span class="note" id="fd-msg"></span></div>
   <svg id="fd-map" style="width:100%;border:1px solid rgba(20,20,24,.12);border-radius:10px;margin:8px 0"></svg>
   <div class="rv-verdict" id="fd-v">–</div><p class="note" id="fd-why"></p>
   <table class="rv-t" id="fd-clr"></table><p class="note" id="fd-cnt"></p>
   <div class="row-b"><button type="button" class="btn small" id="fd-seal">${L('Seal evidence','封存证据')}</button><span class="note" id="fd-out"></span></div>
   <pre class="rv-rec" id="fd-rec"></pre>
   <p class="note">${L('Serial (LoRa receivers, radar $RATTM, GNSS) and phone GPS need the hosted app over HTTPS in Chrome or Edge; inside claude.ai they may be blocked.','串口（LoRa 接收器、雷达 $RATTM、GNSS）与手机定位需在 Chrome 或 Edge 中通过 HTTPS 打开托管版；在 claude.ai 内可能被阻止。')}</p>`;
  el.querySelectorAll('[data-fds]').forEach(b=>b.onclick=()=>{ FD.src=b.dataset.fds; fdReset(); });
  const sa=()=>{ if($('fd-lat')) FD.anchor=[+$('fd-lat').value,+$('fd-lon').value]; };
  $('fd-play').onclick=()=>{ sa(); fdPlay(); }; $('fd-stop').onclick=()=>{ clearInterval(FD.timer); FD.timer=null; if(FD.geo!=null){navigator.geolocation.clearWatch(FD.geo);FD.geo=null;} }; $('fd-reset').onclick=fdReset;
  if($('fd-load')) $('fd-load').onclick=()=>{ sa(); const lines=$('fd-paste').value.trim().split(/\r?\n/); let hdr=null;
    if(/[a-z]/i.test(lines[0])&&!lines[0].startsWith('$')) hdr=lines.shift().toLowerCase();
    let t0=null; FD.loaded=[]; lines.forEach(l=>{ const r=fdParse(l); if(!r||r.target) return; if(r.raw) r.p=hdr&&hdr.includes('lat')?fdLocal(r.raw[0],r.raw[1]):r.raw; if(t0==null)t0=r.t; r.t-=t0; FD.loaded.push(r); });
    $('fd-msg').textContent=L(`${FD.loaded.length} fixes loaded.`,`已载入 ${FD.loaded.length} 个定位点。`); };
  $('fd-seal').onclick=fdSeal;
  fdDraw(null,null);
}
const _loadSiteFd = loadSite;
loadSite = async function(site){ const r=await _loadSiteFd(site); FD.src=FD.src; fdReset(); return r; };

/* Grid view: several readings of the same moment side by side, plus satellite / GIS imagery and a camera tile. */
const GR={on:false, cols:3, tiles:['comp','sig','field','site','gis','cam'], cam:'pov', stream:null, camURL:'', gisFile:null, gisOpacity:0.55, raf:0, last:0};
const GRV={comp:['Composition','构成'],sig:['Signature','号差'],field:['Field 3D','三维场'],site:['Site 3D','场地'],gis:['Imagery · GIS','影像 · GIS'],cam:['Camera','摄像'],plan:['Plan','平面']};
function grFit(src, dst){ const c=dst.getContext('2d'), W=dst.width, H=dst.height; c.fillStyle='#fff'; c.fillRect(0,0,W,H); if (!src.width) return;
  const s=Math.min(W/src.width, H/src.height), w=src.width*s, h=src.height*s; c.drawImage(src,(W-w)/2,(H-h)/2,w,h); }
function grAgent(){ return (S.site.review&&S.site.review.agent)||(S.site.agents.find(a=>a.type!=='vessel')||S.site.agents[0]).id; }
function grSnap(mode, dst){
  const pv=VIEW, po={...ORB}, pon=COMP.on, d=Math.min(2,window.devicePixelRatio||1), tw=dst.width/d, th=dst.height/d;
  try{
    if (mode==='comp'||mode==='sig'){ VIEW=mode; COMP.on=true; GR.box={W:tw,H:th,x:6,y:6,w:tw-12,h:th-12}; drawComposition(); GR.box=null; grFit(COMP.cv, dst); return; }
    R3.setSize(tw, th, false); cam.aspect=tw/Math.max(1,th); cam.updateProjectionMatrix();
    VIEW = mode==='pov'?'site':mode;
    if (mode==='field') Object.assign(ORB,{th:-1.45,ph:0.5,r:560,cx:0,cy:-10,cz:40}); else if (ORB_SITE && IS3(pv)) Object.assign(ORB, ORB_SITE);
    updateScene();
    if (mode==='pov'){ const rows=S.run.rows[grAgent()], p=rows[S.k].pose, n=rows[Math.min(S.k+3,rows.length-1)].pose; let hx=n[1]-p[1], hy=n[2]-p[2]; const m=Math.hypot(hx,hy)||1; hx/=m; hy/=m;
      cam.position.set(p[1]-hx*28, p[2]-hy*28, (p[3]||0)+14); cam.up.set(0,0,1); cam.lookAt(p[1]+hx*80, p[2]+hy*80, 0); R3.render(scene, cam); }
    else { placeCam(); R3.render(mode==='field'&&SC.scene?SC.scene:scene, cam); }
    grFit(document.getElementById('gl'), dst);
  } finally { VIEW=pv; Object.assign(ORB, po); COMP.on=pon; GR.box=null; }
}
function grHUD(){ const row=S.run.rows[grAgent()][S.k], w=row.worst, z=S.site.zones.find(z=>z.id===w.ref);
  const col={PASS:'#3c4652',ESCALATE:'#b7791f',BLOCK:'#b3412e'}[w.v];
  return `<span style="color:${col}">${w.v}</span> · ${z?esc(LL(z.name)):'–'}${w.c!=null&&isFinite(w.c)?` · ${(+w.c).toFixed(1)} m`:''} · t = ${S.t.toFixed(0)} s`; }
function grPlanSVG(withTrack){
  const e=S.site.extent, rows=S.run.rows[grAgent()];
  let s=`<g transform="matrix(1 0 0 -1 0 ${e[1]+e[3]})">`+S.site.zones.map(z=>fdShape(z).replace('fill="#eef1ed"','fill="rgba(238,241,237,.25)"').replace('fill="#f3e5e1"','fill="rgba(243,229,225,.35)"')).join('');
  if (withTrack){ s+=`<polyline points="${rows.slice(0,S.k+1).map(r=>r.pose[1]+','+r.pose[2]).join(' ')}" fill="none" stroke="#fff" stroke-width="2.2"/>`;
    rows.slice(0,S.k+1).forEach(r=>{ if (r.worst.v!=='PASS') s+=`<circle cx="${r.pose[1]}" cy="${r.pose[2]}" r="3" fill="${r.worst.v==='BLOCK'?'#b3412e':'#b7791f'}"/>`; });
    const p=rows[S.k].pose; s+=`<circle cx="${p[1]}" cy="${p[2]}" r="7" fill="#fff" stroke="#141418" stroke-width="2.5"/>`; }
  return s+'</g>'; }
function grTileBody(mode,i){
  if (mode==='gis'){ const bm=basemapOf(S.site), e=S.site.extent, vb=`${e[0]} ${e[1]} ${e[2]-e[0]} ${e[3]-e[1]}`;
    const img = GR.gisFile || (bm ? bm.img : ''), ib = GR.gisFile ? e : bm ? bm.bounds : e;
    return `<div class="gr-gis"><svg viewBox="${vb}" preserveAspectRatio="xMidYMid meet">${img?`<image href="${img}" x="${ib[0]}" y="${e[1]+e[3]-ib[3]}" width="${ib[2]-ib[0]}" height="${ib[3]-ib[1]}" preserveAspectRatio="none" onerror="this.parentNode.parentNode.querySelector('.gr-miss').hidden=false"/>`:''}
      <rect x="${e[0]}" y="${e[1]}" width="${e[2]-e[0]}" height="${e[3]-e[1]}" fill="#fff" opacity="${1-GR.gisOpacity}"/>${grPlanSVG(true)}</svg>
      <p class="gr-miss" ${img?'hidden':''}>${L('No map for this site: it is synthetic. Drop a north-up orthophoto of your own site.','此场地为合成示例，没有地图。可拖入您自己场地的北向正射影像。')}</p>
      <div class="gr-ctl"><label>${L('Imagery','影像')} <input type="range" min="0" max="1" step="0.05" value="${GR.gisOpacity}" data-gro></label><label class="gr-file">${L('Orthophoto…','正射影像…')}<input type="file" accept="image/*" data-grf hidden></label></div>
      <p class="gr-attr">${GR.gisFile?L('Your image','你的影像'):bm?esc(LL(bm.attr))+' · '+esc(S.site.geo.crsName):''}</p></div>`; }
  if (mode==='cam'){ return `<div class="gr-cam">${GR.cam==='pov'?`<canvas data-grc="${i}"></canvas>`:`<video data-grv autoplay muted playsinline loop></video>`}
      <div class="gr-hud" data-grh>${grHUD()}</div>
      <div class="gr-ctl"><select data-grcam><option value="pov"${GR.cam==='pov'?' selected':''}>${L('Craft view (3D)','载具视角（三维）')}</option><option value="device"${GR.cam==='device'?' selected':''}>${L('Device camera','本机摄像头')}</option><option value="file"${GR.cam==='file'?' selected':''}>${L('Video file','视频文件')}</option><option value="url"${GR.cam==='url'?' selected':''}>${L('Stream URL','视频流地址')}</option></select>
      ${GR.cam==='file'?`<label class="gr-file">${L('Choose…','选择…')}<input type="file" accept="video/*" data-grvf hidden></label>`:''}${GR.cam==='url'?`<input data-gru placeholder="https://…" value="${esc(GR.camURL)}">`:''}</div></div>`; }
  return `<canvas data-grc="${i}"></canvas>`;
}
function grBuild(){
  const el=document.getElementById('grid'); const n=GR.cols*2, T=GR.tiles.slice(0,n); while (T.length<n) T.push('field');
  el.style.gridTemplateColumns=`repeat(${GR.cols},1fr)`;
  el.innerHTML=T.map((m,i)=>`<div class="gr-tile"><div class="gr-head"><select data-grt="${i}">${Object.keys(GRV).map(k=>`<option value="${k}"${k===m?' selected':''}>${L(...GRV[k])}</option>`).join('')}</select>
    ${['comp','sig','field','site'].includes(m)?`<button type="button" data-grm="${m}" title="${L('Open full','全屏')}">⤢</button>`:''}</div><div class="gr-body">${grTileBody(m,i)}</div></div>`).join('')
    + `<div class="gr-bar">${[2,3,4].map(c=>`<button type="button" class="${GR.cols===c?'on':''}" data-grl="${c}">${c}×2</button>`).join('')}</div>`;
  GR.tiles=T;
  el.querySelectorAll('[data-grt]').forEach(s=>s.onchange=()=>{ GR.tiles[+s.dataset.grt]=s.value; grBuild(); });
  el.querySelectorAll('[data-grm]').forEach(b=>b.onclick=()=>setView(b.dataset.grm));
  el.querySelectorAll('[data-grl]').forEach(b=>b.onclick=()=>{ GR.cols=+b.dataset.grl; grBuild(); });
  el.querySelectorAll('[data-gro]').forEach(r=>r.oninput=()=>{ GR.gisOpacity=+r.value; grBuild(); });
  el.querySelectorAll('[data-grf]').forEach(f=>f.onchange=()=>{ const x=f.files[0]; if (x){ GR.gisFile=URL.createObjectURL(x); grBuild(); } });
  el.querySelectorAll('[data-grcam]').forEach(s=>s.onchange=()=>{ GR.cam=s.value; if (GR.stream){ GR.stream.getTracks().forEach(t=>t.stop()); GR.stream=null; } grBuild(); });
  el.querySelectorAll('[data-grvf]').forEach(f=>f.onchange=()=>{ const x=f.files[0]; if (x){ GR.camFile=URL.createObjectURL(x); grBuild(); } });
  el.querySelectorAll('[data-gru]').forEach(u=>u.onchange=()=>{ GR.camURL=u.value; grBuild(); });
  const v=el.querySelector('[data-grv]');
  if (v){ if (GR.cam==='device'){ if (navigator.mediaDevices&&navigator.mediaDevices.getUserMedia) navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}}).then(s=>{GR.stream=s; v.srcObject=s;}).catch(()=>{ el.querySelector('[data-grh]').textContent=L('Camera blocked here; it works on the hosted studio.','此处无法使用摄像头；托管版可用。'); }); }
    else if (GR.cam==='file' && GR.camFile) v.src=GR.camFile; else if (GR.cam==='url' && /^https:\/\//.test(GR.camURL)) v.src=GR.camURL; }
  grRender(true);
}
function grRender(now){
  if (!GR.on) return; const go=()=>{ GR.raf=0; GR.last=performance.now();
    document.querySelectorAll('#grid [data-grc]').forEach(cv=>{ const i=+cv.dataset.grc, m=GR.tiles[i], r=cv.getBoundingClientRect(), d=Math.min(2,window.devicePixelRatio||1);
      cv.width=Math.max(10,r.width*d); cv.height=Math.max(10,r.height*d); grSnap(m==='cam'?'pov':m, cv); });
    resize();
    document.querySelectorAll('#grid [data-grh]').forEach(h=>h.innerHTML=grHUD());
    document.querySelectorAll('#grid .gr-gis svg').forEach(svg=>{ const g=svg.querySelector('g'); if (g) g.outerHTML=grPlanSVG(true); }); };
  if (now) return go(); if (GR.raf) return; const wait=Math.max(0,140-(performance.now()-GR.last)); GR.raf=setTimeout(()=>requestAnimationFrame(go), wait);
}
function grOn(){ setView('comp'); GR.on=true; document.getElementById('grid').hidden=false; document.getElementById('maphud').hidden=true; ['gl','comp','labels'].forEach(id=>document.getElementById(id).style.visibility='hidden');
  document.querySelector('.opts').style.display='none'; document.getElementById('probe').hidden=true; document.querySelector('.hint').style.display='none';
  for (const id of ['vComp','vSig','vField','vSite']) document.getElementById(id).classList.remove('on'); document.getElementById('vGrid').classList.add('on'); grBuild(); }
const _setViewGr=setView;
setView=function(mode){ if (GR.on){ GR.on=false; document.getElementById('grid').hidden=true; document.getElementById('vGrid').classList.remove('on'); document.querySelector('.opts').style.display='';
  ['gl','comp'].forEach(id=>document.getElementById(id).style.visibility=''); if (GR.stream){ GR.stream.getTracks().forEach(t=>t.stop()); GR.stream=null; } }
  return _setViewGr(mode); };
const _seekGr=seek; seek=function(k){ _seekGr(k); grRender(false); };
const _loadSiteGr=loadSite; loadSite=async function(site){ GR.gisFile=null; const r=await _loadSiteGr(site); if (GR.on) grBuild(); return r; };
document.getElementById('vGrid').onclick=grOn;
new ResizeObserver(()=>{ if (GR.on) grRender(false); }).observe(document.getElementById('stage'));

const _compBoxGr=compBox; compBox=function(){ return GR.box ? GR.box : _compBoxGr(); };

/* Assets tab: the site as an asset register. Governed assets (infrastructure, corridors, zones) and acting assets (machines),
   with the four lifecycle stages and an indicative exposure view for operators, asset owners and insurers. */
const AS={view:'register', sort:'exposure'};
function asStats(){
  const s=S.site, n=S.run.steps, zone={}, mach={};
  s.zones.forEach(z=>zone[z.id]={enc:0,blk:0,worst:Infinity,by:new Set()});
  s.agents.forEach(a=>{ const c={PASS:0,ESCALATE:0,BLOCK:0,UNKNOWN:0}; let worst=Infinity;
    S.run.rows[a.id].forEach(r=>{ c[r.worst.v]++; if (isFinite(r.worst.c)) worst=Math.min(worst,r.worst.c);
      r.hits.forEach(h=>{ const Z=zone[h.ref]; if (!Z) return; if (h.v!=='PASS'){ Z.enc++; Z.by.add(a.id); } if (h.v==='BLOCK') Z.blk++; if (isFinite(h.c)) Z.worst=Math.min(Z.worst,h.c); }); });
    mach[a.id]={c, worst, exposure:Math.min(1,(c.BLOCK*5+c.ESCALATE)/(5*n))}; });
  return {n, zone, mach};
}
function asProv(z){ const k=(z.src&&z.src.kind)||'law'; return {law:L('law','法规'),site:L('site','场地'),assumed:L('assumed','假设')}[k]||k; }
async function asFp(z){ return 'sha256:'+hex(await sha(new TextEncoder().encode(JSON.stringify({id:z.id,kind:z.kind,d:z.d,band:z.band,shape:z.shape,applies:z.applies}))))}
async function paneAssets(){
  const el=$('pane-assets'); if (!el||!S.run) return;
  const s=S.site, st=asStats(), E=S.ev;
  const fps=await Promise.all(s.zones.map(asFp));
  if (s!==S.site || E!==S.ev) return;
  const assumed=s.zones.filter(z=>z.src&&z.src.kind==='assumed').length;
  const tot={PASS:0,ESCALATE:0,BLOCK:0,UNKNOWN:0}; Object.values(st.mach).forEach(m=>{ for (const k in tot) tot[k]+=m.c[k]; });
  const stages=[
    [L('Register & encode','登记与编码'), L(`${s.zones.length} governed assets · ${s.agents.length} machines · ${assumed} rules still assumed`,`${s.zones.length} 项受治理资产 · ${s.agents.length} 台机器 · ${assumed} 条规则仍为假设`)],
    [L('Enforce at the edge','边缘执行'), L(`${st.n} steps per machine · ${tot.PASS} pass · ${tot.ESCALATE} escalate · ${tot.BLOCK} block · ${tot.UNKNOWN} unknown`,`每台机器 ${st.n} 步 · ${tot.PASS} 通过 · ${tot.ESCALATE} 上报 · ${tot.BLOCK} 阻止 · ${tot.UNKNOWN} 未知`)],
    [L('Prove & attest','证明与认证'), E?L(`Merkle root ${E.root.slice(0,12)}… · signed (ECDSA P-256)`,`默克尔根 ${E.root.slice(0,12)}… · 已签名（ECDSA P-256）`):L('building…','构建中…')],
    [L('Maintain & re-baseline','维护与重定基线'), L('Rule versions fingerprinted; variants in Testfield; earlier versions kept for replay','规则版本已指纹化；变体见测试场；旧版本保留以供回放')]];
  const mrows=s.agents.map(a=>({a,m:st.mach[a.id]})).sort((x,y)=>y.m.exposure-x.m.exposure);
  const zrows=s.zones.map((z,i)=>({z,Z:st.zone[z.id],fp:fps[i]})).sort((x,y)=>y.Z.blk-x.Z.blk||y.Z.enc-x.Z.enc);
  const vcol=v=>({PASS:'#3c4652',ESCALATE:'#b7791f',BLOCK:'#b3412e'}[v]);
  const band=e=>e>=0.10?['BLOCK',L('high','高')]:e>=0.02?['ESCALATE',L('elevated','偏高')]:['PASS',L('low','低')];
  el.innerHTML=`<h2>${L('Assets','资产')}</h2>
   ${s.review?`<p class="rv-sim">${L('Simulation · placeholder rules','模拟 · 占位规则')}</p>`:''}
   <p class="note">${L('The site as an asset register: infrastructure that is governed, machines that act on it, and the proof linking them.','把场地作为资产登记册：受治理的基础设施、在其上行动的机器，以及连接二者的证明。')}</p>
   <ol class="rv">${stages.map((x,i)=>`<li><span class="cap">${i+1} · ${x[0]}</span><div style="font-size:14px">${x[1]}</div></li>`).join('')}</ol>
   <div class="row-b" style="margin-top:10px">${[['register',L('Register','登记册')],['exposure',L('Exposure','风险敞口')]].map(([k,t])=>`<button type="button" class="btn small${AS.view===k?' on':''}" data-asv="${k}">${t}</button>`).join('')}</div>
   ${AS.view==='register'?`
   <span class="cap" style="display:block;margin-top:10px">${L('Governed assets · infrastructure and zones','受治理资产 · 基础设施与区域')}</span>
   <table class="rv-t">${zrows.map(({z,Z,fp})=>`<tr><td><a href="#" data-asz="${z.id}">${esc(LL(z.name))}</a><br><span class="note">${layerName(z.layer)} · ${z.kind==='keepin'?L('keep-in','保持在内'):L('keep-out','保持在外')} · ${z.d||0} m · ${asProv(z)}</span><br><span class="rv-fp" style="font-size:10px">${fp.slice(0,23)}…</span></td>
     <td style="text-align:right;white-space:nowrap">${Z.enc?`<span style="color:${vcol(Z.blk?'BLOCK':'ESCALATE')}">${Z.enc}</span>`:'0'}<br><span class="note">${L('encroachments','侵入')}</span></td></tr>`).join('')}</table>
   <span class="cap" style="display:block;margin-top:10px">${L('Acting assets · machines','行动资产 · 机器')}</span>
   <table class="rv-t">${mrows.map(({a,m})=>`<tr><td><a href="#" data-asa="${a.id}">${esc(a.id)}</a><br><span class="note">${esc(a.type)}</span></td><td style="font-size:12px">${m.c.PASS} / <span style="color:#b7791f">${m.c.ESCALATE}</span> / <span style="color:#b3412e">${m.c.BLOCK}</span> / ${m.c.UNKNOWN}<br><span class="note">${L('pass / escalate / block / unknown','通过 / 上报 / 阻止 / 未知')}</span></td></tr>`).join('')}</table>`
   :`
   <p class="note" style="margin-top:10px">${L('Indicative exposure for operators, asset owners and insurers: an index from 0 to 100, where 100 means every step of the run was blocked; escalate steps weigh one fifth of a block. A screening signal, not an actuarial price.','面向运营方、资产所有者与保险方的指示性风险敞口：指数 0 至 100，100 表示每一步都被阻止；上报计为阻止的五分之一。仅为筛查信号，并非精算定价。')}</p>
   <table class="rv-t"><tr><td class="note">${L('Machine','机器')}</td><td class="note">${L('Exposure','敞口')}</td><td class="note">${L('Closest','最近')}</td></tr>
   ${mrows.map(({a,m})=>{ if(m.c.UNKNOWN) return `<tr><td>${esc(a.id)}</td><td>${vChip("UNKNOWN")}</td><td>—</td></tr>`; const b=band(m.exposure); return `<tr><td>${esc(a.id)}</td><td style="color:${vcol(b[0])}">${(m.exposure*100).toFixed(1)} · ${b[1]}</td><td>${isFinite(m.worst)?m.worst.toFixed(1)+' m':'–'}</td></tr>`; }).join('')}</table>
   <table class="rv-t" style="margin-top:10px"><tr><td class="note">${L('Infrastructure asset','基础设施资产')}</td><td class="note">${L('Blocks','阻止')}</td><td class="note">${L('Machines involved','涉及机器')}</td></tr>
   ${zrows.filter(r=>r.Z.enc).map(({z,Z})=>`<tr><td>${esc(LL(z.name))}</td><td style="color:${Z.blk?'#b3412e':'#141418'}">${Z.blk}</td><td>${[...Z.by].map(esc).join(', ')}</td></tr>`).join('')||`<tr><td colspan="3">${L('No encroachments','无侵入')}</td></tr>`}</table>`}
   <div class="row-b" style="margin-top:10px"><button type="button" class="btn small" data-asx>${L('Export register (JSON)','导出登记册（JSON）')}</button><button type="button" class="btn small" data-asc>${L('Export register (CSV)','导出登记册（CSV）')}</button></div>
   <p class="note">${L('Exports carry rule fingerprints and the evidence root, so an underwriter or auditor can match each line to the sealed run.','导出包含规则指纹与证据根，承保人或审计方可将每行与封存的运行对应。')}</p>`;
  el.querySelectorAll('[data-asv]').forEach(b=>b.onclick=()=>{ AS.view=b.dataset.asv; paneAssets(); });
  el.querySelectorAll('[data-asz]').forEach(a=>a.onclick=e=>{ e.preventDefault(); select('zone',a.dataset.asz,true); });
  el.querySelectorAll('[data-asa]').forEach(a=>a.onclick=e=>{ e.preventDefault(); select('agent',a.dataset.asa,true); });
  const reg={format:'ete.asset-register/0.1', site:s.id, simulation:!!s.review, evidence_root:E?E.root:null, rule_pack:S.packHash||null,
    governed:zrows.map(({z,Z,fp})=>({id:z.id,name:LL(z.name),layer:z.layer,kind:z.kind,setback_m:z.d||0,band_m:z.band||0,provenance:(z.src&&z.src.kind)||'law',fingerprint:fp,encroachments:Z.enc,blocks:Z.blk,machines:[...Z.by]})),
    acting:mrows.map(({a,m})=>({id:a.id,type:a.type,steps:st.n,pass:m.c.PASS,escalate:m.c.ESCALATE,block:m.c.BLOCK,unknown:m.c.UNKNOWN,exposure:m.c.UNKNOWN?null:+m.exposure.toFixed(4),closest_m:isFinite(m.worst)?+m.worst.toFixed(2):null}))};
  el.querySelector('[data-asx]').onclick=()=>save(`ete-assets-${s.id}.json`, JSON.stringify(reg,null,2));
  el.querySelector('[data-asc]').onclick=()=>save(`ete-assets-${s.id}.csv`, ['role,id,name_or_type,kind,setback_m,provenance,fingerprint,pass,escalate,block,encroachments,exposure,unknown']
    .concat(reg.governed.map(g=>`governed,${g.id},"${g.name.replace(/"/g,'""')}",${g.kind},${g.setback_m},${g.provenance},${g.fingerprint},,,${g.blocks},${g.encroachments},,`))
    .concat(reg.acting.map(a=>`acting,${a.id},${a.type},,,,,${a.pass},${a.escalate},${a.block},,${a.exposure??''},${a.unknown}`)).join('\n'));
}

/* Model tab: the dual-path design from core_stack10. Geometry decides on the fast path; the GNN advises on a separate path.
   Shows the model card with an honest status, and fingerprints a loaded ONNX file so evidence records can name it. */
const MODEL={name:null, fp:null, size:null};
function paneModel(){
  const el=$('pane-model'); if (!el) return;
  const machine=S.sel?.kind==='agent'?S.sel.id:grAgent();
  const row=S.run?.rows[machine]?.[S.k];
  const st=(ok,en,zh)=>`<span style="font:10px var(--mono);letter-spacing:.06em;text-transform:uppercase;color:${ok==='done'?'#3c4652':ok==='part'?'#b7791f':'#b3412e'}">${L(en,zh)}</span>`;
  const card=[
    [L('Architecture','架构'), L('Multi-task graph neural network (NNConv, GATv2 or EdgeConv), 9 node and 6 edge features, LoRA adapters','多任务图神经网络（NNConv、GATv2 或 EdgeConv），9 维节点与 6 维边特征，LoRA 适配器'), st('done','built','已构建')],
    [L('Outputs','输出'), L('Breach probability, predicted stretch, 16-value embedding','越界概率、预测拉伸、16 维嵌入'), st('done','built','已构建')],
    [L('Training data','训练数据'), L('Synthetic AIS tracks. Field accuracy remains unverified.','合成 AIS 轨迹。现场精度尚未验证。'),st('part','synthetic','合成')],
    [L('ONNX parity','ONNX 一致性'), L('Core tests compare PyTorch and ONNX Runtime over 20 graphs within 0.0001.','核心测试在 20 个图上比较 PyTorch 与 ONNX Runtime，误差在 0.0001 以内。'),st('done','tested','已测试')],
    [L('Advisory path','建议路径'), L('The core ignores stale advice. A measured breach takes priority.','核心忽略过期建议，实测越界优先。'),st('done','core','核心')],
    [L('Runtime','运行时'), L('The browser can fingerprint an ONNX file. Only geometry and observation quality feed this replay.','浏览器可计算 ONNX 文件指纹。本回放只使用几何与观测质量。'),st('part','review','审查')]];
  el.innerHTML=`<h2>${L('Model','模型')}</h2>
   <p class="note">${L('Two paths. Geometry decides on the fast path, on every step. The neural network advises on a separate path and can raise attention earlier; it never changes a verdict.','两条路径。几何在快路径上逐步做出判定。神经网络在独立路径上提供建议，可更早提醒；它从不改变判定。')}</p>
   <ol class="rv">
    <li><span class="cap">${L('Fast path · deterministic','快路径 · 确定性')}</span>
      ${row?`<div class="rv-verdict" style="color:${{PASS:'#3c4652',ESCALATE:'#b7791f',BLOCK:'#b3412e'}[row.worst.v]}">${row.worst.v}</div><p class="note">${L('Kernel verdict at','内核判定于')} t = ${S.t.toFixed(0)} s · ${S.ev?L('signed into the evidence chain','签入证据链'):L('sealing…','封存中…')}</p>`:''}</li>
    <li><span class="cap">${L('Advisory path · neural network','建议路径 · 神经网络')}</span>
      <p style="font-size:14px;margin:4px 0">${MODEL.fp?L(`Loaded: ${esc(MODEL.name)} (${(MODEL.size/1024).toFixed(1)} KB). This local fingerprint is separate from signed decisions.`,`已载入：${esc(MODEL.name)}（${(MODEL.size/1024).toFixed(1)} KB）。本地指纹与签名判定分开保存。`):L('No advisory model loaded. Verdicts come from geometry alone.','未载入建议模型。判定仅来自几何。')}</p>
      ${MODEL.fp?`<p class="rv-fp">${MODEL.fp}</p><p class="note">${L('Forecasts appear here once the model is trained on real labelled tracks and runs in the hosted app.','模型在真实标注轨迹上训练并在托管版运行后，预测将显示于此。')}</p>`:''}
      <div class="row-b"><label class="btn small" style="cursor:pointer">${L('Load model (.onnx)','载入模型（.onnx）')}<input type="file" accept=".onnx" id="md-file" hidden></label>${MODEL.fp?`<button type="button" class="btn small" id="md-clear">${L('Unload','卸载')}</button>`:''}</div></li>
   </ol>
   <span class="cap" style="display:block;margin-top:12px">${L('Model card · core_stack10','模型卡 · core_stack10')}</span>
   <table class="rv-t">${card.map(r=>`<tr><td style="width:30%">${r[0]}</td><td>${r[1]}</td><td style="text-align:right">${r[2]}</td></tr>`).join('')}</table>
   <p class="note">${L('This view is for review only. The core’s advisory path is separate from the studio.','此视图仅供审查。核心建议路径独立于工作室。')}</p>`;
  $('md-file').onchange=async e=>{ const f=e.target.files[0]; if (!f) return; const buf=await f.arrayBuffer(); MODEL.name=f.name; MODEL.size=f.size; MODEL.fp='sha256:'+hex(await crypto.subtle.digest('SHA-256',buf)); paneModel(); };
  const c=$('md-clear'); if (c) c.onclick=()=>{ MODEL.name=MODEL.fp=MODEL.size=null; paneModel(); };
}
const _seekMd=seek; seek=function(k){ _seekMd(k); if (S.tab==='model') paneModel(); };

/* Route tab: Riemannian distance field and geodesic flow on the loaded site.
   Method: A Riemannian Take on Distance Fields and Geodesic Flows in Robotics (Li et al., arXiv:2412.05197).
   Our implementation: isotropic metric G(q) = I / s(q)^2 with the obstacle speed field of the paper's tutorial,
   s = s_min + (1 - s_min) * smoothstep(clearance / d_safe); solved on a grid with Dijkstra over a 32-direction stencil.
   Advisory only: the kernel's signed clearance still decides PASS / ESCALATE / BLOCK. */
const RT={site:null, ag:null, U:null, par:null, nx:0, ny:0, h:4, x0:0, y0:0, src:null, pick:null, smin:0.2, dsafe:10, wall:0.05, ms:0};
function rtAgent(){ const s=S.site; return (s.review&&s.review.agent)||(s.agents.find(a=>a.type!=='vessel')||s.agents[0]).id; }
function rtZones(){ const ag=S.site.agents.find(a=>a.id===RT.ag); const ty=ag&&ag.type;
  return S.site.zones.filter(z=>(z.kind==='keepin'||z.kind==='keepout') && (!z.applies||!ty||z.applies.includes(ty)||z.applies.includes('boat'))); }
function rtClear(p,zs){ let c=1e9;
  for (const z of zs){ const q=rvDist(p,z.shape); const raw=z.kind==='keepin'?(q.inside?q.d:-q.d):(q.inside?-q.d:q.d); c=Math.min(c, raw-(z.d||0)); }
  return c; }
function rtSpeed(c){ if (c<0) return RT.wall; const x=Math.max(0,Math.min(1,c/RT.dsafe)); return RT.smin+(1-RT.smin)*x*x*(3-2*x); }
function rtStencil(r){ const g=(a,b)=>b?g(b,a%b):a, v=[]; for(let i=-r;i<=r;i++) for(let j=-r;j<=r;j++) if((i||j)&&g(Math.abs(i),Math.abs(j))===1) v.push([i,j]); return v; }
function rtSolve(){
  const t0=performance.now(), s=S.site, [ex0,ey0,ex1,ey1]=s.extent, h=RT.h;
  RT.site=s.id; RT.ag=rtAgent(); RT.x0=ex0; RT.y0=ey0; RT.nx=Math.ceil((ex1-ex0)/h); RT.ny=Math.ceil((ey1-ey0)/h);
  const nx=RT.nx, ny=RT.ny, N=nx*ny, zs=rtZones(), sp=new Float32Array(N), cl=new Float32Array(N);
  for (let j=0;j<ny;j++) for (let i=0;i<nx;i++){ const p=[ex0+(i+.5)*h, ey0+(j+.5)*h], c=rtClear(p,zs); cl[j*nx+i]=c; sp[j*nx+i]=rtSpeed(c); }
  const rows=S.run.rows[RT.ag]; const home=[rows[0].pose[1],rows[0].pose[2]]; RT.src=home;
  const U=new Float64Array(N).fill(Infinity), par=new Int32Array(N).fill(-1), done=new Uint8Array(N);
  const cellOf=p=>Math.max(0,Math.min(ny-1,Math.floor((p[1]-ey0)/h)))*nx+Math.max(0,Math.min(nx-1,Math.floor((p[0]-ex0)/h)));
  const st=rtStencil(3), heap=[]; const push=(d,k)=>{ heap.push([d,k]); let i=heap.length-1; while(i>0){ const p=(i-1)>>1; if(heap[p][0]<=heap[i][0]) break; [heap[p],heap[i]]=[heap[i],heap[p]]; i=p; } };
  const pop=()=>{ const top=heap[0], last=heap.pop(); if (heap.length){ heap[0]=last; let i=0; for(;;){ const l=2*i+1, r=l+1; let m=i; if(l<heap.length&&heap[l][0]<heap[m][0]) m=l; if(r<heap.length&&heap[r][0]<heap[m][0]) m=r; if(m===i) break; [heap[m],heap[i]]=[heap[i],heap[m]]; i=m; } } return top; };
  const s0=cellOf(home); U[s0]=0; push(0,s0);
  while (heap.length){ const [d,k]=pop(); if (done[k]) continue; done[k]=1; const i=k%nx, j=(k/nx)|0;
    for (const [di,dj] of st){ const a=i+di, b=j+dj; if (a<0||b<0||a>=nx||b>=ny) continue; const q=b*nx+a; if (done[q]) continue;
      const len=Math.hypot(di,dj)*h, w=len*0.5*(1/sp[k]+1/sp[q]), nd=d+w; if (nd<U[q]){ U[q]=nd; par[q]=k; push(nd,q); } } }
  RT.U=U; RT.par=par; RT.cl=cl; RT.cellOf=cellOf; RT.ms=performance.now()-t0;
}
function rtPath(p){ const nx=RT.nx, h=RT.h; let k=RT.cellOf(p); const out=[p.slice()]; let n=0;
  while (k>=0 && RT.par[k]>=0 && n++<20000){ k=RT.par[k]; out.push([RT.x0+(k%nx+.5)*h, RT.y0+(((k/nx)|0)+.5)*h]); }
  out.push(RT.src.slice()); return out; }
function rtStats(path){ const zs=rtZones(); let L=0, minc=1e9; const band=Math.min(...zs.map(z=>z.band||10));
  for (let i=1;i<path.length;i++) L+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);
  for (const p of path) minc=Math.min(minc, rtClear(p,zs));
  return {L, minc, v:minc<0?'BLOCK':minc<band?'ESCALATE':'PASS', band}; }
function paneRoute(){
  const el=$('pane-route'); if (!el || !S.run) return;
  if (RT.site!==S.site.id || !RT.U) rtSolve();
  const rows=S.run.rows[RT.ag], k=Math.min(S.k,rows.length-1), now=[rows[k].pose[1],rows[k].pose[2]];
  const from=RT.pick||now, path=rtPath(from), stt=rtStats(path), straight=Math.hypot(from[0]-RT.src[0],from[1]-RT.src[1]);
  const [ex0,ey0,ex1,ey1]=S.site.extent, Wd=ex1-ex0, Hd=ey1-ey0, X=x=>x-ex0, Y=y=>ey1-y;
  // distance field as contour bands, sampled every second cell
  let fin=0; for (const u of RT.U) if (isFinite(u)&&u>fin) fin=u;
  const step=2, cells=[]; const lv=u=>Math.floor(u/25);
  for (let j=0;j<RT.ny;j+=step) for (let i=0;i<RT.nx;i+=step){ const u=RT.U[j*RT.nx+i]; if(!isFinite(u)) continue; const c=RT.cl[j*RT.nx+i];
    const t=Math.min(1,u/fin), band=lv(u)%2; const fill=c<0?'#f7ecec':`hsl(${268-t*40} ${45+band*12}% ${96-t*30-band*3}%)`;
    cells.push(`<rect x="${(RT.x0+i*RT.h-ex0).toFixed(1)}" y="${(ey1-(RT.y0+(j+step)*RT.h)).toFixed(1)}" width="${RT.h*step+.4}" height="${RT.h*step+.4}" fill="${fill}"/>`); }
  const zs=rtZones(), zsvg=zs.map(z=>{ const sh=z.shape, st=z.kind==='keepin'?'stroke="#3c4652" stroke-dasharray="6 4"':'stroke="#b3412e"';
    if (sh.t==='circle') return `<circle cx="${X(sh.cx)}" cy="${Y(sh.cy)}" r="${sh.r}" fill="none" ${st} stroke-width="1.5"/>`;
    const P=rvPoly(sh); return `<polygon points="${P.map(p=>X(p[0])+','+Y(p[1])).join(' ')}" fill="none" ${st} stroke-width="1.5"/>`; }).join('');
  const trk=rows.map(r=>X(r.pose[1])+','+Y(r.pose[2])).join(' ');
  const gp=path.map(p=>X(p[0]).toFixed(1)+','+Y(p[1]).toFixed(1)).join(' ');
  const vc={PASS:'#2f5a2a',ESCALATE:'#7a5313',BLOCK:'#8c2a20'}[stt.v];
  el.innerHTML=`<h2>${L('Route','路线')}</h2>
   <p class="rv-sim">${L('Advisory · simulation · placeholder rules','建议 · 模拟 · 占位规则')}</p>
   <p class="note">${L('The lowest-cost lawful way home from any point, from a Riemannian distance field over the site. Motion near a rule boundary costs more, inside a restricted zone far more. Click the map to pick a point; otherwise it follows the vessel.','基于场地黎曼距离场，从任意点返回的最低代价合规路线。靠近规则边界的移动代价更高，进入受限区代价高得多。点击地图选点；否则跟随船只。')}</p>
   <svg id="rt-map" viewBox="0 0 ${Wd} ${Hd}" style="width:100%;height:auto;border:1px solid var(--line,#ddd);border-radius:8px;cursor:crosshair;display:block">
     <g shape-rendering="crispEdges">${cells.join('')}</g>${zsvg}
     <polyline points="${trk}" fill="none" stroke="#5d566a" stroke-width="1" stroke-opacity=".55"/>
     <polyline points="${gp}" fill="none" stroke="#7a3fc4" stroke-width="3.2" stroke-linejoin="round"/>
     <circle cx="${X(RT.src[0])}" cy="${Y(RT.src[1])}" r="6" fill="#fff" stroke="#16121c" stroke-width="2"/>
     <circle cx="${X(from[0])}" cy="${Y(from[1])}" r="6" fill="#7a3fc4" stroke="#fff" stroke-width="2"/>
   </svg>
   <div class="row-b" style="margin-top:8px">${RT.pick?`<button type="button" class="btn" id="rt-follow">${L('Follow the vessel','跟随船只')}</button>`:''}</div>
   <dl class="rv-kv">
     <dt>${L('Route home','返航路线')}</dt><dd>${stt.L.toFixed(0)} m · ${L('straight line','直线')} ${straight.toFixed(0)} m</dd>
     <dt>${L('Closest approach to a rule','与规则最近距离')}</dt><dd>${stt.minc.toFixed(1)} m ${L('beyond setbacks','（扣除退距后）')}</dd>
     <dt>${L('Kernel check of the route','内核对路线的检查')}</dt><dd><b style="color:${vc}">${stt.v}</b> · ${L('caution band','警戒带')} ${stt.band} m</dd>
     <dt>${L('Metric','度量')}</dt><dd>G(q) = I / s(q)², s_min ${RT.smin}, d_safe ${RT.dsafe} m, ${L('inside a restricted zone','受限区内')} s = ${RT.wall}</dd>
     <dt>${L('Solver','求解器')}</dt><dd>${L('Grid','网格')} ${RT.nx}×${RT.ny} · ${RT.h} m · ${L('32 directions','32 方向')} · ${RT.ms.toFixed(0)} ms</dd>
   </dl>
   <p class="note">${L('Method: A Riemannian Take on Distance Fields and Geodesic Flows in Robotics, Li et al., arXiv:2412.05197. The route is advice; the kernel’s signed clearance decides every verdict.','方法：《A Riemannian Take on Distance Fields and Geodesic Flows in Robotics》，Li 等，arXiv:2412.05197。路线仅为建议；每个判定由内核的带符号间距决定。')}</p>`;
  const svg=$('rt-map'); svg.onclick=e=>{ const r=svg.getBoundingClientRect(); RT.pick=[ex0+(e.clientX-r.left)/r.width*Wd, ey1-(e.clientY-r.top)/r.height*Hd]; paneRoute(); };
  const f=$('rt-follow'); if (f) f.onclick=()=>{ RT.pick=null; paneRoute(); };
}
const _seekRt=seek; seek=function(k){ _seekRt(k); if (S.tab==='route' && !RT.pick) paneRoute(); };

/* Habitat view + tab: space architecture instrument inside the studio.
   Emulates a lunar or orbital habitat under extreme conditions and reads it through four fields
   modelled on spatial cognition: direction (head-direction cells), map (grid / place cells, space syntax),
   threat (amygdala, prospect-refuge), harmony (Kuramoto coupling of crew circadian clocks).
   Design-time proxies only. The neural channel is a simulated stub and never assesses a person. */
const HB_MOD = {
  shelter:{n:['Storm shelter','避难舱'],fn:'shelter',win:0,occ:0.02,col:0x8a6f2e},
  node1:{n:['Node 1','节点一'],fn:'node',win:0,occ:0.03,col:0x8a8b90},
  node2:{n:['Node 2','节点二'],fn:'node',win:0,occ:0.03,col:0x8a8b90},
  hab1:{n:['Crew quarters A','乘员舱甲'],fn:'hab',win:0.4,occ:0.22,col:0x3c6fb8},
  hab2:{n:['Crew quarters B','乘员舱乙'],fn:'hab',win:0.4,occ:0.18,col:0x3c6fb8},
  lab:{n:['Laboratory','实验舱'],fn:'lab',win:0.3,occ:0.14,col:0xb08a2e},
  green:{n:['Greenhouse','温室'],fn:'green',win:0.9,occ:0.08,col:0x4f8f6a},
  commons:{n:['Commons and galley','公共与餐厨'],fn:'commons',win:0.8,occ:0.14,col:0xe07a1f},
  med:{n:['Medical','医疗舱'],fn:'med',win:0.2,occ:0.03,col:0xb3412e},
  work:{n:['Workshop','工坊'],fn:'work',win:0.2,occ:0.07,col:0x55565c},
  airlock:{n:['Airlock','气闸'],fn:'airlock',win:0.1,occ:0.03,col:0x3a3b40},
  dock:{n:['Rover dock','月球车坞'],fn:'dock',win:0.3,occ:0.03,col:0x3a3b40}
};
const HB_IDS = Object.keys(HB_MOD);
const HB_LAY = {
  ring:{pos:{shelter:[0,0],node1:[12,0],node2:[-12,0],hab1:[12,12],hab2:[12,-12],lab:[-12,12],green:[-12,-12],commons:[24,0],med:[0,12],work:[0,-12],airlock:[36,0],dock:[-24,0]},
        up:null,
        edges:[['shelter','node1'],['shelter','node2'],['node1','hab1'],['node1','hab2'],['node1','commons'],['node2','lab'],['node2','green'],['node2','dock'],['commons','airlock'],['med','shelter'],['work','shelter'],['hab1','med'],['lab','med'],['hab2','work'],['green','work']]},
  spine:{pos:{dock:[-60,0],green:[-48,0],lab:[-36,0],node2:[-24,0],work:[-12,0],shelter:[0,0],med:[12,0],node1:[24,0],hab1:[36,0],hab2:[48,0],commons:[60,0],airlock:[72,0]},
        up:{dock:[0,0,1],green:[0,1,0],lab:[0,0,1],node2:[0,1,0],work:[0,0,-1],shelter:[0,0,1],med:[0,-1,0],node1:[0,0,1],hab1:[0,1,0],hab2:[0,0,1],commons:[0,0,1],airlock:[0,-1,0]},
        edges:[['dock','green'],['green','lab'],['lab','node2'],['node2','work'],['work','shelter'],['shelter','med'],['med','node1'],['node1','hab1'],['hab1','hab2'],['hab2','commons'],['commons','airlock']]}
};
const HB = {on:false, ctx:'lunar', lay:'ring', scn:'nominal', dep:'lab', crew:6, light:0.5, land:true, neuro:false, seed:20261210,
  pick:null, res:null, F:null, digest:'', R:null, scene:null, cam:null, group:null, meshes:{}, orb:{th:-0.9,ph:0.95,r:95}};
const HBC = {calm:0x3c4652, tense:0xb7791f, threat:0xb3412e, path:0x7a3fc4};

/* ---------- helpers ---------- */
function hbRng(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function hbGauss(r){ let u=0,v=0; while(u===0) u=r(); while(v===0) v=r(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); }
const hbDot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function hbUps(){ const o={}; HB_IDS.forEach(i=>o[i]=(HB.ctx==='lunar'||!HB_LAY[HB.lay].up)?[0,0,1]:HB_LAY[HB.lay].up[i]); return o; }
function hbClosed(){ return HB.scn==='depress'?HB.dep:null; }
function hbEdges(closed){ return HB_LAY[HB.lay].edges.filter(e=>!(closed&&(e[0]===closed||e[1]===closed))); }
function hbLen(e){ const P=HB_LAY[HB.lay].pos, a=P[e[0]], b=P[e[1]]; return Math.hypot(a[0]-b[0],a[1]-b[1]); }
function hbDijkstra(src, closed){
  const A={}; HB_IDS.forEach(i=>A[i]=[]); hbEdges(closed).forEach(e=>{ const w=hbLen(e); A[e[0]].push([e[1],w]); A[e[1]].push([e[0],w]); });
  const d={}, prev={}; HB_IDS.forEach(i=>{ d[i]=Infinity; prev[i]=null; }); d[src]=0;
  const Q=new Set(HB_IDS.filter(i=>i!==closed));
  while (Q.size){ let u=null; Q.forEach(q=>{ if(u===null||d[q]<d[u]) u=q; }); if (d[u]===Infinity) break; Q.delete(u);
    A[u].forEach(([v,w])=>{ if (d[u]+w<d[v]){ d[v]=d[u]+w; prev[v]=u; } }); }
  return {d, prev}; }
function hbPath(prev, t){ const p=[]; let c=t; while(c){ p.unshift(c); c=prev[c]; } return p; }
function hbDisjoint(s, t, closed){ // undirected unit-capacity max flow (independent routes to shelter)
  const E=hbEdges(closed), cap={}, k=(a,b)=>a+'|'+b, nb={}; HB_IDS.forEach(i=>nb[i]=new Set());
  E.forEach(([a,b])=>{ cap[k(a,b)]=(cap[k(a,b)]||0)+1; cap[k(b,a)]=(cap[k(b,a)]||0)+1; nb[a].add(b); nb[b].add(a); });
  let flow=0;
  for(;;){ const par={[s]:s}, q=[s]; while(q.length && !(t in par)){ const u=q.shift(); nb[u].forEach(v=>{ if(!(v in par)&&cap[k(u,v)]>0){ par[v]=u; q.push(v); } }); }
    if (!(t in par)) break; let v=t; while(v!==s){ const u=par[v]; cap[k(u,v)]--; cap[k(v,u)]=(cap[k(v,u)]||0)+1; v=u; } if (++flow>=4) break; }
  return flow; }
function hbMoonSite(){ return S.site && S.site.id==='moon'; }
function hbEjectaLeft(){ return Math.max(60, 300-(S.t||0)); } // the moon site's lander descends at t = 300 s
function hbHazard(id){
  if (HB.scn==='spe') return id==='shelter'?0:(HB_MOD[id].win>0.5?0.9:0.6);
  if (HB.scn==='ejecta') return id==='shelter'?0:(HB_MOD[id].win>0.5?0.85:id==='airlock'||id==='dock'?0.7:0.4);
  if (HB.scn==='depress') return id===HB.dep?1:(HB_LAY[HB.lay].edges.some(e=>e.includes(HB.dep)&&e.includes(id))?0.5:0.15);
  if (HB.scn==='isolation') return 0.35;
  if (HB.scn==='night') return 0.2;
  return 0.05; }
function hbArousal(){ // simulated signal: deterministic from scenario and seed, so a run can be recomputed
  const base={nominal:0.42,night:0.5,isolation:0.62,spe:0.74,ejecta:0.7,depress:0.8}[HB.scn]||0.5;
  const r=hbRng(HB.seed+31); return Math.max(0,Math.min(1,base+0.05*hbGauss(r))); }

/* ---------- the four fields ---------- */
function hbFields(){
  const U=hbUps(), E=hbEdges(null);
  let c=0; E.forEach(e=>{ c+=(1+hbDot(U[e[0]],U[e[1]]))/2; }); const C=c/E.length;
  let clo=0; HB_IDS.forEach(i=>{ const {d}=hbDijkstra(i,null); let s=0; HB_IDS.forEach(j=>{ if(j!==i) s+=d[j]; }); clo+=(HB_IDS.length-1)/s; }); clo/=HB_IDS.length;
  const N=Math.min(1,clo*14)*(HB.land?1:0.7);
  const closed=hbClosed(), sh=hbDijkstra('shelter',closed); let dmax=0; HB_IDS.forEach(i=>{ if(isFinite(sh.d[i])) dmax=Math.max(dmax,sh.d[i]); });
  const ar=HB.neuro?hbArousal():0.5, per={}; let A=0, occ=0;
  HB_IDS.forEach(i=>{ const ex=i==='shelter'?4:(i===closed?0:hbDisjoint(i,'shelter',closed));
    const far=isFinite(sh.d[i])?sh.d[i]/Math.max(dmax,1):1.3;
    let a=0.45*hbHazard(i)+0.2*(1-HB_MOD[i].win)+0.2*far+0.15*(ex===0?1.5:1/ex); a*=1+0.6*(ar-0.5);
    per[i]={a:Math.max(0,Math.min(1.2,a)), ex, dist:sh.d[i], prev:sh.prev};
    A+=per[i].a*HB_MOD[i].occ; occ+=HB_MOD[i].occ; });
  return {C, N, A:A/occ, H:hbHarmony(), per, ar}; }
function hbHarmony(){
  const r=hbRng(HB.seed+7), n=HB.crew, night=HB.scn==='night', iso=HB.scn==='isolation';
  const w0=2*Math.PI/24, sig=night?0.06:0.02, w=[]; for(let i=0;i<n;i++) w.push(w0*(1+sig*hbGauss(r)));
  const {d}=hbDijkstra('commons',null); let s=0; HB_IDS.forEach(j=>{ if(j!=='commons') s+=d[j]; });
  const cc=Math.min(1,((HB_IDS.length-1)/s)*14), K=0.03*HB.light*(iso?0.8:1)*(0.5+0.5*cc)*(night?1:1.2);
  const th=[]; for(let i=0;i<n;i++) th.push(r()*0.6);
  const dt=0.5, steps=30*48; let acc=0, cnt=0;
  for (let k=0;k<steps;k++){ let cx=0, sy=0; for(let i=0;i<n;i++){ cx+=Math.cos(th[i]); sy+=Math.sin(th[i]); }
    const R=Math.hypot(cx,sy)/n, psi=Math.atan2(sy,cx); if (k>steps-10*48){ acc+=R; cnt++; }
    for(let i=0;i<n;i++) th[i]+=dt*(w[i]+K*R*Math.sin(psi-th[i])); }
  return acc/cnt; }
function hbLimit(){ return HB.scn==='depress'?120:HB.scn==='ejecta'?hbEjectaLeft():1200; }
function hbEmulate(F){
  const r=hbRng(HB.seed), U=hbUps(), runs=2000, closed=hbClosed(), speed=HB.ctx==='lunar'?0.8:0.5, sp=hbDijkstra('shelter',closed), lim=hbLimit();
  const cum=[]; let tot=0; HB_IDS.forEach(i=>{ tot+=HB_MOD[i].occ; cum.push([i,tot]); });
  const pick=()=>{ const x=r()*tot; for (const [i,c] of cum) if (x<=c) return i; return 'hab1'; };
  const times=[]; let ok=0, cut=0;
  for (let k=0;k<runs;k++){
    let st=pick(), t=Math.exp(Math.log(HB.scn==='depress'?20:60)+0.5*hbGauss(r));
    if (closed && st===closed){ const nb=HB_LAY[HB.lay].edges.filter(e=>e.includes(closed)).map(e=>e[0]===closed?e[1]:e[0]);
      st=nb.reduce((b,v)=>sp.d[v]<sp.d[b]?v:b, nb[0]); t+=8+hbLen([closed,st])/speed; }
    if (!isFinite(sp.d[st])){ cut++; times.push(Infinity); continue; }
    const p=hbPath(sp.prev,st).reverse();
    for (let j=0;j<p.length-1;j++){ const flip=(1-hbDot(U[p[j]],U[p[j+1]]))/2; t+=hbLen([p[j],p[j+1]])/speed+15+40*flip*(HB.land?0.7:1); }
    t*=1+0.35*F.per[st].a; times.push(t); if (t<=lim) ok++; }
  return {times, ok, cut, runs, limit:lim}; }

/* ---------- 3D view ---------- */
function hbInitGL(){
  if (HB.R) return; const cv=$('habgl');
  HB.R=new THREE.WebGLRenderer({canvas:cv, antialias:true}); HB.R.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  HB.scene=new THREE.Scene(); HB.scene.background=new THREE.Color(0xffffff);
  HB.cam=new THREE.PerspectiveCamera(40,1,0.1,2000);
  HB.scene.add(new THREE.HemisphereLight(0xffffff,0xd8d2c4,0.95)); const dl=new THREE.DirectionalLight(0xffffff,0.55); dl.position.set(40,-30,80); HB.scene.add(dl);
  HB.group=new THREE.Group(); HB.scene.add(HB.group);
  let drag=null;
  cv.addEventListener('pointerdown',e=>{ drag={x:e.clientX,y:e.clientY,m:false}; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove',e=>{ if(!drag) return; const dx=e.clientX-drag.x, dy=e.clientY-drag.y; if (Math.abs(dx)+Math.abs(dy)>3) drag.m=true;
    HB.orb.th-=dx*0.008; HB.orb.ph=Math.max(0.15,Math.min(1.45,HB.orb.ph-dy*0.008)); drag.x=e.clientX; drag.y=e.clientY; hbDraw(); });
  cv.addEventListener('pointerup',e=>{ if (drag && !drag.m) hbPickAt(e); drag=null; });
  cv.addEventListener('wheel',e=>{ e.preventDefault(); HB.orb.r=Math.max(40,Math.min(240,HB.orb.r*(1+e.deltaY*0.001))); hbDraw(); },{passive:false});
  new ResizeObserver(()=>{ if (HB.on) hbResize(); }).observe($('hab'));
}
function hbResize(){ const box=$('hab'), w=box.clientWidth, h=box.clientHeight; if (!w||!h) return; HB.R.setSize(w,h,false); HB.cam.aspect=w/h; HB.cam.updateProjectionMatrix(); hbDraw(); }
function hbPickAt(e){ const cv=$('habgl'), r=cv.getBoundingClientRect(), m=new THREE.Vector2(((e.clientX-r.left)/r.width)*2-1, -((e.clientY-r.top)/r.height)*2+1);
  const rc=new THREE.Raycaster(); rc.setFromCamera(m,HB.cam); const hit=rc.intersectObjects(Object.values(HB.meshes))[0];
  HB.pick=hit?hit.object.userData.id:null; hbOut(); }
function hbBuild(){
  if (!HB.R) return; const G=HB.group; while (G.children.length) G.remove(G.children[0]); HB.meshes={};
  const L0=HB_LAY[HB.lay], U=hbUps(), xs=HB_IDS.map(i=>L0.pos[i][0]), cx=(Math.min(...xs)+Math.max(...xs))/2; HB.cx=cx;
  if (HB.ctx==='lunar'){ const g=new THREE.Mesh(new THREE.CircleGeometry(HB.lay==='spine'?95:60,64), new THREE.MeshLambertMaterial({color:0xf4efe4})); g.position.z=-3.2; G.add(g); }
  L0.edges.forEach(e=>{ const a=L0.pos[e[0]], b=L0.pos[e[1]];
    const ln=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a[0]-cx,a[1],0),new THREE.Vector3(b[0]-cx,b[1],0)]), new THREE.LineBasicMaterial({color:0x141418}));
    ln.userData={edge:e}; G.add(ln); });
  HB_IDS.forEach(i=>{ const p=L0.pos[i], r=i==='shelter'?4.2:(HB_MOD[i].fn==='node'?2.4:3.4);
    const geo=HB_MOD[i].fn==='node'?new THREE.SphereGeometry(r,24,16):new THREE.CylinderGeometry(r,r,7,28);
    const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color:HBC.calm,transparent:true,opacity:0.92})); m.position.set(p[0]-cx,p[1],0);
    const u=new THREE.Vector3(...U[i]); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),u); m.userData={id:i}; G.add(m); HB.meshes[i]=m;
    const ed=new THREE.LineSegments(new THREE.EdgesGeometry(geo,30), new THREE.LineBasicMaterial({color:i==='shelter'?0x141418:0x9a9ba0})); ed.position.copy(m.position); ed.quaternion.copy(m.quaternion); G.add(ed);
    G.add(new THREE.ArrowHelper(u,new THREE.Vector3(p[0]-cx,p[1],0),r+5,0x141418,1.6,1.1));
    if (HB.land){ const lm=new THREE.Mesh(new THREE.BoxGeometry(1.6,1.6,1.6),new THREE.MeshLambertMaterial({color:HB_MOD[i].col})); lm.position.set(p[0]-cx+r+1.6,p[1],0); G.add(lm); } });
  Object.assign(HB.orb, HB.lay==='spine'?{th:-1.35,ph:0.95,r:205}:{th:-0.9,ph:0.95,r:95});
}
function hbColour(F){
  if (!HB.R) return; const closed=hbClosed();
  HB_IDS.forEach(i=>{ const m=HB.meshes[i]; if (!m) return; const a=F.per[i].a;
    m.material.color.setHex(i===closed?HBC.threat:a<0.35?HBC.calm:a<0.6?HBC.tense:HBC.threat); m.material.opacity=i===closed?0.3:(HB.pick&&HB.pick!==i?0.6:0.92); });
  HB.group.children.forEach(o=>{ if (o.userData&&o.userData.edge){ const e=o.userData.edge; o.material.color.setHex(closed&&e.includes(closed)?HBC.threat:0x141418); } });
  const old=HB.group.getObjectByName('hb-path'); if (old) HB.group.remove(old);
  if (HB.pick && HB.pick!=='shelter' && HB.pick!==closed && isFinite(F.per[HB.pick].dist)){
    const P=HB_LAY[HB.lay].pos, pts=hbPath(F.per[HB.pick].prev,HB.pick).map(id=>new THREE.Vector3(P[id][0]-HB.cx,P[id][1],5.5));
    const curve=new THREE.CatmullRomCurve3(pts,false,'catmullrom',0.01);
    const tube=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(8,pts.length*12),0.7,8,false), new THREE.MeshLambertMaterial({color:HBC.path}));
    tube.name='hb-path'; HB.group.add(tube); }
  $('hab-tag').textContent=(HB.ctx==='lunar'?(hbMoonSite()?L('Lunar south pole base · Habitat zone','月球南极基地 · 居住舱区'):L('Lunar surface','月面')):L('Low orbit','近地轨道'))+' · '+(HB.lay==='ring'?L('Ring','环形'):L('Spine','脊形'))+(closed?' · '+LL(HB_MOD[closed].n)+' '+L('depressurised','失压'):'');
  hbDraw(); }
function hbDraw(){ if (!HB.R||!HB.on) return; const {th,ph,r}=HB.orb; HB.cam.position.set(r*Math.sin(ph)*Math.cos(th), r*Math.sin(ph)*Math.sin(th), r*Math.cos(ph)); HB.cam.up.set(0,0,1); HB.cam.lookAt(0,0,0); HB.R.render(HB.scene,HB.cam); }

/* ---------- pane ---------- */
function hbSeg(key, opts){ return `<div class="hb-seg" data-hbseg="${key}">${opts.map(([v,t])=>`<button type="button" class="${HB[key]===v?'on':''}" data-v="${v}">${t}</button>`).join('')}</div>`; }
function paneHabitat(){
  const el=$('pane-habitat'); if (!el) return;
  if (HB.scn==='ejecta' && !(hbMoonSite() && HB.ctx==='lunar')) HB.scn='nominal';
  const scn=[['nominal',L('Nominal day','常规日')],['spe',L('Solar particle event: 20 min to shelter','太阳粒子事件：20 分钟内入避难舱')],['depress',L('Depressurisation of one module','单舱失压')],['night',L('Lunar night, 14 days without sun','月夜：14 天无日照')],['isolation',L('Communications blackout','通信中断')]];
  if (hbMoonSite() && HB.ctx==='lunar') scn.splice(2,0,['ejecta',L('Lander descent on the site timeline (t = 300 s)','场地时间线上的着陆器下降（t = 300 秒）')]);
  el.innerHTML=`<h2>${L('Habitat','栖息地')}</h2>
   <p class="rv-sim">${L('Design proxies · simulation · illustrative values','设计代理 · 模拟 · 示意数值')}</p>
   <p class="note">${L('Information is no longer scarce. In a habitat what is scarce is knowing where you are, where safety is, and staying in tune with the crew. Four fields read the habitat as people orient and feel safe.','信息不再稀缺。在栖息地里，稀缺的是方位感、安全感，以及与乘员保持调和。四个场按人的定向与安全感读取栖息地。')}</p>
   <div class="hb-ctl">
    <span class="cap">${L('Context','情境')}</span>${hbSeg('ctx',[['lunar',L('Lunar surface','月面')],['orbital',L('Orbit','轨道')]])}
    <span class="cap">${L('Layout','布局')}</span>${hbSeg('lay',[['ring',L('Ring','环形')],['spine',L('Spine','脊形')]])}
    <span class="cap">${L('Scenario','场景')}</span><select id="hb-scn" class="hb-sel">${scn.map(([v,t])=>`<option value="${v}"${HB.scn===v?' selected':''}>${t}</option>`).join('')}</select>
    ${HB.scn==='depress'?`<span class="cap">${L('Module that loses pressure','失压舱段')}</span><select id="hb-dep" class="hb-sel">${HB_IDS.filter(i=>i!=='shelter').map(i=>`<option value="${i}"${HB.dep===i?' selected':''}>${LL(HB_MOD[i].n)}</option>`).join('')}</select>`:''}
    <span class="cap">${L('Crew','乘员')} <b class="num" id="hb-crewv">${HB.crew}</b></span><input type="range" id="hb-crew" min="2" max="12" value="${HB.crew}">
    <span class="cap">${L('Shared circadian lighting','共享昼夜照明')} <b class="num" id="hb-lightv">${HB.light.toFixed(2)}</b></span><input type="range" id="hb-light" min="0" max="1" step="0.01" value="${HB.light}">
    <label class="hb-chk"><input type="checkbox" id="hb-land"${HB.land?' checked':''}> ${L('Distinct landmarks in each module','每舱有可辨识的地标')}</label>
    <label class="hb-chk"><input type="checkbox" id="hb-neuro"${HB.neuro?' checked':''}> ${L('Neural signal channel (simulated)','神经信号通道（模拟）')}</label>
   </div>
   <div id="hb-out"></div>`;
  el.querySelectorAll('[data-hbseg]').forEach(g=>g.onclick=e=>{ const b=e.target.closest('button'); if(!b) return; HB[g.dataset.hbseg]=b.dataset.v; HB.pick=null; hbRefresh(true); });
  $('hb-scn').onchange=e=>{ HB.scn=e.target.value; hbRefresh(true); };
  const dep=$('hb-dep'); if (dep) dep.onchange=e=>{ HB.dep=e.target.value; hbRefresh(true); };
  $('hb-crew').oninput=e=>{ HB.crew=+e.target.value; $('hb-crewv').textContent=HB.crew; hbRefresh(false,true); };
  $('hb-light').oninput=e=>{ HB.light=+e.target.value; $('hb-lightv').textContent=HB.light.toFixed(2); hbRefresh(false,true); };
  $('hb-land').onchange=e=>{ HB.land=e.target.checked; hbRefresh(true); };
  $('hb-neuro').onchange=e=>{ HB.neuro=e.target.checked; hbRefresh(false); };
  hbOut();
}
function hbRefresh(rebuild, light){ if (rebuild){ hbBuild(); if (HB.on) hbResize(); } HB.res=null; if (rebuild && S.tab==='habitat') paneHabitat(); else hbOut(light); }
function hbTile(k, zh, v, good, sub){ return `<div class="tile"><span class="cap">${L(k,zh)}</span><b style="color:${good?'#141418':'#b3412e'}">${v.toFixed(2)}</b><span class="hb-bar"><i style="width:${Math.round(100*Math.max(0,Math.min(1,v)))}%;background:${good?'#141418':'#b3412e'}"></i></span><span class="hb-sub">${sub}</span></div>`; }
function hbOut(){
  const o=$('hb-out'); const F=hbFields(); HB.F=F; hbColour(F); if (!o) return;
  const evac=['spe','depress','ejecta'].includes(HB.scn), res=HB.res;
  const closed=hbClosed(), rows=HB_IDS.slice().sort((a,b)=>F.per[b].a-F.per[a].a);
  let emu='';
  if (evac && res){ const fin=res.times.filter(isFinite).sort((a,b)=>a-b), med=fin.length?fin[fin.length>>1]/60:NaN, p95=fin.length?fin[Math.floor(fin.length*.95)]/60:NaN;
    emu=`<p style="font-size:14px;margin:8px 0 4px"><b>${(100*res.ok/res.runs).toFixed(1)}%</b> ${L('of crew-runs reached the storm shelter within','的运行在时限内抵达避难舱：')} ${(res.limit/60).toFixed(1)} min. ${L('Median','中位数')} ${med.toFixed(1)} min · p95 ${p95.toFixed(1)} min.${res.cut?` <b style="color:#b3412e">${(100*res.cut/res.runs).toFixed(1)}% ${L('cut off, no open path','被隔断，无可用通路')}</b>`:''}</p>${hbHist(res)}`; }
  else if (evac) emu=`<p class="note">${L('Run the emulation to see how long the crew takes to reach the shelter.','运行仿真，查看乘员抵达避难舱所需时间。')}</p>`;
  else emu=`<p class="note">${{nominal:L('Nominal day: no evacuation. Try the spine layout in orbit and watch direction fall.','常规日：无需疏散。试试轨道中的脊形布局，观察方向场下降。'),
     night:L('Lunar night: without the sun the crew’s body clocks drift apart. Raise shared lighting to keep them in step.','月夜：无日照，乘员生物钟逐渐漂移；提高共享照明以保持同步。'),
     isolation:L('Communications blackout: threat rises everywhere. The commons and shared light carry harmony.','通信中断：威胁普遍上升，公共空间与共享照明维系调和。')}[HB.scn]}</p>`;
  const pk=HB.pick&&HB.pick!=='shelter'?F.per[HB.pick]:null;
  o.innerHTML=`<div class="tiles hb-tiles">
     ${hbTile('Direction','方向',F.C,F.C>0.8,L('Neighbouring spaces agree on up','相邻空间认同同一个“上”'))}
     ${hbTile('Map','地图',F.N,F.N>0.6,L('The whole habitat held in mind','整体易于记住与到达'))}
     ${hbTile('Threat · amygdala','威胁 · 杏仁核',F.A,F.A<0.45,L('Lower is better','越低越好'))}
     ${hbTile('Harmony','调和',F.H,F.H>0.7,L('Crew body clocks in step','乘员生物钟同步'))}</div>
   ${HB.neuro?`<p class="note">${L('Neural channel: simulated arousal','神经通道：模拟唤醒度')} <b class="num">${F.ar.toFixed(2)}</b>. ${L('No device is connected. It weights the threat field at design time and never assesses a person.','未连接设备；仅在设计阶段加权威胁场，从不评估任何个人。')}</p>`:''}
   <div class="row-b">${evac?`<button type="button" class="btn solid" id="hb-run">${L('Run emulation · 2,000 runs','运行仿真 · 2,000 次')}</button>`:''}${HB.on?'':`<button type="button" class="btn" id="hb-open">${L('Open the habitat view','打开栖息地视图')}</button>`}</div>
   ${emu}
   ${pk?`<dl class="rv-kv"><dt>${L('Selected','已选')}</dt><dd>${LL(HB_MOD[HB.pick].n)}</dd><dt>${L('Way to shelter','至避难舱')}</dt><dd>${isFinite(pk.dist)?`${hbPath(pk.prev,HB.pick).reverse().map(i=>LL(HB_MOD[i].n)).join(' → ')} · ${pk.dist.toFixed(0)} m`:`<b style="color:#b3412e">${L('cut off','断开')}</b>`}</dd><dt>${L('Independent routes','独立路径')}</dt><dd>${pk.ex}</dd></dl>`:`<p class="note">${L('Click a module in the view to trace its way to the shelter.','在视图中点击舱段，查看其通往避难舱的路线。')}</p>`}
   <span class="cap" style="display:block;margin-top:10px">${L('Modules','舱段')}</span>
   <table class="rv-t">${rows.map(i=>{ const p=F.per[i], c=i===closed?'#b3412e':p.a<0.35?'#3c4652':p.a<0.6?'#b7791f':'#b3412e';
     return `<tr data-hbm="${i}" style="cursor:pointer${HB.pick===i?';background:rgba(122,63,196,.07)':''}"><td>${LL(HB_MOD[i].n)}</td><td class="num" style="color:${c}">${p.a.toFixed(2)}</td><td style="font-size:12px">${i==='shelter'?'–':i===closed?`<span style="color:#b3412e">${L('depressurised','失压')}</span>`:p.ex===0?`<span style="color:#b3412e">${L('cut off','断开')}</span>`:`${p.ex} ${p.ex===1?L('route','条路径'):L('routes','条路径')}`}</td><td class="num" style="font-size:12px">${isFinite(p.dist)?p.dist.toFixed(0)+' m':'–'}</td></tr>`; }).join('')}</table>
   <span class="cap" style="display:block;margin-top:10px">${L('Method','方法')}</span>
   <dl class="rv-kv">
    <dt>${L('Direction','方向')}</dt><dd>${L('Head-direction cells need a stable frame: mean (1 + cos θ)/2 of the local up across every hatch.','头部朝向细胞需要稳定参照：各舱口局部“上”的 (1 + cos θ)/2 均值。')}</dd>
    <dt>${L('Map','地图')}</dt><dd>${L('Grid and place cells: closeness on the hatch graph (space syntax), raised by landmarks.','网格与位置细胞：舱口图上的接近度（空间句法），地标提升。')}</dd>
    <dt>${L('Threat','威胁')}</dt><dd>${L('Hazard + low outlook (prospect-refuge) + distance to shelter + few independent routes, weighted by time spent.','危险 + 视野不足（瞭望-庇护）+ 距避难舱距离 + 独立路径少，按停留时间加权。')}</dd>
    <dt>${L('Harmony','调和')}</dt><dd>${L('Kuramoto order parameter r of crew circadian clocks over 30 days.','乘员昼夜节律 30 天的 Kuramoto 序参量 r。')}</dd>
    <dt>${L('Emulation','仿真')}</dt><dd>${L('2,000 seeded runs: schedule start, reaction delay, shortest open path; a hatch costs more when up flips.','2,000 次带种子运行：按日程起点、反应延迟、最短开放路径；“上”翻转时过舱代价更高。')}</dd>
   </dl>
   <span class="cap" style="display:block;margin-top:10px">${L('Record','记录')}</span>
   <div class="rv-fp" id="hb-digest" style="font-size:10px;word-break:break-all">${HB.digest||'…'}</div>
   <p class="note">${L('Design-time proxies grounded in the named theories, not measurements of anyone’s brain. Habitat geometry is generic.','基于所列理论的设计阶段代理指标，并非对任何人大脑的测量。栖息地几何为通用示意。')}</p>`;
  const run=$('hb-run'); if (run) run.onclick=()=>{ HB.res=hbEmulate(HB.F); hbOut(); };
  const op=$('hb-open'); if (op) op.onclick=()=>hbOn();
  o.querySelectorAll('[data-hbm]').forEach(tr=>tr.onclick=()=>{ HB.pick=tr.dataset.hbm===HB.pick?null:tr.dataset.hbm; hbOut(); });
  hbRecord(F);
}
function hbHist(res){
  const fin=res.times.filter(isFinite), lim=res.limit, max=Math.max(lim*1.6,...fin), B=24, bins=new Array(B).fill(0);
  fin.forEach(t=>bins[Math.min(B-1,Math.floor(t/max*B))]++); const top=Math.max(...bins,1), x0=4, x1=356, y0=14, y1=96;
  let g=''; bins.forEach((c,i)=>{ const bx=x0+(x1-x0)*i/B, bw=(x1-x0)/B-1.5, bh=(y1-y0)*c/top, t=(i+.5)/B*max;
    g+=`<rect x="${bx.toFixed(1)}" y="${(y1-bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="${t<=lim?'#141418':'#b3412e'}"/>`; });
  const lx=x0+(x1-x0)*lim/max;
  g+=`<line x1="${lx}" x2="${lx}" y1="4" y2="${y1}" stroke="#b7791f" stroke-width="1.5" stroke-dasharray="4 3"/><text x="${lx+4}" y="11" font-family="var(--mono)" font-size="9" fill="#141418">${L('limit','时限')} ${(lim/60).toFixed(1)} min</text>`;
  g+=`<line x1="${x0}" x2="${x1}" y1="${y1}" y2="${y1}" stroke="#141418"/>`;
  for (let k=0;k<=3;k++) g+=`<text x="${x0+(x1-x0)*k/3}" y="${y1+12}" text-anchor="${k===0?'start':k===3?'end':'middle'}" font-family="var(--mono)" font-size="9" fill="#8a8b90">${(max*k/3/60).toFixed(1)} min</text>`;
  return `<svg viewBox="0 0 360 112" style="width:100%;height:auto;display:block">${g}</svg>`; }
function hbSort(o){ if (Array.isArray(o)) return o.map(hbSort); if (o&&typeof o==='object'){ const r={}; Object.keys(o).sort().forEach(k=>r[k]=hbSort(o[k])); return r; } return o; }
async function hbRecord(F){
  const rec={schema:'ete.instrument.habitat/0.1', site:S.site?S.site.id:null, context:HB.ctx, layout:HB.lay, scenario:HB.scn, depressurised:hbClosed(), crew:HB.crew, lighting:+HB.light.toFixed(2), landmarks:HB.land,
    neural_channel:HB.neuro?{simulated:true, arousal:+F.ar.toFixed(3)}:null, seed:HB.seed, t:HB.scn==='ejecta'?S.t:null,
    fields:{direction:+F.C.toFixed(4), map:+F.N.toFixed(4), threat:+F.A.toFixed(4), harmony:+F.H.toFixed(4)},
    emulation:HB.res?{runs:HB.res.runs, within_limit:HB.res.ok, cut_off:HB.res.cut, limit_s:+HB.res.limit.toFixed(1)}:null};
  HB.digest='sha256:'+hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(hbSort(rec)))));
  const d=$('hb-digest'); if (d) d.textContent=HB.digest; }

/* ---------- view switching ---------- */
function hbOn(){
  if(!R3)return toast(L('Habitat requires WebGL','栖息地需要 WebGL'));
  if (GR.on || IS3(VIEW) || assembled()) setView('comp');
  HB.on=true; VIEW='hab'; COMP.on=false; $('hab').hidden=false;
  ['gl','comp','labels'].forEach(id=>$(id).style.visibility='hidden'); COMP.cv.style.display='none';
  document.querySelector('.opts').style.display='none'; $('probe').hidden=true; document.querySelector('.hint').style.display='none';
  for (const id of ['vComp','vSig','vField','vSite','vGrid']) $(id).classList.remove('on'); $('vHab').classList.add('on');
  hbInitGL(); hbBuild(); hbResize();
  if (RV().tabs.includes('habitat')) showTab('habitat'); else hbOut(); }
const _setViewHb=setView;
setView=function(mode){
  if (mode==='hab') return hbOn();
  if (HB.on){ HB.on=false; $('hab').hidden=true; $('vHab').classList.remove('on'); document.querySelector('.opts').style.display=''; ['gl','comp'].forEach(id=>$(id).style.visibility=''); if (VIEW==='hab') VIEW='comp'; }
  return _setViewHb(mode); };
$('vHab').onclick=hbOn;
const _seekHb=seek; seek=function(k){ _seekHb(k); if (HB.scn==='ejecta' && S.tab==='habitat'){ HB.res=null; hbOut(); } };
const _loadSiteHb=loadSite; loadSite=async function(site){ const r=await _loadSiteHb(site); if (HB.scn==='ejecta' && !hbMoonSite()) HB.scn='nominal'; if (S.tab==='habitat') paneHabitat(); return r; };

// Sample the studio's mixed-sign tensor around the last available position.
// Never use the interpolated machine position inside a gap.
function tensorProfile(st){
  const [x0,y0,x1,y1]=S.site.extent, scale=Math.max(x1-x0,y1-y0)
  const p=st.tr.at(-1), src=sigStatic()
  if(!p||!scale)return st.checks.map(()=>0)
  for(const h of S.site.hazards){
    const R=hazR(h,st.cut)
    if(R>=0)src.push({s:-1,w:1.4,phi:(x,y)=>Math.hypot(x-h.c[0],y-h.c[1])-R-h.d})
  }
  const eps=(scale*.02)**2
  return st.checks.map((_,i)=>{
    const u=i*2*Math.PI/st.checks.length, dx=Math.cos(u), dy=Math.sin(u)
    const {a,b,c}=sigAt({src,mv:[]},p.x+.12*scale*dx,p.y+.12*scale*dy,eps,.004*scale)
    return Math.tanh(5*eps*(a*dx*dx+2*b*dx*dy+c*dy*dy))
  })
}
const assembled=()=>VIEW==='intent'||VIEW==='topos'
const stageAssembly=ETE_TENSOR.stage($('ishell'),i=>ETE_INTENT.choose(i))
const FOLDERS=[
  [['Observe','观测'],['site','assets','field','run']],
  [['Analyse','分析'],['intent','threat','verdict','route','habitat']],
  [['Verify','核验'],['evidence','review','impact','contest']],
  [['Tools','工具'],['model','test','chip','learn','pilot']]
]
function syncFolders(t){
  const allowed=RV().tabs
  $('folders').innerHTML=FOLDERS.map(([label,keys])=>{
    const tabs=keys.filter(k=>allowed.includes(k))
    return tabs.length?`<button type="button" aria-pressed="${tabs.includes(t)}" data-folder="${tabs[0]}">${LL(label)}</button>`:''
  }).join('')
  const keys=FOLDERS.find(([,keys])=>keys.includes(t))?.[1]||[]
  for(const n of ALL_TABS){
    const b=$('tab-'+n)
    b.style.display=keys.includes(n)&&allowed.includes(n)?'':'none'
    b.style.order=String(keys.indexOf(n))
  }
}
$('folders').onclick=e=>{
  const b=e.target.closest('[data-folder]')
  if(b)showTab(b.dataset.folder)
}
function paneSafety(){
  // the ten layers as the agent's control loop (layers-framework.js); live values from this run
  const s=S.site, a=s.agents.find(x=>S.sel?.kind==='agent'&&S.sel.id===x.id)||s.agents[0]
  const row=S.run.rows[a.id][S.k], w=row.worst
  const observed=(s.observed||s._imported)&&!s._probeOnly
  const rx=observed?ETE_AUDIT.receive(a,S.t):null
  let st=null; try{ st=RV().tabs.includes('intent')?ETE_INTENT.current():null }catch(e){ st=null }
  const chk=id=>st?.checks?.find(c=>c.id===id)?.status
  const gapFlag=rx?.open||chk('cause')==='Flag'
  const val={
    mandate:[chk('instruction')==='Verified'?L('Recorded','已记录'):L('Not recorded','未记录'),'intent'],
    perception:[!rx?L('Simulated','模拟'):rx.open?L('Overdue','超时'):rx.usual?L('Tracking','跟踪中'):'…','threat'],
    world:[s.geo?.crs||L('Local','本地'),'site'],
    plan:[chk('agentplan')==='Flag'?L('Own plan likely','可能自主计划'):chk('agentplan')==='Verified'?L('No own plan','无自主计划'):L('Unknown','未知'),'intent'],
    authorise:[s.zones.length+' '+L('zones','分区'),'assets'],
    actuation:[!rx?L('Simulated','模拟'):rx.last?fmtT(rx.last[0]):'—','run'],
    envelope:[w.v+' · '+mm(w.c),'verdict'],
    record:[S.ev?'SHA-256 · P-256':'…','proof'],
    oversight:[S.ev?L('Receipts','回执'):'…','review'],
    recovery:[w.v==='BLOCK'||w.v==='UNKNOWN'?L('Safe stop','安全停止'):L('Monitoring','监测中'),'contest']
  }
  // where this moment's failure starts, and every layer it reaches along the feeds
  const origin=gapFlag?'perception':chk('agentplan')==='Flag'?'plan':w.v==='BLOCK'||w.v==='UNKNOWN'?'envelope':null
  const reach=new Set(origin?ETE_LAYERS.downstream(origin,1):[])
  const name=id=>{const l=ETE_LAYERS.LAYERS.find(x=>x.id===id);return l?L(...l.name):id}
  const rows=ETE_LAYERS.LAYERS.map(l=>{
    const [value,tab]=val[l.id], key=tab==='proof'?'evidence':tab, ok=RV().tabs.includes(key)
    const mark=l.id===origin?'origin':reach.has(l.id)?'reached':''
    const tag=mark==='origin'?`<em class="ly-o">${L('starts here','起点')}</em>`:mark==='reached'?`<em class="ly-r">${L('reached','受影响')}</em>`:''
    return `<li class="${mark}"><button type="button" data-safety="${tab}" ${ok?'':'disabled'} class="${S.tab===key?'current':''}"><span>${l.no}</span><b class="ly-n">${L(...l.name)} ${tag}</b><small title="${esc(value)}">${ok?esc(value):'—'}</small></button>
      <details><summary>${L('Feeds, failures, checks, obligations','输入、失效、核查、义务')}</summary>
        <p>${esc(l.what)}</p>
        <dl><dt>${L('Takes from','输入自')}</dt><dd>${l.feeds.length?l.feeds.map(name).join(' · '):L('the previous cycle’s recovery','上一循环的恢复')}</dd>
        <dt>${L('Fails by','失效方式')}</dt><dd>${l.fails.map(esc).join(' · ')}</dd>
        <dt>${L('Caught by','由此发现')}</dt><dd>${l.detect.map(esc).join(' · ')}</dd>
        <dt>${L('Answers to','对应义务')}</dt><dd>${l.cites.map(esc).join(' · ')}</dd></dl>
      </details></li>`
  }).join('')
  const trace=origin?L(`Now: the failure starts at ${name(origin)} and feeds straight into ${[...reach].map(name).join(', ')}.`,`此刻：失效始于${name(origin)}，并直接影响${[...reach].map(name).join('、')}。`):L('Now: no failure at this moment.','此刻：无失效。')
  const N=typeof PORT_NODE!=='undefined'&&PORT_NODE[s.id], lyr=id=>ETE_LAYERS.LAYERS.find(x=>x.id===id).no+' '+name(id);
  const link=([t,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;
  const node=!N?'':`<section class="port-node"><h3>${L('Port node · rules that apply here','港口节点 · 适用规则')}</h3><ul>${N.rules.map(r=>`<li><span class="lyr">${esc(lyr(r.layer))}</span>${esc(L(...r.rule))} ${link(r.src)}</li>`).join('')}</ul>
    <h3>${L('Port node · infrastructure','港口节点 · 基础设施')}</h3><ul>${N.infra.map(i=>`<li><span class="lyr">${esc(lyr(i.layer))}</span><b>${esc(L(...i.label))}</b>${i.sourced?'':` <span class="as">${L('assumed','假设')}</span>`}. ${esc(L(...i.note))} ${(i.src||[]).map(link).join(' · ')}</li>`).join('')}</ul></section>`;
  $('pane-safety').innerHTML=`<ol class="safety-list">${rows}</ol><p class="note">${esc(trace)}</p>${node}<p class="note">${L('The ten layers follow how an agent turns a mandate into a physical effect. Each takes from the layers before it, so a failure is traced along the loop. Standards are pointers for review, not claims of conformity.','十层沿智能体把授权变为物理效果的过程排列。每层承接前面的层，因此失效可沿回路追踪。所列标准供审查参考，不代表符合性声明。')}</p>`
}
$('pane-safety').onclick=e=>{
  const b=e.target.closest('[data-safety]')
  if(!b||b.disabled)return
  if(['evidence','proof'].includes(b.dataset.safety))openProof()
  else showTab(b.dataset.safety)
}
function openProof(){
  if(!RV().tabs.includes('evidence'))return
  if(S.playing)$('playBtn').click()
  if(assembled()||S.tab==='intent'||S.tab==='threat'){
    const st=ETE_INTENT.current()
    if(fullMachines())select('agent',st.a.id,true)
    if(st.cut!==S.t)seek(Math.round(st.cut/S.site.dt))
  }
  showTab('evidence')
  $('pane-evidence').scrollTop=0
}
$('proofBtn').onclick=openProof
$('vIntent').onclick=()=>{setView('intent');showTab('intent')}
$('vTopos').onclick=()=>setView('topos')
$('as-reset').onclick=()=>{stageAssembly.restart()}
$('as-pick').onchange=e=>ETE_INTENT.choose(e.target.value===''?null:+e.target.value)
let lastProfile=null
function syncAssembly(){
  if(!S.run)return
  if(S.ltab==='safety')paneSafety()
  $('proofBtn').textContent=L('Cryptography','密码学')+(S.ev?' · '+S.ev.root.slice(0,7):' · …')
  if(!assembled())return
  const st=ETE_INTENT.current(), selected=S.tab==='intent'?ETE_INTENT.selection():null
  if(lastProfile!==st){
    lastProfile=st
    st.tensor=tensorProfile(st)
    $('as-pick').innerHTML=`<option value="">${L('Inspect a check','选择核查项')}</option>`+
      st.checks.map((c,i)=>`<option value="${i}">${String(i+1).padStart(2,'0')} · ${esc(c.name)}</option>`).join('')
  }
  $('as-pick').value=selected==null?'':String(selected)
  const count=status=>st.checks.filter(c=>c.status===status).length
  $('as-title').textContent=(VIEW==='topos'?L('Topos · tensor field','拓扑 · 张量场'):L('Intent','意图'))+' · '+fmtT(st.cut)
  $('as-key').innerHTML=`<span>${count('Verified')} ${L('verified','已核查')}</span><span>${count('Flag')} ${L('flagged','标记')}</span><span>${count('Unknown')} ${L('unknown','未知')}</span>`
  stageAssembly.set(st.checks,VIEW,st.tensor,selected)
}

/* ───────────────────────── chrome ───────────────────────── */
function toast(m){ const t=$('toast'); t.textContent=m; t.style.display='block'; clearTimeout(toast._t); toast._t=setTimeout(()=>t.style.display='none', 2400); }
function applyLang(){ document.documentElement.lang = ZH?'zh':'en'; $('langBtn').textContent = ZH?'EN':'中文';
  document.querySelectorAll('[data-en]').forEach(el => el.textContent = ZH ? el.dataset.zh : el.dataset.en);
  $('playBtn').textContent = S.playing?L('Pause','暂停'):L('Play','播放'); }
$('langBtn').onclick = () => { ZH=!ZH; try { localStorage.setItem('ete-lang', ZH?'zh':'en'); } catch(e){}
  applyLang(); applyRole(); fillSites(); $('srcChip').textContent = S.site._imported ? L('Your data · this browser only','您的数据 · 仅本浏览器') : S.site.id==='mine-gap' ? L('Synthetic mine','合成矿区') : S.site.trace ? L('Traced from your masterplan','取自您的总体规划') : L('Illustrative geometry','示意几何');
  const keep={...ORB}; buildScene(); Object.assign(ORB, keep); showTab(S.tab); showLeft(S.ltab); refreshLive(); setView(VIEW); };
window.addEventListener('resize', drawStrip);
document.addEventListener('click', e => { const el=e.target.closest('[data-layer-go]'); if (!el) return; S.focus=el.dataset.layerGo; showLeft('layers'); updateScene(); });
$('roleBtn').onclick = () => roleModal(true);
$('roleModal').addEventListener('click', e => { if (e.target.id==='roleModal') roleModal(false); });
document.addEventListener('keydown', e => { if (e.key==='Escape') roleModal(false); });
$('optHeat').onchange = () => updateScene();
let FIRST = true; try { FIRST = !localStorage.getItem('ete-role'); } catch(e){}
$('mineCase').onclick=openMine;
initComposition(); applyLang();
if (['#rogue','#proof','#intent','#topos'].includes(location.hash)){
  openMine();
  const t=Number(new URLSearchParams(location.search).get('t'));
  if (MINE_STEPS.includes(t)) seek(t);
  const layer=Number(new URLSearchParams(location.search).get('layer'));
  if(Number.isInteger(layer)&&layer>=1&&layer<=10) $('safety-'+layer).click();
  if(location.hash==='#proof') openProof();
  if(location.hash==='#intent') showTab('intent');
  if(location.hash==='#topos') setView('topos');
}
else { fillSites(); loadSite(SITES[0]); setView(RV().tabs.includes('intent')?'intent':'comp'); if (FIRST) roleModal(true); }
(async () => { try { if (window.claude && window.claude.use) DL = await window.claude.use('downloads'); } catch(e){ DL=null; } })();
