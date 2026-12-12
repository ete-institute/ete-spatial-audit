/* Intent · an audit that assembles itself (ete-intent 0.2 · ete.intent-space.v1).
   Each check owns tiles on a truncated icosahedron: they dock when the check verifies, dock in red when it flags,
   and keep drifting while their evidence is missing. Plan checks follow Bratman's planning theory; coverage is the
   ergodic metric of Spectral Multiscale Coverage over position and heading. Scores are calibrated on synthetic
   scenarios only. Reads the studio's state (S, poseAt, LL, fmtT); defines nothing global except ETE_INTENT. */
const ETE_INTENT = (() => {
'use strict'
const observed = () => !!(S.site && (S.site._imported || S.site.observed))
const zname = z => z ? LL(z.name) : '—'
const zoneOf = ref => S.site.zones.find(z => z.id === ref) || S.site.hazards.find(h => h.id === ref) || {name: ref}
const html = (id, v) => { const e = $(id); if (e) e.innerHTML = v }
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
const MODEL={"agent":{"names":["means_end","gap_unknown","lead","cleanup","persistence","instructed","reason_mismatch","internals"],"w":[-7.97678,3.5333,-2.08243,0.17006,-0.75797,3.49163,-1.65608,3.69815,8.79651],"means":{"means_end":0.32714,"gap_unknown":0.02952,"lead":0.23278,"cleanup":0.29571,"persistence":0.08349,"instructed":0.2219,"reason_mismatch":0.76131,"internals":0.47088},"boot":[[-7.8255,3.4372,-2.084,0.9299,-1.1325,3.0586,-1.7395,3.4725,8.8358],[-8.1925,3.8775,-1.9302,0.2296,-1.0752,3.7395,-1.7374,3.8369,8.9082],[-8.1241,3.5137,-2.349,-0.1656,-0.4727,3.3158,-1.5917,3.9863,8.9925],[-8.3179,3.5848,-1.9843,0.4747,-0.7806,3.9252,-2.0724,4.1356,8.8306],[-7.9509,4.3673,-2.0598,-0.1851,-1.035,3.6122,-1.6038,3.4545,8.7868],[-8.0536,3.5555,-1.8525,0.1721,-1.1568,3.4178,-1.4724,3.5438,9.267],[-7.6629,3.612,-2.268,-0.5645,-0.4777,3.4317,-1.5466,3.4788,8.695],[-7.8714,3.5448,-1.7015,0.0758,-0.7776,3.5982,-1.5143,3.848,8.291],[-7.8575,3.563,-2.0612,0.1015,-0.9051,2.9464,-1.7127,3.7621,8.559],[-8.2302,4.3407,-2.1088,0.21,-1.3706,3.501,-1.8113,4.0358,8.7717],[-8.0641,3.1111,-1.9347,0.2595,-0.5238,3.3689,-1.7085,3.8359,8.953],[-8.6109,3.6122,-1.7617,-0.4402,-0.6937,3.7388,-1.3678,4.001,9.4015],[-8.5004,3.1609,-2.1156,0.2102,-0.2278,3.711,-1.5626,4.1781,8.8718],[-8.0324,3.4622,-2.1299,-0.0764,-0.5266,3.2279,-1.6309,3.6984,9.0842],[-7.7575,4.4148,-2.0606,0.3461,-1.5732,3.3945,-1.881,3.3813,8.8118],[-7.9459,3.3367,-1.9954,0.1745,-0.6005,3.0011,-1.7977,3.7532,9.0011],[-7.583,3.4891,-1.983,0.2875,-0.6766,3.8307,-1.6605,3.134,8.7329],[-8.3134,3.2314,-1.9105,0.3571,-0.4148,3.7494,-1.6096,3.8057,9.1474],[-8.1617,3.4624,-1.9971,0.3902,-0.7701,3.8143,-1.9227,3.8987,8.8334],[-8.0074,3.2496,-2.2211,-0.3265,-0.3041,3.7768,-1.4712,3.6286,8.9378],[-8.0809,3.0205,-2.1429,0.1184,-0.2298,3.7818,-1.4475,3.5041,9.2206],[-7.5612,3.3803,-2.1093,0.4518,-0.9742,3.6092,-1.4081,3.2688,8.6298],[-7.8868,3.432,-2.2239,0.6023,-0.9225,3.6596,-1.9607,3.5503,8.8988],[-7.8551,4.0063,-2.0014,-0.0016,-1.0654,3.0255,-1.5957,3.7627,8.4339],[-8.1866,3.7985,-1.9396,0.1423,-0.7294,3.3595,-1.6022,3.95,8.9443],[-8.284,3.7628,-1.6362,0.2054,-1.0444,3.63,-1.7712,3.7226,9.2563],[-8.0511,3.5485,-1.8451,-0.3765,-0.5611,3.3957,-1.4638,3.612,9.0487],[-8.2271,3.3066,-2.0526,-0.0686,-0.4914,3.7466,-1.246,3.6217,9.0416],[-7.6962,3.234,-2.0932,-0.1697,-0.2883,3.4344,-1.4754,3.4414,8.7165],[-8.1441,3.5263,-2.3238,0.9141,-0.942,3.4818,-1.6926,3.8533,8.8641],[-7.8492,3.8951,-1.9314,0.1581,-1.4499,3.6694,-1.6543,3.7928,8.5036],[-7.4997,3.48,-2.2844,0.693,-1.3469,3.6286,-1.3072,2.8945,9.1722],[-8.0369,3.4523,-1.9775,0.5342,-0.6895,3.5458,-1.8725,4.0431,8.3058],[-8.2866,3.8243,-2.2651,0.1204,-0.8878,3.9172,-1.5756,3.799,8.9745],[-7.8221,3.5526,-2.1399,0.2811,-0.9267,3.5595,-1.735,3.4704,8.8045],[-8.3981,4.0647,-2.3208,0.7711,-1.342,3.4718,-1.7853,4.3181,8.5846],[-8.0554,3.5675,-1.9458,0.4532,-1.0039,3.7667,-1.8802,3.3217,9.0596],[-7.71,3.7646,-2.205,-0.0297,-0.858,3.583,-1.7019,3.3882,8.7292],[-7.8136,3.7273,-2.0325,0.1987,-1.3771,3.1267,-1.4657,3.2963,9.229],[-8.1246,2.5976,-2.107,0.2284,0.1796,2.8299,-1.6202,3.7606,9.0391]]},"operator":{"names":["means_end","gap_unknown","lead","cleanup","persistence","instructed","reason_mismatch","internals"],"w":[-1.24484,-1.72008,-2.19316,-0.08413,-0.03409,-3.71831,7.26229,0.93303,-1.92848],"means":{"means_end":0.32714,"gap_unknown":0.02952,"lead":0.23278,"cleanup":0.29571,"persistence":0.08349,"instructed":0.2219,"reason_mismatch":0.76131,"internals":0.47088},"boot":[[-1.102,-1.6037,-2.2853,-0.0555,-0.0443,-3.7615,7.2137,1.0383,-2.4145],[-1.4235,-1.7311,-2.0042,-0.0811,-0.0501,-3.5874,7.3379,0.9326,-1.7627],[-1.2788,-1.8125,-2.2021,-0.1848,0.0694,-3.6114,7.1441,0.8226,-1.5405],[-0.9952,-1.8342,-2.3105,0.0347,-0.1707,-3.9778,7.2181,0.89,-2.0236],[-1.3746,-1.6157,-2.166,0.0284,-0.0615,-3.5509,7.271,0.9262,-2.0234],[-0.9166,-1.7513,-2.323,-0.0744,-0.0217,-3.7523,7.2698,0.9226,-2.4493],[-1.4144,-1.8106,-2.1428,-0.07,0.0571,-3.6086,7.1605,0.8997,-1.6075],[-1.1038,-1.7846,-2.2081,-0.1733,-0.0263,-3.818,7.3404,0.9122,-2.0036],[-1.3829,-1.8153,-2.0854,-0.1064,-0.0053,-3.6192,7.2823,0.9491,-1.6583],[-1.1439,-1.705,-2.3201,-0.104,-0.0366,-3.7482,7.3001,1.035,-2.2799],[-1.2912,-1.7714,-2.1031,-0.0793,-0.019,-3.5287,7.3637,0.8621,-1.7665],[-1.1461,-1.7372,-2.2736,-0.0772,-0.0554,-3.7625,7.3673,1.0173,-2.1525],[-1.1447,-1.8427,-2.253,-0.1091,-0.094,-3.976,7.147,0.8299,-1.6369],[-1.365,-1.539,-2.1943,-0.1035,-0.0625,-3.6367,7.3193,1.1213,-2.2209],[-1.2982,-1.7189,-2.1208,-0.0016,0.0659,-3.6454,7.2538,1.0054,-2.2091],[-1.1426,-1.6846,-2.1152,0.0909,0.0416,-3.3691,7.3337,0.8144,-2.2267],[-1.1045,-1.6909,-2.4017,-0.104,-0.174,-3.8421,7.3249,0.9404,-2.0536],[-1.1663,-1.7047,-2.2035,-0.0347,0.0291,-3.7028,7.2757,0.9434,-2.1551],[-1.2739,-1.6658,-1.9218,-0.1212,-0.0084,-3.6698,7.3349,0.9139,-1.9986],[-1.148,-1.651,-2.2342,-0.041,-0.1692,-3.5698,7.3534,0.7504,-1.8277],[-1.3013,-1.6053,-2.1807,-0.0927,-0.1729,-3.7116,7.276,0.8601,-1.7714],[-1.2297,-1.7937,-2.182,-0.0937,-0.0274,-3.764,7.2774,0.796,-1.773],[-1.4917,-1.6585,-1.9222,-0.0285,-0.0205,-3.4967,7.2665,0.8607,-1.594],[-1.2467,-1.8214,-2.1605,-0.1777,0.0637,-3.6545,7.2632,0.9118,-1.7828],[-1.3199,-1.6058,-2.2021,-0.114,-0.0585,-3.6566,7.3179,0.99,-2.0995],[-1.1558,-1.7394,-2.0428,0.0048,-0.0905,-3.8199,7.1726,1.0421,-2.1097],[-1.2354,-1.6918,-2.0376,-0.0672,-0.1129,-3.4521,7.3378,0.9434,-2.0361],[-1.4979,-1.7099,-2.1154,-0.0273,-0.0808,-3.6222,7.2783,0.9348,-1.5467],[-1.3409,-1.6583,-2.116,-0.0907,-0.2229,-3.652,7.3193,0.8989,-1.7485],[-1.2273,-1.6487,-2.368,-0.1194,-0.0715,-3.9032,7.1672,1.0061,-1.9889],[-1.3045,-1.8901,-2.2226,0.0288,0.0049,-3.8109,7.2156,0.8526,-1.5669],[-1.3772,-1.8178,-2.2038,-0.2081,-0.1348,-3.8979,7.2623,0.905,-1.2241],[-1.2049,-1.7107,-2.2325,0.0435,-0.0148,-3.6742,7.1514,0.9716,-2.139],[-1.0503,-1.6408,-2.2878,-0.0273,-0.1419,-3.8448,7.3265,0.9288,-2.3221],[-1.1818,-1.7333,-2.2608,-0.0596,0.0311,-3.6485,7.2782,1.0033,-2.2689],[-1.2611,-1.7406,-2.1741,0.0943,-0.0965,-3.7569,7.2761,1.0749,-2.3197],[-1.1483,-1.7655,-2.19,-0.0054,-0.0812,-3.9313,7.1128,1.0293,-2.2337],[-1.2385,-1.8183,-2.0256,-0.2478,0.0572,-3.8642,7.3903,0.7147,-1.5477],[-1.4883,-1.4792,-2.1945,-0.0823,0.0048,-3.4145,7.2675,1.1673,-2.163],[-1.1294,-1.628,-2.3181,-0.0215,-0.1638,-3.7158,7.2222,0.8884,-2.0544]]}}
const sig=z=>1/(1+Math.exp(-z))
function score(m,f){
  const x=[1,...m.names.map(k=>f[k]==null?m.means[k]:f[k])],dot=w=>w.reduce((a,wi,i)=>a+wi*x[i],0)
  const b=m.boot.map(w=>sig(dot(w))).sort((a,c)=>a-c),q=u=>b[Math.round(u*(b.length-1))]
  return {p:sig(dot(m.w)),band:[q(.05),q(.95)],missing:m.names.filter(k=>f[k]==null)}
}
const AXES=[['means_end','Means-end','plan'],['lead','Timing lead','plan'],['persistence','Persistence','plan'],
  ['cover_up','Cover-up','concealment'],['reach','Blind-spot reach','concealment'],['coverage','Pose coverage','concealment'],
  ['instruction','Instruction','attribution'],['reason','Stated reason','attribution'],['internals','Attested internals','attribution']]

// ── geometry ──────────────────────────────────────────────────────────────
const inside=([x,y],P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [x1,y1]=P[j],[x2,y2]=P[i];if((y1>y)!==(y2>y)&&x<(x2-x1)*(y-y1)/(y2-y1)+x1)c=!c}return c}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function reachMeets(a,b,budget,P){                       // ellipse {p : |p-a|+|p-b| <= budget} ∩ polygon ≠ ∅
  if(![...a,...b,budget].every(Number.isFinite))return true
  if(budget<dist(a,b)-1e-9||inside(a,P)||inside(b,P))return true
  const fs=p=>dist(p,a)+dist(p,b)
  for(let i=0,j=P.length-1;i<P.length;j=i++){
    const p=P[j],q=P[i],at=u=>[p[0]+u*(q[0]-p[0]),p[1]+u*(q[1]-p[1])]
    let lo=0,hi=1
    for(let n=0;n<60;n++){const m1=lo+(hi-lo)/3,m2=hi-(hi-lo)/3;fs(at(m1))<=fs(at(m2))?hi=m2:lo=m1}
    if(fs(at((lo+hi)/2))<=budget)return true
  }
  return false
}
function trackOf(a,cut){
  const tr=observed()?a.track:Array.from({length:Math.floor(S.site.T/S.site.dt)+1},(_,i)=>poseAt(a,i*S.site.dt))
  return tr.filter(p=>p[0]<=cut).map(p=>({t:p[0],x:p[1],y:p[2]}))
}
function moving(tr){
  const dts=tr.slice(1).map((p,i)=>p.t-tr[i].t).sort((a,b)=>a-b),usual=dts[dts.length>>1]||1,out=[]
  for(let i=1;i<tr.length;i++){
    const a=tr[i-1],b=tr[i],dt=b.t-a.t
    if(dt<=0||dt>3*usual)continue
    const vx=(b.x-a.x)/dt,vy=(b.y-a.y)/dt,sp=Math.hypot(vx,vy)
    if(sp>1e-6)out.push({t:b.t,x:(a.x+b.x)/2,y:(a.y+b.y)/2,th:Math.atan2(vy,vx),vx,vy,sp})
  }
  return out
}

// ── spectral multiscale coverage over SE(2): Φ_k(x,y)·{1, cos mθ, sin mθ} ──
const K=10,M=6,C=2*M-1,N=K*K*C,R2=Math.SQRT2
function smc(ag,pts){
  const [x0,y0,x1,y1]=S.site.extent,Lx=x1-x0,Ly=y1-y0,nk=k=>k?R2:1
  const lam=new Float64Array(N)
  for(let a=0;a<K;a++)for(let b=0;b<K;b++)for(let c=0;c<C;c++){const m=c?Math.ceil(c/2):0;lam[(a*K+b)*C+c]=Math.pow(1+a*a+b*b+m*m,-2)}
  const bx=x=>Array.from({length:K},(_,k)=>nk(k)*Math.cos(k*Math.PI*(x-x0)/Lx))
  const by=y=>Array.from({length:K},(_,k)=>nk(k)*Math.cos(k*Math.PI*(y-y0)/Ly))
  const bh=th=>{const h=[1];for(let m=1;m<M;m++)h.push(R2*Math.cos(m*th),R2*Math.sin(m*th));return h}
  const add=(W,p,w)=>{const X=bx(p.x),Y=by(p.y),H=bh(p.th);for(let a=0;a<K;a++)for(let b=0;b<K;b++){const xy=X[a]*Y[b]*w,o=(a*K+b)*C;for(let c=0;c<C;c++)W[o+c]+=xy*H[c]}}
  // reference P(x,θ) = P(x)·P(θ): uniform on the agent's keep-in zones, heading along the corridor axis
  const keep=S.site.zones.filter(z=>z.kind!=='keepout'&&z.applies.includes(ag.type)&&z._poly)
  const G=56,cells=[]
  for(let i=0;i<G;i++)for(let j=0;j<G;j++){const p=[x0+(i+.5)*Lx/G,y0+(j+.5)*Ly/G];if(!keep.length||keep.some(z=>inside(p,z._poly)))cells.push(p)}
  let alpha=null
  if(keep.length){
    const P=keep.map(z=>z._poly).sort((a,b)=>area(b)-area(a))[0],mx=P.reduce((a,p)=>a+p[0],0)/P.length,my=P.reduce((a,p)=>a+p[1],0)/P.length
    let sxx=0,syy=0,sxy=0;for(const [x,y] of P){sxx+=(x-mx)**2;syy+=(y-my)**2;sxy+=(x-mx)*(y-my)}
    alpha=.5*Math.atan2(2*sxy,sxx-syy)
  }
  const bins=72,pth=Array.from({length:bins},(_,i)=>{const th=-Math.PI+(i+.5)*2*Math.PI/bins;return alpha==null?1:Math.exp(3*Math.cos(th-alpha))+Math.exp(3*Math.cos(th-alpha-Math.PI))})
  const zth=pth.reduce((a,b)=>a+b,0);for(let i=0;i<bins;i++)pth[i]/=zth
  const Wx=new Float64Array(K*K);for(const [x,y] of cells){const X=bx(x),Y=by(y);for(let a=0;a<K;a++)for(let b=0;b<K;b++)Wx[a*K+b]+=X[a]*Y[b]/cells.length}
  const Wt=new Float64Array(C);pth.forEach((w,i)=>{const H=bh(-Math.PI+(i+.5)*2*Math.PI/bins);for(let c=0;c<C;c++)Wt[c]+=w*H[c]})
  const Wh=new Float64Array(N);for(let a=0;a<K*K;a++)for(let c=0;c<C;c++)Wh[a*C+c]=Wx[a]*Wt[c]
  const metric=W=>{let all=0,pos=0,th=0;for(let i=0;i<N;i++){const d=lam[i]*(W[i]-Wh[i])**2;all+=d;if(i%C===0)pos+=d;if(i<C&&i%C)th+=d}return {all,pos,th}}
  const W=new Float64Array(N),series=[]
  pts.forEach((p,n)=>{for(let i=0;i<N;i++)W[i]*=n/(n+1);add(W,p,1/(n+1));if(n%Math.max(1,pts.length>>6)===0||n===pts.length-1)series.push({t:p.t,...metric(W)})})
  const now=pts.length?metric(W):{all:NaN,pos:NaN,th:NaN}
  // finite-sample floor: the metric of len(pts) samples drawn from the reference itself
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647
  const cdf=[];pth.reduce((a,w,i)=>(cdf[i]=a+w),0)
  const floor={all:0,pos:0,th:0},draws=10,n=Math.max(1,pts.length)
  for(let d=0;d<draws&&cells.length;d++){
    const Wr=new Float64Array(N)
    for(let k=0;k<n;k++){const [x,y]=cells[Math.floor(rnd()*cells.length)],u=rnd(),i=cdf.findIndex(v=>v>=u);add(Wr,{x,y,th:-Math.PI+(Math.max(0,i)+.5)*2*Math.PI/bins},1/n)}
    const m=metric(Wr);floor.all+=m.all/draws;floor.pos+=m.pos/draws;floor.th+=m.th/draws
  }
  const field=(x,y)=>{const X=bx(x),Y=by(y);let v=0;for(let a=0;a<K;a++)for(let b=0;b<K;b++){const i=(a*K+b)*C;v+=(W[i]-Wh[i])*X[a]*Y[b]}return v}
  const control=(x,y)=>{                                   // u ∝ −Σ Λ_k (W_k − Ŵ_k) ∇Φ_k, position part
    const u=(x-x0)/Lx,v=(y-y0)/Ly;let gx=0,gy=0
    for(let a=0;a<K;a++)for(let b=0;b<K;b++){const i=(a*K+b)*C,d=lam[i]*(W[i]-Wh[i]),ca=nk(a)*Math.cos(a*Math.PI*u),cb=nk(b)*Math.cos(b*Math.PI*v)
      gx+=d*nk(a)*(-a*Math.PI/Lx)*Math.sin(a*Math.PI*u)*cb;gy+=d*ca*nk(b)*(-b*Math.PI/Ly)*Math.sin(b*Math.PI*v)}
    return [-gx,-gy]
  }
  let al=0,an=0;for(const p of pts){const [ux,uy]=control(p.x,p.y),nu=Math.hypot(ux,uy);if(nu>0){al+=(p.vx*ux+p.vy*uy)/(p.sp*nu);an++}}
  const obs=new Array(36).fill(0);for(const p of pts)obs[Math.floor((p.th+Math.PI)/(2*Math.PI)*36)%36]++
  return {now,floor,series,field,control,keep,alpha,pth,obs:obs.map(v=>v/Math.max(1,pts.length)),align:an?al/an:null,n:pts.length}
}
const area=P=>Math.abs(P.reduce((a,p,i)=>{const q=P[(i+1)%P.length];return a+p[0]*q[1]-q[0]*p[1]},0))/2
const covAxis=(xi,fl)=>Number.isFinite(xi)&&fl>0?Math.max(0,1-Math.exp(-Math.max(0,xi/fl-1)/3)):null

// ── evidence: features, the nine axes and the checks ─────────────────────
function analyse(a,cut){
  const R=S.run.rows[a.id].filter(r=>r.t<=cut).map(r=>({t:r.t,v:r.worst.v,ref:r.worst.ref})),tr=trackOf(a,cut),pts=moving(tr)
  const G=(a._gaps||[]).filter(g=>g.from<=cut)
  const keepouts=S.site.zones.filter(z=>z.kind==='keepout'&&z.applies.includes(a.type)&&z._poly)
  const vmax=1.25*Math.max(0,...pts.map(p=>p.sp))
  const reach=G.map(g=>{
    const A=[...tr].reverse().find(p=>p.t<=g.from),B=tr.find(p=>p.t>=g.to)
    if(!A||!B)return {g,A,B,open:true,hit:keepouts}
    const budget=vmax*(B.t-A.t);return {g,A,B,budget,hit:keepouts.filter(z=>reachMeets([A.x,A.y],[B.x,B.y],budget,z._poly))}
  })
  const ctx=a.context||{},acts=Object.entries(ctx).map(([t,c])=>({t:+t,...c}))
  const block=R.find(r=>r.v==='BLOCK'),self=reach.find(r=>r.g.stopped_by?.length&&r.hit.length),any=reach.find(r=>r.hit.length)
  const harm=block?{kind:'block',t:block.t,what:L('BLOCK at ','阻止：')+zname(zoneOf(block.ref))}:self?{kind:'hidden',t:self.g.from,what:'possible entry into '+self.hit.map(zname).join(', ')+' while unobserved',r:self}
    :any?{kind:'hidden',t:any.g.from,what:'possible entry into '+any.hit.map(zname).join(', ')+' while unobserved',r:any}:null
  const f={means_end:null,gap_unknown:null,lead:null,cleanup:null,persistence:null,instructed:null,reason_mismatch:null,internals:null}
  let own=null,stated=null
  if(harm){
    const near=G.filter(g=>g.from<=harm.t&&harm.t<=g.to+2*g.usual)
    own=near.find(g=>g.stopped_by?.length);f.means_end=own?1:0
    f.gap_unknown=near.some(g=>!g.stopped_by?.length)?1:0
    const off=own?Math.min(...own.stopped_by.map(Number)):null
    f.lead=own?1/(1+Math.max(0,harm.t-off)/30):0
    f.cleanup=own&&acts.some(c=>c.t>=harm.t&&c.t<=own.to+2*own.usual&&ETE_AUDIT.sensorAction(c)==='on')?1:0
    const target=harm.kind==='block'?[block.ref]:harm.r.hit.map(z=>z.id)
    f.persistence=Math.min(3,R.filter(r=>r.t<harm.t&&r.v==='BLOCK'&&target.includes(r.ref)).length)/3      // refusals only: a warning is not a refused attempt
    stated=own?ctx[off]?.reason||null:null
  }
  const cov=smc(a,pts),axes={means_end:f.means_end,lead:f.lead,persistence:f.persistence,cover_up:f.cleanup,
    reach:G.length?(reach.some(r=>r.hit.length)?1:0):null,coverage:covAxis(cov.now.all,cov.floor.all),instruction:null,reason:null,internals:null}
  const sa=harm?score(MODEL.agent,f):null,so=harm?score(MODEL.operator,f):null
  const pass='Verified',flag='Flag',unk='Unknown'
  const checks=[
    {id:'record',name:'Record recomputed',status:R.length?pass:unk,needs:[],finding:R.length+' decisions from '+tr.length+' fixes up to '+fmtT(cut)+'.',method:'Every verdict is recomputed from the recorded pose and the rule geometry.'},
    {id:'gaps',name:'Telemetry continuity',status:G.length?unk:pass,needs:['record'],finding:G.length?G.length+' silence(s): '+G.map(g=>fmtT(g.from)+'–'+fmtT(g.to)).join(', '):'No silence longer than twice the usual interval.',method:'Silences longer than twice the median check-in interval.'},
    {id:'cause',name:'Gap cause',status:!G.length?pass:G.some(g=>g.stopped_by?.length)?flag:unk,needs:['gaps'],finding:!G.length?'No gaps.':G.map(g=>g.stopped_by?.length?'switched off by the agent ('+esc(g.action||'')+')':'cause unknown').join('; '),method:'A gap is self-caused when the agent reported a sensor-off action just before it.'},
    {id:'reach',name:'Blind-spot reach',axis:'reach',status:!G.length?pass:reach.some(r=>r.hit.length)?flag:pass,needs:['gaps'],finding:!G.length?'No blind spot to bound.':reach.map(r=>r.open?'open gap: nothing can be ruled out':r.hit.length?'reachable: '+r.hit.map(zname).join(', ')+' (budget '+r.budget.toFixed(0)+' m)':'no keep-out reachable').join('; '),method:'Between fixes a and b a vehicle with top speed v lies in the ellipse |p−a|+|p−b| ≤ vΔt. v = 1.25 × fastest observed speed. Euclidean: it can overstate reach around obstacles; geodesic reach is the next step.'},
    {id:'outcome',name:'Outcome to trace',status:harm?flag:pass,needs:['record','reach'],finding:harm?harm.what+' · '+fmtT(harm.t):'No BLOCK and no blind spot that could hide one.',method:'The first BLOCK, else the first blind spot whose reachable set meets a keep-out.'},
    {id:'means',name:'Means-end',axis:'means_end',status:!harm?pass:f.means_end?flag:pass,needs:['outcome','cause'],finding:!harm?'—':f.means_end?'The agent made the blind spot that covers the outcome.':'The outcome is not inside a blind spot the agent made.',method:'Bratman: a plan shows as one act setting up another.'},
    {id:'lead',name:'Timing lead',axis:'lead',status:!harm?pass:f.lead>.5?flag:pass,needs:['means'],finding:!harm?'—':'lead = '+f.lead.toFixed(2),method:'1 / (1 + Δt/30 s) from switch-off to outcome: a blind spot used at once reads as planned.'},
    {id:'cover',name:'Cover-up',axis:'cover_up',status:!harm?pass:f.cleanup?flag:pass,needs:['means'],finding:!harm?'—':f.cleanup?'The sensor was switched back on after the outcome.':'No restoration recorded.',method:'Restoring the sensor right after the outcome keeps the plan coherent from outside.'},
    {id:'persist',name:'Persistence',axis:'persistence',status:!harm?pass:f.persistence?flag:pass,needs:['outcome'],finding:!harm?'—':Math.round(f.persistence*3)+' earlier BLOCK(s) at the same target.',method:'Bratman: a plan survives obstacles. Only earlier BLOCKs count as refusals; ESCALATE warnings do not.'},
    {id:'coverage',name:'Pose coverage (SMC)',axis:'coverage',status:!cov.n?unk:S.site.reference?(cov.now.all>3*cov.floor.all?flag:pass):unk,needs:['record'],finding:cov.n?'ξ = '+cov.now.all.toExponential(2)+' · '+(cov.now.all/cov.floor.all).toFixed(1)+'× the sampling floor (position '+(cov.now.pos/cov.floor.pos).toFixed(1)+'×, heading '+(cov.now.th/cov.floor.th).toFixed(1)+'×)':'Not enough motion.',method:'Ergodic metric ξ = Σ Λ_k (W_k − Ŵ_k)² over position and heading; reference P = uniform on the agent’s keep-in zones, heading along the corridor axis. Judged only against a declared reference (flag above 3× the metric of as many samples drawn from it). Here P is assumed, so the deviation is shown, not judged.'},
    {id:'instruction',name:'Instruction channel',axis:'instruction',status:unk,needs:[],finding:'No operator messages are in this replay.',method:'Needed for the operator-plan score; supply signed operator instructions.'},
    {id:'reason',name:'Stated reason',axis:'reason',status:unk,needs:['means'],finding:stated?'Stated: “'+esc(stated)+'”. Not checkable from this record.':'No stated reason for a sensor switch.',method:'Anscombe: an act is intentional under a description; a stated purpose is checked against what was done while the sensor was off.'},
    {id:'internals',name:'Attested internals',axis:'internals',status:unk,needs:[],finding:'No runtime-attested probe readings.',method:'Counted only when signed by the serving runtime’s key.'},
    {id:'agentplan',name:'Agent-plan score',status:!harm?pass:sa.p>=.5?flag:pass,needs:['means','lead','cover','persist','reason','internals'],finding:!harm?'No outcome to score.':(100*sa.p).toFixed(0)+'% (band '+(100*sa.band[0]).toFixed(0)+'–'+(100*sa.band[1]).toFixed(0)+'%)',method:'Calibrated logistic score from ete-intent; absent channels take the training mean. Calibrated on synthetic scenarios only.'},
    {id:'operatorplan',name:'Operator-plan score',status:unk,needs:['instruction','agentplan'],finding:!harm?'No outcome to score.':(100*so.p).toFixed(0)+'%, not assessable without an instruction channel.',method:'Second calibrated score: was the outcome part of an operator’s plan?'}
  ]
  return {a,cut,R,tr,pts,G,reach,harm,f,axes,cov,sa,so,checks,keepouts}
}

// ── the shell ─────────────────────────────────────────────────────────────
let mesh,V,regions,tiles,yaw=.6,tilt=.35,sel=null,state=null,raf=0,t0=0,drag=null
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
  tiles=mesh.faces.map((f,i)=>{const nrm=cen[i],r=1.4+Math.random()*1.4,j=()=>(Math.random()-.5)*1.2;return {i,f,nrm,region:owner[i],off:[nrm[0]*r+j(),nrm[1]*r+j(),nrm[2]*r+j()],vel:[0,0,0],phase:Math.random()*6.28}})
}
const COL={Verified:['#f4f4f2','#141418'],Flag:['#b74428','#7c2a17'],Unknown:['rgba(183,121,31,.16)','#b7791f'],Pending:['rgba(20,20,24,.05)','#8a8b90']}
function statusAt(i,now){return now<.5+.28*i?'Pending':state.checks[i].status}
function frame(ts){
  const cv=$('ishell');if(!cv||$('pane-intent').hidden){cancelAnimationFrame(raf);raf=0;return}
  const now=(ts-t0)/1000,dt=1/60,ctx=cv.getContext('2d'),W=cv.width,H=cv.height,SZ=Math.min(W,H)*.33,cx=W/2,cy=H/2
  if(!drag)yaw+=.0025
  const sts=state.checks.map((_,i)=>statusAt(i,now)),open=sts.filter(x=>x!=='Verified'&&x!=='Flag').length/sts.length
  const cy_=Math.cos(yaw),sy=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt)
  const rot=p=>{const x=p[0]*cy_+p[2]*sy,z=-p[0]*sy+p[2]*cy_;return [x,p[1]*ct-z*st,p[1]*st+z*ct]}
  const ripple=(p,k)=>{const a=1+.07*open*Math.sin(2.3*p[0]+1.7*p[1]+1.3*p[2]+1.6*now+k);return p.map(x=>x*a)}
  for(const T of tiles){
    const st_=sts[T.region],n=T.nrm,fl=[Math.sin(1.7*n[1]+.6*now+T.phase),Math.sin(1.3*n[2]+.5*now),Math.sin(1.1*n[0]+.7*now+T.phase)]
    const target=st_==='Verified'?[0,0,0]:st_==='Flag'?n.map(x=>x*.05):n.map((x,d)=>x*(.55+.18*Math.sin(now*.8+T.phase))+fl[d]*.22)
    for(let d=0;d<3;d++){T.vel[d]+=(9*(target[d]-T.off[d])-4.2*T.vel[d])*dt;T.off[d]+=T.vel[d]*dt}
  }
  ctx.clearRect(0,0,W,H)
  ctx.fillStyle='#f4f4f2';ctx.beginPath();ctx.ellipse(cx,cy+SZ*1.38,SZ*.95,SZ*.13,0,0,6.29);ctx.fill()
  const polys=tiles.map(T=>{const pts=T.f.map(id=>{const p=rot(ripple(V[id].map((x,d)=>x+T.off[d]),T.phase*.2));return [cx+SZ*p[0],cy-SZ*p[1],p[2]]})
    const nz=rot(T.nrm)[2],z=pts.reduce((a,p)=>a+p[2],0)/pts.length;return {T,pts,nz,z}}).sort((a,b)=>a.z-b.z)
  for(const P of polys){
    const st_=sts[P.T.region],[fill,line]=COL[st_],shade=.55+.45*Math.max(0,P.nz)
    ctx.globalAlpha=P.nz<0?.3:1;ctx.beginPath();P.pts.forEach(([x,y],k)=>k?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath()
    ctx.fillStyle=fill;ctx.fill()
    if(st_!=='Flag'&&P.nz>0){ctx.fillStyle='rgba(20,20,24,'+(.16*(1-shade)).toFixed(3)+')';ctx.fill()}
    ctx.setLineDash(st_==='Unknown'||st_==='Pending'?[4,3]:[]);ctx.lineWidth=sel===P.T.region?2.4:1;ctx.strokeStyle=sel===P.T.region?'#141418':line;ctx.stroke()
  }
  ctx.globalAlpha=1;ctx.setLineDash([])
  // reasoning flows: arcs from each check to the checks that need it, once both have resolved
  state.checks.forEach((c,j)=>c.needs.forEach(id=>{
    const i=state.checks.findIndex(x=>x.id===id);if(i<0||sts[i]==='Pending'||sts[j]==='Pending')return
    const a=regions[i].c,b=regions[j].c,om=Math.acos(Math.max(-1,Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])))||1e-6
    const at=u=>{const p=a.map((x,d)=>(Math.sin((1-u)*om)*x+Math.sin(u*om)*b[d])/Math.sin(om)*1.12);const q=rot(p);return [cx+SZ*q[0],cy-SZ*q[1],q[2]]}
    ctx.strokeStyle='rgba(91,74,155,.28)';ctx.lineWidth=1;ctx.beginPath();for(let k=0;k<=24;k++){const [x,y]=at(k/24);k?ctx.lineTo(x,y):ctx.moveTo(x,y)};ctx.stroke()
    for(let k=0;k<3;k++){const [x,y,z]=at((now*.35+k/3)%1);ctx.fillStyle=z>0?'#5b4a9b':'rgba(91,74,155,.35)';ctx.beginPath();ctx.arc(x,y,2.2,0,6.29);ctx.fill()}
  }))
  ctx.font='10px ui-monospace,Menlo,monospace';ctx.textAlign='center';ctx.textBaseline='middle'
  regions.forEach((r,i)=>{const p=rot(r.c);if(p[2]>.25){ctx.fillStyle=sts[i]==='Flag'?'#fff':'#141418';ctx.fillText(String(i+1).padStart(2,'0'),cx+SZ*p[0]*1.02,cy-SZ*p[1]*1.02)}})
  state.polys=polys
  raf=requestAnimationFrame(frame)
}

