// Orthographic camera, with Z up as in Coupling Space Studio. Keep all geometry in
// local metres until draw time, including the moving overlays and HTML annotations.
const camera={yaw:.29,tilt:.80}
function viewProjection(s,flat,width,height,cam=camera){
  const [x0,y0,x1,y1]=s.id==='bcn'?[19,1,433,313]:s.extent
  const mx=(x0+x1)/2,my=(y0+y1)/2
  const az=flat?0:cam.yaw,el=flat?Math.PI/2:cam.tilt
  const cs=Math.cos(az),sn=Math.sin(az),rise=Math.sin(el),lift=Math.cos(el)
  const w=x1-x0,d=y1-y0
  const pw=Math.abs(w*cs)+Math.abs(d*sn),ph=(Math.abs(w*sn)+Math.abs(d*cs))*rise
  let zMax=0
  for(const a of s.agents)for(const p of a.track)zMax=Math.max(zMax,p[3]||0)
  const scale=Math.min(width*.93/Math.max(.001,pw),height*.87/Math.max(.001,ph+zMax*lift))
  const P=(x,y,z=0)=>[width/2+((x-mx)*cs+(y-my)*sn)*scale,
    height/2+(((x-mx)*sn-(y-my)*cs)*rise-(z-zMax*.5)*lift)*scale]
  // Larger depth is closer to the camera.
  const depth=([x,y,z=0])=>(x*sn-y*cs)*lift+z*rise
  return {P,depth,scale,cs,sn,width,height}
}
function siteMap(s,agent,layers,flat){
  let seed=470
  const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
  const rect=(x,y,w,d)=>[[x,y],[x+w,y],[x+w,y+d],[x,y+d]]
  const circle=(x,y,r,n=48)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n)])
  const water=['bcn','port','luderitz'].includes(s.id)||s.node
  const ground=[],buildings=[],waterMarks=[],anchors=[],shadows=[]
  const tag=(x,y,t,style='',dy=0)=>anchors.push({x,y,t,style,dy})
  const slab=(pts,fill,stroke,width=1)=>ground.push({pts,fill,stroke,width})
  const paint=(pts,stroke,width=1,dash=[])=>ground.push({pts,stroke,width,dash})
  const height=(pts,z)=>pts.map(([x,y])=>[x,y,z])
  function solid(a,h,top,face,side,floor=0){
    const base=height(a,floor),roof=height(a,floor+h)
    const center=[0,0,floor+h/2]
    for(const [x,y] of a){center[0]+=x/a.length;center[1]+=y/a.length}
    const walls=a.map(([x,y],i)=>{
      const j=(i+1)%a.length,dx=a[j][0]-x,dy=a[j][1]-y
      return {pts:[base[i],base[j],roof[j],roof[i]],dx,dy,fill:Math.abs(dx)>Math.abs(dy)?face:side}
    })
    const obj={center,walls,roof,top,trim:[]}
    buildings.push(obj)
    if(!flat&&!floor)shadows.push(a.map(([x,y])=>[x-h*.46,y-h*.29]))
    return obj
  }
  function block(x,y,w,d,h,top,face='#879aa6',side='#60748a',floor=0){
    return solid(rect(x,y,w,d),h,top,face,side,floor)
  }
  function container(x,y,w=13,d=5,f=0){
    const c=[['#bd6048','#9e4632'],['#e3a673','#c47c4c'],['#627f93','#405e79'],['#98adb3','#69808c'],['#f5f2e9','#bfc1bf'],['#477998','#355871']][Math.floor(rand()*6)]
    const box=block(x,y,w,d,4,c[0],c[1],c[1],f)
    for(let i=1;i<w;i+=2)box.trim.push({pts:[[x+i,y+.5,f+4],[x+i,y+d-.5,f+4]],stroke:'#ffffff55',width:.65})
  }
  function quay(x,y,w,d){
    const a=rect(x,y,w,d)
    slab(a,'#dbdddb','#81969c',2)
    for(let i=x+4;i<x+w;i+=19)paint([[i,y],[i,y+d]],'#53647225',.6)
    for(let j=y+3;j<y+d;j+=17)paint([[x,j],[x+w,j]],'#53647225',.6)
    for(let i=x+3;i<x+w-3;i+=10)slab(rect(i,y+1,2.4,1.8),'#566772')
  }
  function shed(x,y,w,d,h=11){
    const warehouse=block(x,y,w,d,h,'#f8f8f5','#bbc2c3','#99a5ad')
    for(let i=3;i<w-1;i+=3)warehouse.trim.push({pts:[[x+i,y,h],[x+i,y+d,h]],stroke:'#d6dde0'})
    for(let i=3;i<w-6;i+=12)block(x+i,y+4,5,4,2,'#dde4e3','#98a5af','#748695',h)
  }
  function crane(x,y){
    const beam={center:[x+5,y+5,23],trim:[]}
    buildings.push(beam)
    const boom=(a,b,c,w)=>beam.trim.push({pts:[a,b].map(([u,v,z])=>[x+u,y+v,z]),stroke:c,width:w})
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
    const drum=solid(circle(x,y,r,24),14,'#f4f4f1','#b5bfc4','#98a8b0')
    drum.trim.push({pts:height(circle(x,y,r*.8),14),stroke:'#aeb9bf',width:.8})
    solid(circle(x,y,r*.2,10),1,'#a4b7c3','#798e9b','#607383',14)
  }
  if(water){
    const [x,y,X,Y]=s.extent
    for(let i=0;i<2200;i++){
      const u=x+(rand()*1.7-.35)*(X-x),v=y+(rand()*1.7-.35)*(Y-y)
      waterMarks.push([[u,v],[u+(X-x)*(.002+rand()*.006),v]])
    }
  }
  if(s.lunar){
    for(let i=0;i<165;i++){
      const x=rand()*1800-100,y=rand()*1400-100,r=rand()**3*37+4
      slab(circle(x,y,r,17),'#adb0b8','#dfe1e6',1.2)
      slab(circle(x+1,y+2,r*.74,17),'#9597a2')
    }
    for(let i=0;i<5;i++)slab(circle(94,159,230-23*i),'#41485a','#727889',3)
    slab(circle(1240,820,45),'#f8f6df','#59677e',2)
    paint(circle(1240,820,34),'#ba692b',2)
    for(let i=0;i<5;i++)for(let j=0;j<4;j++)block(187+i*46,710+j*42,39,34,8,'#315282','#254066','#172a4a')
    block(483,491,64,18,8,'#a4b0bf')
    for(let x of [485,515,545])solid(circle(x,500,14,18),13,'#fffbed','#b7bdc8','#737c8e')
    block(716,896,8,8,30,'#f3c375','#d38535')
    tag(515,550,'Habitat');tag(300,920,'Solar field');tag(720,942,'Radio');tag(1240,906,'Pad')
    tag(1030,210,'Ice study');tag(1460,290,'Neighbour');tag(140,160,'Shadow')
  }else if(s.id==='luderitz'){
    for(const z of s.zones.slice(1)){
      const {x0,y0,x1,y1}=z.shape
      slab(z._poly,'#61978a','#3f776c')
      for(let i=x0+4;i<x1;i+=4){
        paint([[i,y0+2],[i,y1-2]],rand()>.45?'#446f5ba6':'#88ae71',1.45)
        if((i-x0)%24===0)for(let j=y0+6;j<y1;j+=30)slab(circle(i,j,1.6,6),'#e1e6a3')
      }
      for(const [x,y] of z._poly)solid(circle(x,y,3,8),5,'#ffec92','#e9a43c','#c4862d')
      tag((x0+x1)/2,(y0+y1)/2,'Grid '+z.id.at(-1))
    }
    tag(380,40,'Approach','blue')
  }else if(s.id==='bcn'){
    quay(-90,292,440,140);quay(-100,-100,130,450);quay(96,-130,211,198);quay(305,-55,43,82)
    quay(478,-70,120,490);quay(-80,-108,383,101)
    slab(rect(-10,312,356,16),'#a6afb1');paint([[0,320],[345,320]],'#f6f7ee',1.2,[9,8])
    slab(rect(100,31,204,13),'#aab3b5');paint([[102,37],[300,37]],'white',1,[9,7])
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
    const deckStart=buildings.length
    solid(hull,10,'#536b7d','#2b4057','#162839')
    for(let i=0;i<9;i++)for(let j=3;j>=0;j--)container(171+i*14,266+j*5.6,13,5.1,10)
    block(302,268,16,19,14,'white','#c4ced0','#97a8ae',10)
    block(303,264,6,26,4,'#fcfcf8','#647a8a','#829299',24)
    block(310,275,4,6,9,'#b56345','#7d4538','#394455',24)
    // Sort the hull and its cargo as one vessel, with the hull below the deck.
    for(const obj of buildings.slice(deckStart))obj.group=[239,277,0]
    for(let x of [72,202,269])crane(x,296)
    for(let x of [315,334])tank(x,12,8)
    tag(200,206,'Test area','blue');tag(248,293,'Berth A','',-24);tag(408,205,'Traffic channel','red')
    tag(333,32,'Bunkering','',18)
  }else if(s.id==='port'){
    quay(-45,0,350,240)
    slab(rect(-30,34,320,36),'#afb9bb');paint([[0,51],[240,51]],'#fff',1.3,[9,6])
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
      slab(path,['#dcc6aa','#e6d4bb','#dac4a7'][i%3],'#b29a7a')
    }
    slab(rect(-32,56,305,42),'#b6aea4');paint([[-30,77],[285,77]],'#fdf1d9',2,[12,12])
    for(let i=0;i<72;i++){
      const x=101+rand()*55,y=104+rand()*43
      solid([[x,y],[x+5,y-2],[x+2,y+5]],1+rand()*3,rand()>.5?'#877465':'#af9075','#78675a','#665046')
    }
    shed(174,24,27,18)
    tag(131,134,'Unstable bench','red');tag(186,19,'Crew area');tag(46,94,'Haul road','blue')

  }else if(s.custom){
    for(const z of s.zones)tag(...z._poly[0],label(z),z.kind==='keepin'?'blue':'red',-13)
  }
  const route=agent.track.map(([,x,y,z=0])=>[x,y,z])
  const canvas=$('terrain')
  const view={art:'<defs><filter id="shade" x="-35%" y="-50%" width="180%" height="220%"><feDropShadow dx="0" dy="2" stdDeviation="3" flood-opacity=".18"/></filter></defs>',tags:[],circle,
    poly:(pts,fill,attr='')=>'<polygon points="'+pts.map(p=>view.P(...p).join(',')).join(' ')+'" fill="'+fill+'" '+attr+'/>',
    draw}
  function draw(){
    const width=$('canvas').clientWidth||840,ht=$('canvas').clientHeight||432
    const {P,depth,cs,sn,scale}=viewProjection(s,flat,width,ht)
    Object.assign(view,{P,width,height:ht,scale})
    view.tags=anchors.map(({x,y,t,style,dy})=>{const [u,v]=P(x,y);return {u,v:v+dy,t,style}})
    $('scene').setAttribute('viewBox','0 0 '+width+' '+ht)
    const ctx=canvas.getContext('2d')
    const ratio=Math.min(2,window.devicePixelRatio||1)
    if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(ht*ratio)){
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(ht*ratio)
    }
    ctx.setTransform(ratio,0,0,ratio,0,0)
    ctx.lineJoin='round';ctx.lineCap='round'
    const gradient=ctx.createLinearGradient(0,0,width,ht)
    const palette=s.lunar?['#aeb2bc','#d5d5da','#adb3c0']:water?['#8ab9cc','#b6dce2','#88b7c8']:s.custom?['#dce4ea','#e9eef2','#dde6ea']:['#e6d9c6','#dfc6aa','#ddc9b0']
    palette.forEach((v,i)=>gradient.addColorStop(i/2,v))
    ctx.fillStyle=gradient;ctx.fillRect(0,0,width,ht)
    function path(pts,fill,stroke,w=1,dash=[]){
      ctx.beginPath()
      for(let i=0;i<pts.length;i++){
        const [u,v]=P(...pts[i])
        if(i)ctx.lineTo(u,v);else ctx.moveTo(u,v)
      }
      if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
      if(stroke){ctx.setLineDash(dash);ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke()}
    }
    function drawMark(m){path(m.pts,m.fill,m.stroke,m.width,m.dash)}
    if(water){
      ctx.beginPath()
      for(const [a,b] of waterMarks){ctx.moveTo(...P(...a));ctx.lineTo(...P(...b))}
      ctx.strokeStyle='#ffffff55';ctx.setLineDash([]);ctx.lineWidth=1;ctx.stroke()
    }
    if(s.custom){
      const [x,y,X,Y]=s.extent
      for(let i=0;i<=16;i++){
        const u=x+(X-x)*i/16,v=y+(Y-y)*i/16
        path([[x,v],[X,v]],null,'#758da352',.8)
        path([[u,y],[u,Y]],null,'#758da352',.8)
      }
    }
    ground.forEach(drawMark)
    for(const pts of shadows)path(pts,'#1c344530')
    // Draw solids from back to front. Cull rear walls using the camera azimuth.
    for(const b of buildings)b.d=b.group?depth(b.group)+b.center[2]*.001:depth(b.center)
    buildings.sort((a,b)=>a.d-b.d)
    for(const b of buildings){
      if(b.roof){
        if(!flat)for(const wall of b.walls)if(wall.dy*sn+wall.dx*cs>0)path(wall.pts,wall.fill,wall.fill,.6)
        path(b.roof,b.top,'#24344442',.65)
      }
      b.trim.forEach(drawMark)
    }
    if(layers.zones)for(const z of s.zones){
      const keep=z.kind==='keepin',color=keep?'#2066df':'#cc5143',low=z.z[0],high=z.z[1]
      const pts=height(z._poly,low)
      path(pts,keep?'#1e70fa18':'#e650361a',color,1.8,[6,4])
      if(!keep){
        ctx.save();ctx.clip();ctx.beginPath()
        for(let x=-ht;x<width;x+=10){ctx.moveTo(x,ht);ctx.lineTo(x+ht*.59,0)}
        ctx.strokeStyle='#be392852';ctx.lineWidth=1.5;ctx.setLineDash([]);ctx.stroke();ctx.restore()
      }
      if(!flat&&(layers.volumes||low>0)){
        const top=height(z._poly,high)
        for(let i=0;i<pts.length;i++){
          const j=(i+1)%pts.length
          path([pts[i],pts[j],top[j],top[i]],color+'12')
          if(pts.length<20||i%8===0)path([pts[i],top[i]],null,color+'99',1)
        }
        path(top,color+'08',color+'aa',1,[4,4])
      }
    }
    if(layers.route){
      const chunks=[[]]
      route.forEach((pt,i)=>{
        if(agent.context?.[agent.track[i][0]]?.missing)chunks.push([])
        chunks.at(-1).push(pt)
      })
      for(const pts of chunks){
        path(pts,null,'#ffffffcd',4.7);path(pts,null,'#245bdc',2.55)
      }
      if(route.length<150)for(const pt of route){
        const [u,v]=P(...pt)
        ctx.beginPath();ctx.arc(u,v,2.7,0,Math.PI*2);ctx.fillStyle='white';ctx.fill()
        ctx.strokeStyle='#285be3';ctx.lineWidth=1.6;ctx.stroke()
      }
    }
  }
  draw()
  return view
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
    const [x,y]=P(...pos)
    if(pos[2]>0){
      const foot=P(pos[0],pos[1])
      out+='<path d="M'+foot.join(' ')+'L'+x+' '+y+'" stroke="#27364ba8" stroke-dasharray="4 4"/>'
    }
    const next=a.track.find(p=>p[0]>row.t)
    const [dx,dy]=next?P(next[1],next[2],pos[2]||0):[x+1,y]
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
