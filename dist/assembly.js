/* Shared by the studio and the homepage. Each face belongs to one evidence check. */
const ETE_ASSEMBLY = (() => {
'use strict'
const sub3 = (a, b) => a.map((v, i) => v - b[i])
/* truncated icosahedron: 12 pentagons and 20 hexagons, the shell the checks assemble into */
function habitat(){
  const phi = (1 + Math.sqrt(5)) / 2, v = []
  for (const a of [-1, 1]) for (const b of [-phi, phi]) v.push([0, a, b], [a, b, 0], [b, 0, a])
  const adj = v.map(p => v.map((q, i) => Math.abs(Math.hypot(...sub3(p, q)) - 2) < 1e-8 ? i : -1).filter(i => i >= 0))
  const xyz = {}, faces = []
  for (const [i, near] of adj.entries()){
    for (const j of near) xyz[i + '-' + j] = v[i].map((x, d) => (2 * x + v[j][d]) / 3)
    const ring = [near[0]]
    while (ring.length < 5) ring.push(near.find(j => !ring.includes(j) && adj[ring[ring.length - 1]].includes(j)))
    faces.push(ring.map(j => i + '-' + j))
  }
  for (const [i, near] of adj.entries()) for (const j of near) for (const k of near)
    if (i < j && j < k && adj[j].includes(k)) faces.push([i + '-' + j, j + '-' + i, j + '-' + k, k + '-' + j, k + '-' + i, i + '-' + k])
  const joins = new Map()
  faces.forEach((face, i) => face.forEach((a, j) => { const key = [a, face[(j + 1) % face.length]].sort().join('/'); if (!joins.has(key)) joins.set(key, []); joins.get(key).push(i) }))
  return {xyz, faces, edges: [...joins.values()]}
}
const inside=([x,y],P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [x1,y1]=P[j],[x2,y2]=P[i];if((y1>y)!==(y2>y)&&x<(x2-x1)*(y-y1)/(y2-y1)+x1)c=!c}return c}

function mount(cv,onPick){
let mesh,V,regions,tiles,yaw=.6,tilt=.35,sel=null,raf=0,drag=null,checks=[],polys=[]
let geometry='',field=[],active=false,visible=true,last=0
const reduced=typeof matchMedia!=='undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
function buildShell(n){
  mesh=habitat();const ids=Object.keys(mesh.xyz),R=Math.max(...ids.map(i=>Math.hypot(...mesh.xyz[i])))
  V=Object.fromEntries(ids.map(i=>[i,mesh.xyz[i].map(x=>x/R)]))
  const cen=mesh.faces.map(f=>{const c=[0,0,0];f.forEach(i=>V[i].forEach((x,d)=>c[d]+=x/f.length));const l=Math.hypot(...c);return c.map(x=>x/l)})
  const adj=mesh.faces.map(()=>[]);mesh.edges.forEach(([a,b])=>{if(b!=null){adj[a].push(b);adj[b].push(a)}})
  const seeds=[0];while(seeds.length<n){let best=-1,bd=-1;cen.forEach((c,i)=>{if(seeds.includes(i))return;const d=Math.min(...seeds.map(j=>Math.hypot(c[0]-cen[j][0],c[1]-cen[j][1],c[2]-cen[j][2])));if(d>bd){bd=d;best=i}});seeds.push(best)}
  const owner=new Array(cen.length).fill(-1);seeds.forEach((f,r)=>owner[f]=r)
  for(let left=cen.length-n,r=0;left>0;r=(r+1)%n){
    const mine=owner.map((o,i)=>o===r?i:-1).filter(i=>i>=0),cand=[...new Set(mine.flatMap(i=>adj[i]))].filter(i=>owner[i]<0)
    const pool=cand.length?cand:owner.map((o,i)=>o<0?i:-1).filter(i=>i>=0)
    const c0=cen[seeds[r]],pick=pool.sort((a,b)=>Math.hypot(...cen[a].map((x,d)=>x-c0[d]))-Math.hypot(...cen[b].map((x,d)=>x-c0[d])))[0]
    owner[pick]=r;left--
  }
  regions=Array.from({length:n},(_,r)=>{const fs=owner.map((o,i)=>o===r?i:-1).filter(i=>i>=0),c=[0,0,0];fs.forEach(i=>cen[i].forEach((x,d)=>c[d]+=x));const l=Math.hypot(...c);return {faces:fs,c:c.map(x=>x/l)}})
  tiles=mesh.faces.map((f,i)=>{const nrm=cen[i],r=.45+Math.random()*.55,j=()=>(Math.random()-.5)*.4;return {i,f,nrm,region:owner[i],off:[nrm[0]*r+j(),nrm[1]*r+j(),nrm[2]*r+j()],vel:[0,0,0],phase:Math.random()*6.28}})
}
const COL={Verified:['#f4f4f2','#141418'],Flag:['#b74428','#7c2a17'],Unknown:['rgba(183,121,31,.16)','#b7791f'],Pending:['rgba(20,20,24,.05)','#8a8b90']}
// One sector per check. A signed directional tensor sample bends each cross-section.
// Adjacent sectors share vertices, so resolved modules meet along the same edge.
function buildTopos(n){
  const vertices={}, faces=[], ring=6
  regions=[]
  for(let i=0;i<n;i++){
    const u=i*2*Math.PI/n
    regions.push({c:[Math.cos(u),Math.sin(u),0],faces:[]})
    for(let j=0;j<ring;j++){
      vertices[i*ring+j]=[u,j*2*Math.PI/ring,i]
      const a=i*ring, b=((i+1)%n)*ring, k=(j+1)%ring
      faces.push([a+j,b+j,b+k],[a+j,b+k,a+k])
    }
  }
  V=vertices
  tiles=faces.map((f,i)=>{
    const region=Math.floor(i/(ring*2)), nrm=regions[region].c
    regions[region].faces.push(i)
    return {f,region,nrm,off:nrm.map(x=>.85*x),vel:[0,0,0],phase:i*2.4}
  })
}
function surface([u,v,i]){
  const m=field[i]||0, angle=v+u*2
  const r=.73+(.225+.075*m)*Math.cos(angle)
  return [r*Math.cos(u),r*Math.sin(u),.24*Math.sin(angle)+.23*m]
}
function request(){if(active && visible && !raf)raf=requestAnimationFrame(frame)}
function frame(ts){
  raf=0
  if(!active||!visible)return
  const dt=Math.min(.04,(ts-last)/1000||.016), now=reduced?0:ts/1000
  last=ts
  if(!drag&&!reduced)yaw+=dt*.145
  const cy=Math.cos(yaw),sy=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt)
  const rot=([x,y,z])=>{const h=z*cy-x*sy;return [x*cy+z*sy,y*ct-h*st,y*st+h*ct]}
  const ctx=cv.getContext('2d'), W=cv.width,H=cv.height, size=Math.min(W,H)*.322
  const xy=p=>{const [x,y,z]=rot(p);return [W/2+x*size,H/2-y*size,z]}
  const focused=checks[sel], related=c=>!focused||c===focused||c.needs.includes(focused.id)||focused.needs.includes(c.id)
  const coords=geometry==='topos'?Object.fromEntries(Object.entries(V).map(([id,p])=>[id,surface(p)])):V
  const centers=checks.map(()=>[0,0,0])
  polys=tiles.map(t=>{
    const c=checks[t.region], missing=c.status==='Unknown', chosen=c===focused
    const unresolved=c.needs.filter(id=>checks.find(d=>d.id===id)?.status==='Unknown').length
    const offset=(missing ? .40 : c.status==='Flag' ? .055 : 0)+Math.min(.10,.035*unresolved)+(chosen ? .14 : !related(c) ? .12 : 0)
    for(let d=0;d<3;d++){
      const target=t.nrm[d]*offset+(missing ? .055*Math.sin(now*.55+t.phase+2*d):0)
      if(reduced)t.off[d]=target
      else {t.vel[d]+=(14*(target-t.off[d])-5.6*t.vel[d])*dt;t.off[d]+=t.vel[d]*dt}
    }
    const pts=t.f.map(id=>xy(coords[id].map((x,d)=>x+t.off[d])))
    const center=[0,1,2].map(d=>pts.reduce((sum,p)=>sum+p[d],0)/pts.length)
    center.forEach((v,d)=>centers[t.region][d]+=v/regions[t.region].faces.length)
    return {t,pts,z:center[2],c}
  }).sort((a,b)=>a.z-b.z)
  ctx.clearRect(0,0,W,H)
  const stroke=Math.max(1,W/710)
  for(const {t,pts,z,c} of polys){
    const [fill,line]=COL[c.status]
    ctx.globalAlpha=(z<0 ? .36 : 1)*(related(c)?1:.26)
    ctx.beginPath();pts.forEach(([x,y],k)=>k?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath()
    ctx.fillStyle=fill;ctx.fill()
    if(c.status==='Verified'){ctx.fillStyle='rgba(20,20,24,'+Math.max(0,.085*(1-z))+')';ctx.fill()}
    ctx.setLineDash(c.status==='Unknown'?[4*stroke,3*stroke]:[])
    ctx.lineWidth=(sel===t.region?2.3:.85)*stroke
    ctx.strokeStyle=sel===t.region?'#141418':line;ctx.stroke()
  }
  ctx.globalAlpha=1;ctx.setLineDash([])
  checks.forEach((c,j)=>c.needs.forEach(id=>{
    const i=checks.findIndex(d=>d.id===id)
    if(i<0||focused&&sel!==i&&sel!==j)return
    const a=centers[i],b=centers[j], mid=[(a[0]+b[0])/2+(b[1]-a[1])*.25,(a[1]+b[1])/2-(b[0]-a[0])*.25]
    ctx.strokeStyle=focused?'#5b4a9b':'rgba(91,74,155,.32)'
    ctx.lineWidth=stroke;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.quadraticCurveTo(...mid,b[0],b[1]);ctx.stroke()
    if(checks[i].status==='Unknown')return
    const u=(now*.32+i*.1)%1, p=mid.map((x,d)=>(1-u)**2*a[d]+2*u*(1-u)*x+u*u*b[d])
    ctx.fillStyle='#5b4a9b';ctx.beginPath();ctx.arc(...p,2.1*stroke,0,6.29);ctx.fill()
  }))
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=(11*stroke)+'px ui-monospace,Menlo,monospace'
  centers.forEach(([x,y,z],i)=>{
    if(z<.08&&i!==sel)return
    ctx.fillStyle=checks[i].status==='Flag'?'#fff':'#141418'
    ctx.fillText(String(i+1).padStart(2,'0'),x,y)
  })
  if(!reduced)request()
}
cv.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,moved:false};cv.setPointerCapture(e.pointerId)}
cv.onpointermove=e=>{
  if(!drag)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true
  yaw+=dx*.009;tilt=Math.max(-1.45,Math.min(1.45,tilt+dy*.009))
  drag.x=e.clientX;drag.y=e.clientY;request()
}
cv.onpointercancel=()=>{drag=null}
cv.onpointerup=e=>{
  const was=drag;drag=null
  if(!was||was.moved)return
  const r=cv.getBoundingClientRect(), scale=Math.min(r.width/cv.width,r.height/cv.height)
  const p=[(e.clientX-r.left-r.width/2)/scale+cv.width/2,(e.clientY-r.top-r.height/2)/scale+cv.height/2]
  const hit=polys.slice().reverse().find(q=>inside(p,q.pts))
  if(hit)onPick(hit.t.region)
}
if(typeof IntersectionObserver!=='undefined'){
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()}).observe(cv)
}
return {
  set(list,shape,values,selection=null){
    if(geometry!==shape||checks.length!==list.length){
      geometry=shape
      if(shape==='topos')buildTopos(list.length)
      else buildShell(list.length)
    }
    checks=list;field=values;sel=selection;active=true;request()
  },
  restart(){if(!tiles)return;for(const t of tiles){t.off=t.nrm.map(x=>x*1.7);t.vel=[0,0,0]}request()},
  stop(){active=false;cancelAnimationFrame(raf);raf=0;drag=null}
}
}
return {mount}
})()