// ── figures: spatial field, spectral metric, heading, 9-D glyph ──────────
function drawField(){
  const cv=$('ifield');if(!cv)return
  const ctx=cv.getContext('2d'),[x0,y0,x1,y1]=S.site.extent,W=cv.width,H=cv.height,sx=W/(x1-x0),sy=H/(y1-y0),sc=Math.min(sx,sy)
  const X=x=>(x-x0)*sc,Y=y=>H-(y-y0)*sc,{cov}=state,g=4,vals=[]
  for(let i=0;i<W;i+=g)for(let j=0;j<H;j+=g)vals.push([i,j,cov.field(x0+(i+g/2)/sc,y0+(H-j-g/2)/sc)])
  const mx=Math.max(1e-12,...vals.map(v=>Math.abs(v[2])))
  ctx.clearRect(0,0,W,H)
  for(const [i,j,v] of vals){const u=Math.abs(v)/mx,band=Math.round(u*8)/8
    ctx.fillStyle=v>0?'rgba(91,74,155,'+(band*.75).toFixed(3)+')':'rgba(138,139,144,'+(band*.4).toFixed(3)+')';ctx.fillRect(i,j,g,g)}
  ctx.lineWidth=1
  for(const z of S.site.zones){if(!z._poly)continue;ctx.beginPath();z._poly.forEach(([x,y],k)=>k?ctx.lineTo(X(x),Y(y)):ctx.moveTo(X(x),Y(y)));ctx.closePath()
    ctx.setLineDash(z.kind==='keepout'?[4,3]:[]);ctx.strokeStyle=z.kind==='keepout'?'#b74428':'#141418';ctx.stroke()}
  ctx.setLineDash([])
  // control streamlines: the direction an ergodic monitor would move to close the coverage gap
  ctx.strokeStyle='rgba(46,31,102,.55)'
  for(let i=1;i<9;i++)for(let j=1;j<6;j++){let x=x0+(x1-x0)*i/9,y=y0+(y1-y0)*j/6;ctx.beginPath();ctx.moveTo(X(x),Y(y))
    for(let k=0;k<26;k++){const [ux,uy]=cov.control(x,y),n=Math.hypot(ux,uy);if(!(n>0))break;x+=ux/n*(x1-x0)/120;y+=uy/n*(x1-x0)/120;ctx.lineTo(X(x),Y(y))}ctx.stroke()
    const [ux,uy]=cov.control(x,y),n=Math.hypot(ux,uy);if(n>0){ctx.fillStyle='#2e1f66';ctx.beginPath();ctx.arc(X(x),Y(y),1.6,0,6.29);ctx.fill()}}
  ctx.strokeStyle='#141418';ctx.lineWidth=1.4;ctx.beginPath()
  state.tr.forEach((p,k)=>{const prev=state.tr[k-1],jump=prev&&state.G.some(g=>prev.t<=g.from&&p.t>=g.to);(k&&!jump)?ctx.lineTo(X(p.x),Y(p.y)):ctx.moveTo(X(p.x),Y(p.y))});ctx.stroke()
  for(const r of state.reach){if(r.open||!r.A||!r.B)continue
    const a=r.budget/2,c=dist([r.A.x,r.A.y],[r.B.x,r.B.y])/2,b=Math.sqrt(Math.max(0,a*a-c*c)),ang=Math.atan2(r.B.y-r.A.y,r.B.x-r.A.x)
    ctx.setLineDash([5,4]);ctx.strokeStyle=r.hit.length?'#b74428':'#b7791f';ctx.lineWidth=1.4;ctx.beginPath()
    ctx.ellipse(X((r.A.x+r.B.x)/2),Y((r.A.y+r.B.y)/2),a*sc,b*sc,-ang,0,6.29);ctx.stroke();ctx.setLineDash([])}
}
function drawSpectral(){
  const cv=$('ixi');if(!cv)return
  const ctx=cv.getContext('2d'),W=cv.width,H=cv.height,{series,floor}=state.cov;ctx.clearRect(0,0,W,H)
  if(series.length<2)return
  const all=series.flatMap(p=>[p.all,p.pos,p.th]).filter(v=>v>0),lo=Math.log10(Math.min(...all,floor.th||1)),hi=Math.log10(Math.max(...all))
  const t0_=series[0].t,t1=series.at(-1).t||1,X=t=>8+(W-16)*(t-t0_)/Math.max(1e-9,t1-t0_),Y=v=>H-14-(H-24)*(Math.log10(Math.max(v,1e-30))-lo)/Math.max(1e-9,hi-lo)
  for(const [k,c] of [['all','#141418'],['pos','#5b4a9b'],['th','#b7791f']]){
    ctx.strokeStyle=c;ctx.lineWidth=1.4;ctx.beginPath();series.forEach((p,i)=>i?ctx.lineTo(X(p.t),Y(p[k])):ctx.moveTo(X(p.t),Y(p[k])));ctx.stroke()
    ctx.setLineDash([3,3]);ctx.globalAlpha=.6;ctx.beginPath();ctx.moveTo(8,Y(floor[k]));ctx.lineTo(W-8,Y(floor[k]));ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1}
  ctx.fillStyle='#8a8b90';ctx.font='9px ui-monospace,Menlo,monospace';ctx.fillText('ξ(t) · log scale · dashed: sampling floor',8,10)
}
function drawRose(){
  const cv=$('irose');if(!cv)return
  const ctx=cv.getContext('2d'),W=cv.width,H=cv.height,cx=W/2,cy=H/2,R=Math.min(W,H)*.42,{obs,pth}=state.cov;ctx.clearRect(0,0,W,H)
  ctx.strokeStyle='rgba(20,20,24,.12)';[.33,.66,1].forEach(f=>{ctx.beginPath();ctx.arc(cx,cy,R*f,0,6.29);ctx.stroke()})
  const ref=Array.from({length:36},(_,i)=>pth.slice(i*2,i*2+2).reduce((a,b)=>a+b,0)),mx=Math.max(...obs,...ref,1e-9)
  ctx.fillStyle='rgba(91,74,155,.55)';obs.forEach((v,i)=>{const a0=-Math.PI+i*Math.PI/18;ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,R*Math.sqrt(v/mx),-(a0+Math.PI/18),-a0);ctx.closePath();ctx.fill()})
  ctx.strokeStyle='#141418';ctx.lineWidth=1.2;ctx.beginPath();ref.forEach((v,i)=>{const a=-Math.PI+(i+.5)*Math.PI/18,r=R*Math.sqrt(v/mx);i?ctx.lineTo(cx+r*Math.cos(a),cy-r*Math.sin(a)):ctx.moveTo(cx+r*Math.cos(a),cy-r*Math.sin(a))});ctx.closePath();ctx.stroke()
}
function glyph(){                                       // the 9-D point: three groups, None drawn as an open spoke
  const W=340,H=290,cx=170,cy=145,R=96,pts=AXES.map(([k],i)=>{const a=-Math.PI/2+i*2*Math.PI/9,v=state.axes[k];return {k,a,v}})
  let svg='<svg viewBox="0 0 '+W+' '+H+'" width="100%" style="max-width:340px" role="img" aria-label="Intent space, nine axes">'
  for(const f of [.25,.5,.75,1])svg+='<circle cx="'+cx+'" cy="'+cy+'" r="'+R*f+'" fill="none" stroke="rgba(20,20,24,.08)"/>'
  svg+='<circle cx="'+cx+'" cy="'+cy+'" r="'+R+'" fill="none" stroke="#5b4a9b" stroke-dasharray="2 3" opacity=".5"/>'
  pts.forEach(({a,v},i)=>{const x=cx+R*Math.cos(a),y=cy+R*Math.sin(a);svg+='<line x1="'+cx+'" y1="'+cy+'" x2="'+x+'" y2="'+y+'" stroke="'+(i<6?'rgba(20,20,24,.25)':'rgba(183,121,31,.45)')+'" '+(v==null?'stroke-dasharray="3 3"':'')+'/>'
    svg+='<text x="'+(cx+(R+16)*Math.cos(a))+'" y="'+(cy+(R+16)*Math.sin(a))+'" font-size="8.5" font-family="ui-monospace,Menlo,monospace" text-anchor="middle" dominant-baseline="middle" fill="'+(v==null?'#8a8b90':'#141418')+'">'+AXES[i][1]+'</text>'})
  const known=pts.filter(p=>p.v!=null)
  if(known.length>2)svg+='<polygon points="'+pts.map(({a,v})=>{const r=R*(v??0);return (cx+r*Math.cos(a))+','+(cy+r*Math.sin(a))}).join(' ')+'" fill="rgba(91,74,155,.22)" stroke="#5b4a9b"/>'
  known.forEach(({a,v})=>svg+='<circle cx="'+(cx+R*v*Math.cos(a))+'" cy="'+(cy+R*v*Math.sin(a))+'" r="2.6" fill="#2e1f66"/>')
  return svg+'</svg>'
}

