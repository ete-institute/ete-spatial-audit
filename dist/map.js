// Orthographic projection of site geometry. Background structures are illustrative.
function siteMap(s,agent,layers,flat){
  let seed=470
  const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
  const [x0,y0,x1,y1]=s.extent
  function project(x,y,h=0){
    if(s.id==='bcn'){
      if(flat)return [x*1.65+22,375-y*1.03]
      return [1.63*x+.48*y-38,.36*x-1.17*y+321-h]
    }
    const w=x1-x0,H=y1-y0
    const scale=Math.min(735/(w+H*.27),365/(H*.78+w*.17))
    const dx=(x-(x1+x0)/2)*scale,dy=(y-(y1+y0)/2)*scale
    return flat?[420+dx,216-dy*.85]:[420+dx+dy*.27,216+dx*.17-dy*.78-h]
  }
  const P=(x,y,h)=>project(x,y,h).map(v=>+v.toFixed(2))
  const points=(a,h)=>a.map(p=>P(p[0],p[1],h).join(',')).join(' ')
  const poly=(a,fill,attr='',h=0)=>'<polygon points="'+points(a,h)+'" fill="'+fill+'" '+attr+'/>'
  const line=(a,c,w,d='',h=0)=>'<polyline points="'+points(a,h)+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="'+(d||'none')+'"/>'
  const rect=(x,y,w,d)=>[[x,y],[x+w,y],[x+w,y+d],[x,y+d]]
  const circle=(x,y,r)=>Array.from({length:64},(_,i)=>[x+r*Math.cos(i*Math.PI/32),y+r*Math.sin(i*Math.PI/32)])
  const water=s.id==='bcn'||s.id==='port'
  let bg=`<defs>
    <linearGradient id="sea" x1="0" x2="0.8" y1="0" y2="1"><stop stop-color="#95becd"/><stop offset=".5" stop-color="#b2d8df"/><stop offset="1" stop-color="#87b6c8"/></linearGradient>
    <pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><path d="M0 0 V9" stroke="#db5141" stroke-width="2" opacity=".34"/></pattern>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M0 40V0H40" fill="none" stroke="#7394a3" stroke-width=".8" opacity=".26"/></pattern>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="3" stitchTiles="stitch"/></filter>
    <filter id="shade" x="-35%" y="-50%" width="180%" height="220%"><feDropShadow dx="0" dy="2" stdDeviation="3" flood-opacity=".18"/></filter>
  </defs><rect x="-1000" y="-1000" width="3000" height="3000" fill="${water?'url(#sea)':s.custom?'#dce4ea':'#e6d9c6'}"/>`
  let surface='',objects='',overlay='',tags=[]
  const tag=(x,y,t,style='',dy=0)=>{const [u,v]=P(x,y);tags.push({u,v:v+dy,t,style})}
  function block(x,y,w,d,h,top,face='#8a99a3',side='#657883',floor=0){
    const a=rect(x,y,w,d),[b,c,e]=a
    const wall=(p,q,color)=>'<polygon points="'+[P(...p,floor),P(...q,floor),P(...q,h+floor),P(...p,h+floor)].join(' ')+'" fill="'+color+'"/>'
    if(!flat)objects+='<g transform="translate('+(-h*.42)+' '+h*.21+')" opacity=".21">'+poly(a,'#253b49','',floor)+'</g>'+wall(b,c,face)+wall(c,e,side)
    objects+=poly(a,top,'stroke="#435865" stroke-opacity=".27" stroke-width=".6"',h+floor)
  }
  function container(x,y,w=13,d=5,f=0){
    const c=[['#bd6048','#9e4632'],['#e3a673','#c47c4c'],['#627f93','#405e79'],['#98adb3','#69808c'],['#f5f2e9','#bfc1bf'],['#477998','#355871']][Math.floor(rand()*6)]
    block(x,y,w,d,5,c[0],c[1],c[1],f)
    for(let i=1;i<w;i+=2)objects+=line([[x+i,y+.5],[x+i,y+d-.5]],'#fff4',.65,'',f+5)
  }
  function quay(x,y,w,d){
    const a=rect(x,y,w,d)
    surface+='<g transform="translate(0 6)">'+poly(a,'#677f86','stroke="#efffff" stroke-width="3"')+'</g>'+poly(a,'#dcdeda','stroke="#9eaaac" stroke-width="1.5"')
    for(let i=x+4;i<x+w;i+=19)surface+=line([[i,y],[i,y+d]],'#53647225',.6)
    for(let j=y+3;j<y+d;j+=17)surface+=line([[x,j],[x+w,j]],'#53647225',.6)
    for(let i=x+3;i<x+w-3;i+=10)surface+=poly(rect(i,y+1,2.4,1.8),'#566772')
  }
  function shed(x,y,w,d,h=13){
    block(x,y,w,d,h,'#f8f8f5','#bbc2c3','#99a5ad')
    for(let i=3;i<w-1;i+=3)objects+=line([[x+i,y],[x+i,y+d]],'#d6dde0',1,'',h)
    for(let i=3;i<w-6;i+=12)block(x+i,y+4,5,4,2,'#dde4e3','#98a5af','#748695',h)
    for(let i=3;i<w-6&&!flat;i+=10)objects+=line([[x+i,y],[x+i+5,y]],'#697984',5,'',3)
  }
  function crane(x,y){
    const boom=(a,b,c,w)=>{const [u,v]=P(x+a[0],y+a[1],a[2]),[r,t]=P(x+b[0],y+b[1],b[2]);objects+='<path d="M'+u+' '+v+'L'+r+' '+t+'" stroke="'+c+'" stroke-width="'+w+'"/>'}
    const steel='#c5692d',light='#f9ae56'
    for(let i of [0,10]){
      for(let j of [0,11]){block(x+i,y+j,2,2,3,'#596978');boom([i,j,2],[i,5,29],steel,3)}
      boom([i,5,29],[i,6,47],steel,2)
      for(let k of [-22,18])boom([i,6,47],[i,k,29],'#5f686a',1)
      boom([i,-26,29],[i,22,29],steel,4)
      boom([i,-26,31],[i,22,31],light,1.6)
      boom([i,-20,29],[i,-20,14],'#45535e',1)
    }
    for(let [j,z] of [[6,46],[-20,14],[-26,29],[15,29],[5,26]])boom([0,j,z],[10,j,z],steel,3)
    block(x+1,y+13,9,7,5,'#fff5dc','#dfa46b','#ca7135',29)
  }
  function tank(x,y,r){
    objects+=poly(circle(x-1,y-2,r+1),'#73808c55')
    for(let h of [0,3,6,9,12,15,18])objects+=poly(circle(x,y,r),h===18?'#f4f4f1':'#a9b5b8','stroke="#7a8a95" stroke-width=".6"',h)
    objects+=poly(circle(x,y,r*.84),'none','stroke="#c1ccce"',18)+poly(circle(x,y,r*.18),'#9aa9b3','',19)
  }
  if(water){
    let strokes=''
    for(let i=0;i<1900;i++)strokes+='M'+Math.round(rand()*980-70)+' '+Math.round(rand()*580-90)+'l'+Math.ceil(rand()*6)+' -1'
    bg+='<path d="'+strokes+'" stroke="#fff" opacity=".32" stroke-width=".9"/>'
  }
  if(s.id==='bcn'){
    quay(-90,292,440,140);quay(-100,-100,130,450);quay(96,-130,211,198);quay(305,-55,43,82)
    quay(478,-70,120,490);quay(-80,-108,383,101)
    surface+=poly(rect(-10,312,356,16),'#a6afb1')+line([[0,320],[345,320]],'#f6f7ee',1.2,'9 8')
    surface+=poly(rect(100,31,204,13),'#aab3b5')+line([[102,37],[300,37]],'white',1,'9 7')
    for(let y=-70;y<284;y+=31){
      shed(-22,y,34,22,10)
      if(y%2)for(let j=0;j<3;j++)container(14,y+j*6,10,5)
    }
    for(let x=28;x<330;x+=58)shed(x,335,50,27,15)
    for(let x=42;x<330;x+=15)for(let j=0;j<2;j++) if(rand()>.15)container(x,297+6*j)
    for(let x=104;x<296;x+=15)for(let j=0;j<3;j++)if(rand()>.19)container(x,46+j*6)
    for(let x=106;x<283;x+=48)shed(x,-5,40,30,16)
    for(let y=0;y<330;y+=40)shed(486,y,46,29,18)
    // Vessel at Berth A
    const hull=[[150,278],[162,266],[179,263],[319,263],[329,269],[329,287],[318,291],[174,291],[161,287]]
    objects+='<g transform="translate(-3 5)">'+poly(hull,'#35586688')+'</g>'+poly(hull,'#ad563d')+poly(hull,'#2c4054','stroke="#1d3848" stroke-width="2"',4)+poly(hull,'#697d87','stroke="#334757" stroke-width="3"',10)
    for(let i=0;i<9;i++)for(let j=3;j>=0;j--)container(171+i*14,266+j*5.6,13,5.1,10)
    block(302,268,16,19,14,'white','#c4ced0','#97a8ae',10)
    block(303,264,6,26,4,'#fcfcf8','#647a8a','#829299',24)
    block(310,275,4,6,9,'#b56345','#7d4538','#394455',24)
    for(let x of [72,202,269])crane(x,296)
    for(let x of [315,334])tank(x,12,8)
    tag(200,206,'Test area','blue');tag(248,293,'Berth A','',-24);tag(408,205,'Traffic channel','red')
    tag(333,32,'Bunkering','',18)
  }else if(s.id==='port'){
    quay(-45,0,350,240)
    surface+=poly(rect(-30,34,320,36),'#afb9bb')+line([[0,51],[240,51]],'#fff',1.3,'9 6')
    for(let y of [81,90,99])for(let x=55;x<130;x+=15)container(x,y)
    for(let y of [109,132])for(let x of [181,208])tank(x,y,10)
    shed(20,80,24,20);shed(22,146,52,21)
    for(let x of [30,107,185])crane(x,10)
    tag(194,145,'Tank farm','red',-17);tag(80,34,'AGV lane','blue',10);tag(87,125,'Walkway')
  }else if(s.id==='mine'){
    for(let i=0;i<18;i++){
      const path=Array.from({length:52},(_,j)=>{
        const a=Math.PI*j/26
        return [118+(135-i*4)*Math.cos(a)+Math.sin(a*7)*4,80+(125-i*5)*Math.sin(a)+Math.cos(a*4)*7]
      })
      surface+=poly(path,['#dcc6aa','#e6d4bb','#dac4a7'][i%3],'stroke="#b29a7a" stroke-width="1"')
    }
    surface+=poly(rect(-32,56,305,42),'#b6aea4')+line([[-30,77],[285,77]],'#fdf1d9',2,'12 12')
    for(let i=0;i<72;i++){
      const x=101+rand()*55,y=104+rand()*43
      objects+=poly([[x,y],[x+5,y-2],[x+2,y+5]],rand()>.5?'#877465':'#af9075')
    }
    shed(174,24,27,18)
    tag(131,134,'Unstable bench','red');tag(186,19,'Crew area');tag(46,94,'Haul road','blue')
  }else bg+='<rect width="840" height="432" fill="url(#grid)"/>'
  for(const z of s.zones){
    let keep=z.kind==='keepin',color=keep?'#2066df':'#cc5143'
    if(!layers.zones)continue
    const pts=z._poly
    overlay+=poly(pts,color,'fill-opacity="'+(keep?.095:.09)+'" stroke="'+color+'" stroke-width="1.7" stroke-dasharray="6 4"')
    if(!keep)overlay+=poly(pts,'url(#hatch)')
    if(s.custom)tag(...pts[0],label(z),keep?'blue':'red',-13)
  }
  if(layers.route) {
    const track=agent.track.map(p=>p.slice(1,3))
    overlay+=line(track,'#ffffffaa',4.4)+line(track,'#245bdc',2.45)
    for(let p of track){const [x,y]=P(...p);overlay+='<circle cx="'+x+'" cy="'+y+'" r="2.65" fill="white" stroke="#285be3" stroke-width="1.6"/>'}
  }
  const art=bg+surface+objects+'<rect width="100%" height="100%" filter="url(#grain)" opacity=".065" pointer-events="none"/>'+overlay
  return {art,P,poly,circle,tags}
}
function mapFrame(map,s,row,layers){
  const {P,poly,circle}=map
  let out=''
  for(const h of s.hazards)if(layers.zones&&hazR(h,row.t)>=0)out+=poly(circle(...h.c,hazR(h,row.t)+h.d),'#e65a4944','stroke="#c13229" stroke-dasharray="5 3"')
  if(layers.field){
    const [x,y,X,Y]=s.extent
    for(let i=0;i<32;i++)for(let j=0;j<22;j++){
      const u=x+(X-x)*i/32,v=y+(Y-y)*j/22
      const val=couplingAt(s,u,v,row.t)
      if(val>.015){
        const [cx,cy]=P(u,v)
        out+='<circle cx="'+cx+'" cy="'+cy+'" r="13" fill="#822ac1" opacity="'+Math.min(.6,val*.6)+'"/>'
      }
    }
  }
  for(const a of s.agents){
    const on=a.id===row.agent
    if(!on&&!layers.fleet||on&&!row.pose)continue
    let pos=on?row.pose:s.custom?a.track.find(p=>p[0]===row.t)?.slice(1):poseAt(a,row.t).slice(1)
    if(!pos)continue
    const [x,y]=P(...pos.slice(0,2))
    const next=a.track.find(p=>p[0]>row.t)
    const [dx,dy]=next?P(next[1],next[2]):[x+1,y]
    const angle=Math.atan2(dy-y,dx-x)*180/Math.PI
    const color=on?(row.v==='BLOCK'?'#d93434':'#2454c9'):'#39495c'
    out+='<g transform="translate('+x+' '+y+')">'
    if(on)out+='<circle r="26" fill="'+color+'" opacity=".15"/><circle r="17" stroke="'+color+'" stroke-width="1.7" fill="#ffffff90"/>'
    out+='<g transform="rotate('+angle+')" filter="url(#shade)">'+
      (a.type==='boat'?'<path d="M13 0 L3 7 H-10 V-7 H3Z" fill="'+color+'" stroke="white" stroke-width="2"/><rect x="-6" y="-3" width="6" height="6" rx="1" fill="white"/>':
        '<rect x="-12" y="-7" width="24" height="14" rx="3" fill="'+color+'" stroke="white" stroke-width="2"/><path d="M5 -5 V5 M-7 0 H0" stroke="white" stroke-width="2"/>')+'</g></g>'
  }
  return out
}
const LW = {hum:1.0, eng:0.7, elec:0.7, sov:0.4, bots:0.3, net:0.5, hitl:0.8, org:0.3, carbon:0.3, mine:0.6};
function couplingAt(s, x, y, t){
  let ph=0, pa=0;
  for (const h of s.hazards){ const R=hazR(h,t); if (R<0) continue; const d=Math.hypot(x-h.c[0], y-h.c[1]); ph=Math.max(ph, Math.max(0, 1.6*(1 - d/(R*1.6+1e-6)))); }
  for (const ag of s.agents){ if (ag.type==='drone') continue; const p=s.custom?ag.track.find(q=>q[0]===t):poseAt(ag,t); if(!p) continue; pa += Math.exp(-Math.hypot(x-p[1], y-p[2])/12); }
  let o1=0, o2=0, o3=0;
  for (const z of s.zones){ if (z.kind!=='keepout') continue; if (sdPoly(x,y,z._poly) > z.d + z.band) continue; const w=LW[z.layer]||0.4;
    if (z.layer==='hum') o1=Math.max(o1,w); else if (z.layer==='eng'||z.layer==='elec') o2=Math.max(o2,w); else o3=Math.max(o3,w); }
  return Math.hypot(ph, pa) * Math.hypot(o1, o2, o3);
}
