// First-order upwind solution of |grad T| = w. Infinity denotes a masked or unreachable sample.
function fastMarch(W,H,h,weight,source){
  const n=W*H,T=Array(n).fill(Infinity),done=new Uint8Array(n),trial=new Set()
  if(!Number.isFinite(weight[source]))return T
  T[source]=0
  trial.add(source)
  function nbr(i){return [i%W?i-1:-1,i%W<W-1?i+1:-1,i-W,i+W]}
  while(trial.size){
    let u=-1
    for(const i of trial)if(u<0||T[i]<T[u])u=i
    trial.delete(u);done[u]=1
    for(const v of nbr(u)){
      if(done[v]||!Number.isFinite(weight[v]))continue
      const [l,r,b,t]=nbr(v).map(i=>done[i]?T[i]:Infinity)
      const x=Math.min(l,r),y=Math.min(b,t),d=h*weight[v]
      const cost=Math.abs(x-y)>=d?Math.min(x,y)+d:(x+y+Math.sqrt(2*d*d-(x-y)**2))/2
      T[v]=Math.min(T[v],cost);trial.add(v)
    }
  }
  return T
}
function gridAt(site,robot,t,z){
  const [x0,y0,x1,y1]=site.extent,h=Math.max(x1-x0,y1-y0)/56
  const W=Math.max(1,Math.floor((x1-x0)/h)),H=Math.max(1,Math.floor((y1-y0)/h))
  const centers=Array.from({length:W*H},(_,i)=>[x0+(i%W+.5)*h,y0+(Math.floor(i/W)+.5)*h])
  const clearance=centers.map(([x,y])=>{
    const hits=evalPose(site,robot,x,y,z,t)
    return hits.length?Math.min(...hits.map(r=>r.c)):null
  })
  return {W,H,h,centers,clearance,t,z}
}
function fieldInput(){
  const m=machine(current()),first=m.track[0],grid=gridAt(s,m,current().t,current().pose?.[2]??first[3]??0)
  let seed=-1,dist=Infinity
  grid.centers.forEach(([x,y],i)=>{
    const d=Math.hypot(x-first[1],y-first[2]),c=grid.clearance[i]
    if(c!=null&&c>=0&&d<dist){dist=d;seed=i}
  })
  return {...grid,seed,robot:m.id,run:s.run}
}
function fieldDiagram(grid,alpha){
  const {W,H,h,clearance,centers,seed}=grid
  const weights=clearance.map(c=>c==null||c<0?Infinity:1+alpha*Math.exp(-c/(2*h)))
  const T=fastMarch(W,H,h,weights,seed),known=T.filter(Number.isFinite),mx=Math.max(...known,0)
  const cells=T.map((v,i)=>{
    const color=i===seed?'#ff9b46':clearance[i]===null?'#aab0ba':!Number.isFinite(weights[i])?'#172734':!Number.isFinite(v)?'#816796':'hsl('+(174+v/(mx||1)*40)+' 53% '+(81-v/(mx||1)*49)+'%)'
    return '<rect data-seed="'+i+'" x="'+(i%W)+'" y="'+(H-1-Math.floor(i/W))+'" width="1.02" height="1.02" fill="'+color+'"><title>Cell '+i+' · '+(Number.isFinite(v)?v.toFixed(2):'no cost')+'</title></rect>'
  }).join('')
  const desc=seed<0?'No eligible origin at this time and height.':'Origin at ('+centers[seed].map(v=>v.toFixed(2)).join(', ')+') m. Maximum weighted cost '+mx.toFixed(1)+' m.'
  return {svg:'<svg class="gridMap" viewBox="0 0 '+W+' '+H+'" aria-label="Weighted distance field">'+cells+'</svg>',headline:known.length+' / '+T.length+' cells reached',detail:desc+' Grid step '+h.toFixed(3)+' m. Time '+grid.t+' s. Height '+grid.z+' m.',data:{...grid,alpha,T,method:'First order fast marching, w = 1 + alpha exp(-clearance / 2h), null cost means inaccessible or unknown. Rows start at min y.'}}
}
const sub3=(a,b)=>a.map((v,i)=>v-b[i])
const dot3=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0)
function segmentGap(a,b,c,d){
  const u=sub3(b,a),v=sub3(d,c),w=sub3(a,c)
  const A=dot3(u,u),B=dot3(u,v),C=dot3(v,v),D=dot3(u,w),E=dot3(v,w),det=A*C-B*B
  let t=det>1e-14?bounded((B*E-C*D)/det,0,1):0
  const q=bounded((B*t+E)/C,0,1)
  t=bounded((B*q-D)/A,0,1)
  return Math.hypot(...w.map((x,i)=>x+t*u[i]-q*v[i]))
}
function knot(lift,radius,angle){
  const n=144,pts=Array.from({length:n},(_,i)=>{
    const a=2*Math.PI*i/n
    return [Math.sin(a)+2*Math.sin(2*a),Math.cos(a)-2*Math.cos(2*a),-lift*Math.sin(3*a)]
  })
  const at=i=>pts[(i+n)%n],pieces=[]
  let energy=0,gap=Infinity,closest=[]
  const co=Math.cos(angle*Math.PI/180),si=Math.sin(angle*Math.PI/180)
  const screen=([x,y,z])=>[240+72*x,236+68*(y*co-z*si)]
  for(let i=0;i<n;i++){
    const u=sub3(at(i),at(i-1)),v=sub3(at(i+1),at(i))
    const a=Math.hypot(...u),b=Math.hypot(...v),turn=Math.acos(bounded(dot3(u,v)/(a*b),-1,1))
    energy+=turn*turn/(a+b)
    for(let j=i+8;j<=Math.min(i+n-8,n-1);j++){
      const d=segmentGap(at(i),at(i+1),at(j),at(j+1))
      if(d<gap){gap=d;closest=[i,j]}
    }
    const mid=at(i).map((v,j)=>(v+at(i+1)[j])/2)
    pieces.push({i,depth:mid[1]*si+mid[2]*co,xy:[screen(at(i)),screen(at(i+1))],k:2*turn/(a+b)})
  }
  const lines=pieces.sort((a,b)=>a.depth-b.depth).map(({i,xy,k})=>'<polyline points="'+xy.join(' ')+'" stroke="'+(closest.includes(i)?'#ffab54':'hsl('+(178+Math.min(1,k/2)*45)+' 65% 58%)')+'" stroke-linecap="round" stroke-width="'+(2*radius*70)+'" fill="none"/>').join('')
  return {svg:'<svg viewBox="0 0 480 480" aria-label="Oblique view of a trefoil">'+lines+'</svg>',headline:(gap-2*radius).toFixed(3)+' m surface gap',detail:(gap<=2*radius?'Possible self-contact. ':'No overlap in tested pairs. ')+'Discrete bending energy '+energy.toFixed(3)+' J. Orange marks the closest tested segments.',data:{lift,radius,angle,pts,energy_J:energy,EI_Nm2:1,excluded_steps:7,min_segment_distance_m:gap,closest,surface_gap_m:gap-2*radius}}
}
function cycle(goal,phase){
  const phi=phase*Math.PI/180,K=.08,A=Math.sqrt(goal/(K*Math.PI*Math.sin(phi))),amp=Math.min(A,1)
  const loop=Array.from({length:181},(_,i)=>{
    const t=i*Math.PI/90
    return [amp*Math.cos(t),amp*Math.cos(t-phi)]
  })
  let sum=0
  const travel=loop.map(([x,y],i)=>{
    if(i)sum+=K*(loop[i-1][0]*y-loop[i-1][1]*x)/2
    return sum
  })
  const path=loop.map(([x,y])=>[235+169*x,214-169*y]).join(' ')
  return {svg:'<svg viewBox="0 0 470 455" aria-label="Shape cycle"><path stroke="#65818b" d="M25 214H445M235 20V410"/><polyline fill="none" stroke="#83e7cc" stroke-width="4" points="'+path+'"/><circle fill="#ffb765" cx="'+(235+169*amp)+'" cy="'+(214-169*amp*Math.cos(phi))+'" r="7"/><text fill="white" x="423" y="200">q₁</text><text fill="white" x="245" y="28">q₂</text><text fill="white" x="125" y="440">Shape space · radians</text></svg>',headline:(100*sum).toFixed(2)+' cm per cycle',detail:(A>1?'Requested displacement exceeds the 1 radian amplitude limit. ':'Within the assumed limit. ')+'Required amplitude '+A.toFixed(3)+' rad. Applied '+amp.toFixed(3)+' rad.',data:{goal_m:goal,phase_deg:phase,K,required:A,amp,loop,travel,displacement_m:sum}}
}
function geometry(tab){
  const field=tab==='Field',tether=tab==='Tether',grid=field?fieldInput():null
  const cfg=field?{
    title:'Clearance field · '+esc(s.title),controls:[['weight','Clearance penalty',0,8,.25,2]],
    intro:'Select an open cell to move the orange origin. It starts at the eligible cell nearest the robot’s first sample. Light teal to dark blue shows increasing cost. Navy cells are blocked, purple cells disconnected and grey cells unknown.',
    math:'‖∇T‖ = w, with metric g = w²I. We set w = 1 + α exp(−c / 2h), using minimum clearance c and grid step h. First-order fast marching freezes the current time and height. Cell centres can miss thin features. Use for comparison only.',
    refs:[['Requested notebook','https://github.com/yimingli1998/RiemannianDistanceField/blob/main/02_eikonal_equation_and_fast_marching.ipynb'],['Sethian · Fast marching','https://math.berkeley.edu/~sethian/2006/Papers/sethian.siam_fast.pdf']]
  }:tether?{
    title:'Elastic tether',controls:[['lift','Crossing lift · m',0,1,.01,.23],['radius','Tube radius · m',.03,.22,.01,.12],['angle','View tilt · degrees',-85,85,1,25]],
    intro:'Test how lift and tube thickness affect the separation of an illustrative loop. Tilt the projection to inspect crossings. This curve represents a synthetic inspection tether.',
    math:'Trefoil r(t) = (sin t + 2 sin 2t, cos t − 2 cos 2t, −lift sin 3t) m. E ≈ EI/2 Σ θ² / ℓ, using the turn angle, mean adjacent length and assumed EI of 1 N·m². Compare segment pairs at least eight indices apart on a 144-edge loop. Local contact can be missed. No equilibrium or material fit.',
    refs:[['EPFL LGG · ElasticKnots','https://github.com/EPFL-LGG/ElasticKnots']]
  }:{
    title:'Inverse motion',controls:[['goal','Desired travel · cm',1,32,1,12],['phase','Shape phase · degrees',5,175,5,60]],
    intro:'Choose a travel goal and phase lag. The model solves for the amplitude of a closed two-coordinate shape cycle. The orange point marks its start.',
    math:'q = A(cos t, cos(t − φ)). Assume displacement equals K times oriented area, Δx = KπA² sin φ. Invert for A, cap at 1 rad and integrate 180 segments. K = 0.08 m/rad² is illustrative. This omits balance, contact and fluid dynamics. It cannot predict a humanoid gait.',
    refs:[['EPFL LGG · Inverse Geometric Locomotion','https://github.com/EPFL-LGG/inverse_geometric_locomotion']]
  }
  html('labMain','<div class="labGrid"><section><div class="chart" id="mathArt"></div><h2 id="mathMetric"></h2><p id="mathDetail"></p></section><section><div class="cap">Independent reduced model</div><h2>'+cfg.title+'</h2><p>'+cfg.intro+'</p>'+cfg.controls.map(v=>dial(...v)).join('')+'<h3>How it works</h3><p>'+cfg.math+'</p><p>'+cfg.refs.map(([name,url])=>sourceLink(url,name)).join(' · ')+'</p><button id="mathDownload">Download calculation</button></section></div>')
  const update=()=>{
    const v=cfg.controls.map(([id])=>{const x=+$(id).value;$(id+'Val').textContent=x;return x})
    const res=field?fieldDiagram(grid,v[0]):tether?knot(...v):cycle(v[0]/100,v[1])
    html('mathArt',res.svg);$('mathMetric').textContent=res.headline;$('mathDetail').textContent=res.detail
    $('mathDownload').onclick=()=>save('ete-'+tab+'.json',{model:cfg.title,assumptions:cfg.math,related:cfg.refs,...res.data})
  }
  for(const [id,,,,initial] of cfg.controls){$(id).value=initial;$(id).oninput=update}
  if(field)$('mathArt').onclick=e=>{
    const i=+e.target.dataset.seed,c=grid.clearance[i]
    if(c!=null&&c>=0){grid.seed=i;update()}
  }
  update()
}