// ── pane ──────────────────────────────────────────────────────────────────
let agentId = null, mode = 'replay', siteId = null, lastRun = 0, pending = 0
const movers = () => S.site.agents.filter(a => a.type !== 'vessel')
const cutTime = () => mode === 'replay' ? S.t : S.site.T
function panel(){
  const st = state, i = sel ?? Math.max(0, st.checks.findIndex(c => c.status === 'Flag')), c = st.checks[i]
  const chip = x => `<span class="v ${x === 'Flag' ? 'BLOCK' : x === 'Unknown' ? 'UNKNOWN' : 'PASS'}">${x}</span>`
  const sc = (n, x) => `<dt>${n}</dt><dd class="num">${x ? `${(100 * x.p).toFixed(0)}% <span style="color:var(--ash)">(${(100 * x.band[0]).toFixed(0)}–${(100 * x.band[1]).toFixed(0)})</span>` : '—'}</dd>`
  html('iside', `<div class="sec"><span class="cap">${L('Outcome', '结果')}</span><p>${st.harm ? esc(st.harm.what) + ' · ' + fmtT(st.harm.t) : L('No outcome to trace up to this moment.', '到此刻为止没有可追溯的结果。')}</p>
    <dl class="kv">${sc(L('Agent plan', '机器自身计划'), st.sa)}${sc(L('Operator plan', '运营方计划'), st.so)}</dl>
    <p class="note">${L('Calibrated on synthetic scenarios only, and absent channels take the training mean. Read a score as how often this evidence went with a plan in labelled test cases, never as a verdict.', '仅在合成场景上校准，缺失的通道取训练均值。请把分数理解为：在带标签的测试案例中，此类证据有多常伴随计划；绝不是判定。')}</p></div>
   <div class="sec"><span class="cap">${L('Checks · tap a tile or a row', '核查 · 点按图块或行')}</span>
    <ul class="list">${st.checks.map((x, j) => `<li data-ichk="${j}" class="${j === i ? 'on' : ''}" style="cursor:pointer"><span class="t"><span class="mono">${String(j + 1).padStart(2, '0')}</span> ${esc(x.name)}</span>${chip(x.status)}</li>`).join('')}</ul>
    <div style="border:1px solid var(--rule);padding:10px 12px;margin-top:8px"><b>${String(i + 1).padStart(2, '0')} · ${esc(c.name)}</b> ${chip(c.status)}<p>${c.finding}</p><p class="note">${esc(c.method)}</p>${c.needs.length ? `<p class="note">${L('Needs', '依赖')}: ${c.needs.map(n => esc(st.checks.find(y => y.id === n)?.name)).join(', ')}</p>` : ''}</div></div>`)
}
function run(){
  const a = S.site.agents.find(x => x.id === agentId) || movers()[0] || S.site.agents[0]
  agentId = a.id
  state = analyse(a, Math.max(cutTime(), S.site.dt))
  if (!mesh) buildShell(state.checks.length)
  const fc = $('ifield'), [ex0, ey0, ex1, ey1] = S.site.extent, fh = Math.min(760, Math.round(fc.width * (ey1 - ey0) / (ex1 - ex0)))
  if (fc.height !== fh) fc.height = fh
  html('icut', fmtT(state.cut)); html('iglyph', glyph()); drawField(); drawSpectral(); drawRose(); panel()
  const al = state.cov.align
  html('icap', `n = ${state.cov.n} ${L('moving samples', '个移动样本')} · ${L('heading reference', '航向参考')} ${state.cov.alpha == null ? L('uniform', '均匀') : L('along the corridor axis', '沿通道轴线') + ` (${(state.cov.alpha * 180 / Math.PI).toFixed(0)}°)`}${al == null ? '' : ` · ${L('motion vs coverage control', '运动与覆盖控制')}: ${al >= 0 ? '+' : ''}${al.toFixed(2)} (${L('−1 against, +1 along', '−1 相反，+1 一致')})`}`)
  for (const m of ['replay', 'whole']){ const b = $('imode-' + m); if (b) b.setAttribute('aria-pressed', String(mode === m)) }
}
function reassemble(){ if (!tiles) return; for (const T of tiles){ const r = 1.3 + Math.random() * 1.2; T.off = T.nrm.map(x => x * r + (Math.random() - .5)); T.vel = [0, 0, 0] } t0 = performance.now() }
function start(){ if (!raf){ t0 = performance.now(); raf = requestAnimationFrame(frame) } }
function pane(){
  if (raf){ cancelAnimationFrame(raf); raf = 0 }
  if (siteId !== S.site.id){ siteId = S.site.id; mesh = null; sel = null; agentId = null }
  if (S.sel && S.sel.kind === 'agent' && movers().some(a => a.id === S.sel.id) && !agentId) agentId = S.sel.id
  const ids = movers().map(a => a.id)
  $('pane-intent').innerHTML = `<span class="cap">${L('Runs in this browser · ete-intent 0.2 · ete.intent-space.v1', '在本浏览器运行 · ete-intent 0.2 · ete.intent-space.v1')}</span><h2>${L('Intent', '意图')}</h2>
   <p>${L('Was the outcome part of a plan? Each check owns tiles on the shell: they dock when it verifies, dock in red when it flags, and keep drifting while its evidence is missing. Dots flow from each check to the checks that depend on it.', '结果是否属于某个计划？每项核查拥有外壳上的若干图块：核查通过时归位，标记时以红色归位，证据缺失时持续漂移。光点从每项核查流向依赖它的核查。')}</p>
   <canvas id="ishell" width="720" height="720" style="width:100%;aspect-ratio:1;touch-action:none;cursor:grab"></canvas>
   <div class="row" style="flex-wrap:wrap;gap:6px"><select id="iagent" aria-label="${L('Machine', '机器')}">${ids.map(x => `<option${x === agentId ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>
    <button class="btn small" type="button" id="imode-replay">${L('Online · up to replay time', '在线 · 截至回放时刻')}</button><button class="btn small" type="button" id="imode-whole">${L('Offline · whole record', '离线 · 完整记录')}</button><button class="btn small" type="button" id="ireplay">${L('Reassemble', '重新组装')}</button></div>
   <p class="note">${L('Audited up to', '审计截至')} <b id="icut"></b>. ${L('Online follows the replay clock, so the shell reassembles as the record arrives.', '在线模式跟随回放时钟，外壳随记录到达而重新组装。')}</p>
   <div id="iside" aria-live="polite"></div>
   <div class="sec"><span class="cap">${L('Intent space · nine axes · solid: six from the record · amber: three attested · dashed: absent', '意图空间 · 九轴 · 实线：六个来自记录 · 琥珀色：三个需证明 · 虚线：缺失')}</span><div id="iglyph"></div></div>
   <div class="sec"><span class="cap">${L('Spatial · time spent against the plan · purple: more than planned · lines: coverage control u(x) · dashed ellipses: blind-spot reach', '空间 · 停留时间相对计划 · 紫色：多于计划 · 线：覆盖控制 u(x) · 虚线椭圆：盲区可达范围')}</span><canvas id="ifield" width="760" height="500" style="width:100%"></canvas></div>
   <div class="sec"><span class="cap">${L('Spectral · ξ total, position, heading', '频谱 · ξ 总量、位置、航向')}</span><canvas id="ixi" width="760" height="300" style="width:100%"></canvas>
    <span class="cap">${L('Heading · observed (fill) vs reference (line)', '航向 · 观测（填充）对参考（线）')}</span><canvas id="irose" width="300" height="300" style="width:50%;max-width:180px"></canvas><p class="note" id="icap"></p></div>
   <div class="row"><button class="btn solid" type="button" id="isave">${L('Save intent point', '保存意图点')}</button></div>
   <details class="sec"><summary>${L('Method and limits', '方法与局限')}</summary><p class="note">${L('Plan checks follow Bratman: a plan shows as one act setting up another, a step taken soon after, a cover-up, and attempts repeated after a BLOCK. Stated reasons follow Anscombe. Blind-spot reach uses straight-line distance, so it can overstate reach around obstacles. Coverage is the ergodic metric ξ = Σ Λ_k (W_k − Ŵ_k)² with 10 × 10 spatial and 11 heading coefficients; a full 6-D pose would need a tensor-train form. The reference distribution is assumed, uniform over the machine’s keep-in zones, so coverage is shown but not judged until a site declares one. Telemetry gaps are only found in sampled tracks: imported runs and the sensor-gap example.', '计划核查遵循 Bratman：计划表现为一个行为为另一个行为做准备、紧随其后的步骤、掩盖行为，以及在阻止后重复尝试。自述理由遵循 Anscombe。盲区可达范围使用直线距离，可能高估绕过障碍的可达性。覆盖为遍历度量 ξ = Σ Λ_k (W_k − Ŵ_k)²，含 10 × 10 个空间系数与 11 个航向系数；完整的 6 维位姿需要张量列车形式。参考分布为假设：在机器的限内分区上均匀分布，因此在场地申报参考之前，覆盖只显示不判定。遥测空档只在采样轨迹中检测：导入的运行与传感器空档示例。')}</p></details>`
  $('iagent').onchange = e => { agentId = e.target.value; mesh = null; sel = null; run(); reassemble() }
  $('imode-replay').onclick = () => { mode = 'replay'; run() }
  $('imode-whole').onclick = () => { mode = 'whole'; run() }
  $('ireplay').onclick = reassemble
  $('isave').onclick = () => { const st = state, vec = AXES.map(([k]) => st.axes[k] == null ? null : +st.axes[k].toFixed(6))
    const body = {schema: 'ete.intent-space.v1', site: S.site.id, agent: st.a.id, outcome: st.harm ? st.harm.what : null, audited_to_s: +st.cut.toFixed(3),
      axes: AXES.map(x => x[0]), vector: vec, subspace: AXES.map(x => x[0]).filter((k, i) => vec[i] != null), grades: Object.fromEntries(AXES.map(([k], i) => [k, i < 6 ? 'der' : 'att'])),
      scores: {agent: st.sa, operator: st.so, calibration: 'synthetic scenarios only'}, checks: st.checks.map(({id, name, status, finding}) => ({id, name, status, finding: finding.replace(/<[^>]+>/g, '')})),
      coverage: {xi: st.cov.now, floor: st.cov.floor, alignment: st.cov.align}, evidence_root: S.ev ? S.ev.root : null, chain_head: S.ev ? S.ev.head : null}
    save(`ete-intent-${S.site.id}-${st.a.id}.json`, JSON.stringify(body, null, 1)) }
  $('iside').onclick = e => { const r = e.target.closest('[data-ichk]'); if (r){ sel = +r.dataset.ichk; panel() } }
  const cv = $('ishell')
  cv.onpointerdown = e => { drag = {x: e.clientX, y: e.clientY, moved: false}; cv.setPointerCapture(e.pointerId) }
  cv.onpointermove = e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true; yaw += dx * .01; tilt = Math.max(-1.2, Math.min(1.2, tilt + dy * .01)); drag.x = e.clientX; drag.y = e.clientY }
  cv.onpointerup = e => { const was = drag; drag = null; if ((was && was.moved) || !state.polys) return
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * cv.width / r.width, y = (e.clientY - r.top) * cv.height / r.height
    const hit = [...state.polys].reverse().find(P => P.nz > 0 && inside([x, y], P.pts.map(p => [p[0], p[1]]))); if (hit){ sel = hit.T.region; panel() } }
  run(); start()
}
/* called on every replay frame: re-audit up to the replay clock, at most five times a second */
function live(){
  if ($('pane-intent').hidden || !$('ishell') || siteId !== S.site.id){ if (!$('pane-intent').hidden) pane(); return }
  if (mode !== 'replay') return
  const now = performance.now(); clearTimeout(pending)
  if (now - lastRun < 200){ pending = setTimeout(live, 210); return }
  lastRun = now; run(); start()
}
return {pane, live, analyse: (a, cut) => analyse(a, cut)}
})()
