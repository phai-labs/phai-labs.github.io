/* One short pass of light across the existing brushwork. The page rests
   after the first pass and never loads a video or waits for animation. */
(() => {
  'use strict';
  const painting=document.querySelector('.painting');
  const picture=painting.querySelector('img');
  const canvas=painting.querySelector('canvas');
  const ctx=canvas.getContext('2d');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  if(!ctx||navigator.connection?.saveData)return;
  const jobs=document.body.classList.contains('jobs');
  const {cos,sin,PI,pow,max,min,hypot,sqrt,floor,exp,log}=Math,TAU=2*PI;
  const driftX=0,driftY=0;
  let seed=82451;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const clamp=x=>max(0,min(x,1)),mix=(a,b,s)=>a+(b-a)*s;
  const fract=x=>x-floor(x);
  const bell=x=>exp(-x*x);
  const smooth=x=>{const v=clamp(x);return v*v*(3-2*v)};
  const beat=(t,at,w)=>bell((fract((t-at)/13+.5)-.5)*13/w);
  // A loaded brush deposits a tapered mark on the canvas. Parts receding
  // behind the paint are occluded rather than painted as a glowing halo.
  let pigment='';
  function dab(x,y,dx,dy,r,color,a){
    if(a<.035)return;
    if(color!==pigment)ctx.fillStyle=pigment=color;
    ctx.globalAlpha=min(1,a);
    const m=r/sqrt(dx*dx+dy*dy+.00001),nx=-dy*m,ny=dx*m;
    ctx.beginPath();
    ctx.moveTo(x-dx,y-dy);
    ctx.lineTo(x+.19*dx+nx,y+.19*dy+ny);
    ctx.lineTo(x+.82*dx+nx*.43,y+.82*dy+ny*.43);
    ctx.lineTo(x+dx,y+dy);
    ctx.lineTo(x+.36*dx-nx,y+.36*dy-ny);
    ctx.lineTo(x-.64*dx-nx*.45,y-.64*dy-ny*.45);
    ctx.closePath();ctx.fill();
  }
  function strand(x0,y0,x1,y1,w,c,a){
    if(a<.03)return;
    ctx.globalAlpha=min(1,a);ctx.strokeStyle=c;ctx.lineWidth=w;
    ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();
  }

  // Inclined stellar disk. Each point has a radius-dependent orbital
  // velocity and a vertical displacement. The arm pattern rotates separately.
  const stars=Array.from({length:jobs?0:1100},(_,i)=>{
    const r=7+pow(random(),.89)*304;
    const f=random(),lon=random()*TAU;
    const z=(random()+random()+random()-1.5)*(11+.086*r);
    const scatter=i%6===0,tail=i%11===0;
    return {r,lon,z,f,scatter,tail,speed:49/sqrt(r*r+51*51),
      w:.4+pow(random(),2)*2.29,l:(scatter?1.1:3)+pow(random(),1.8)*(scatter?1.5:15),
      arm:2.67*log(r/56)+.25*sin(lon*3),blink:random()*TAU};
  });
  const warm=['#fff9cd','#ea7723','#fffdef','#f9bb56','#e7600d'];
  const cool=['#c3dbff','#244da9','#fff9d1','#072f84','#628fdc','#f6a350'];
  function disk(t){
    const peak=beat(t,9,2.7);
    const sa=sin(-.48),ca=cos(-.48),tilt=.425+.016*sin(.29*t)+.027*driftY;
    for(const p of stars){
      const {r,z,f,scatter}=p;
      const theta=p.lon-t*p.speed-.08*driftX,c=cos(theta),s=sin(theta);
      const up=z+6*sin(2*theta+.3*t+p.blink);
      const depth=r*s*.9+up*tilt;
      const perspective=1+depth*.00019;
      const X=r*c*perspective,Y=(r*s*tilt-.9*up)*perspective;
      const x=1444+ca*X-sa*Y+driftX*depth*.032,y=272+sa*X+ca*Y+driftY*depth*.032;
      const spiral=.5+.5*cos(2*theta+p.arm+.33*t);
      const arm=spiral*spiral;
      const margin=clamp((309-r)/52)*clamp((1730-x)/43)*clamp((y-78)/40);
      const near=clamp(.7+depth*.0022);
      const intensity=margin*near*(.24+.82*arm+.25*peak);
      const gold=r<98+16*sin(p.lon*2+p.blink);
      if(scatter){
        const blink=.5+.5*sin(p.blink+t*(1.1+f*.75));
        const size=.8+p.w*(1+peak*.18);
        dab(x,y,size,.36*size,size*.73,f>.15?'#fffceb':'#f5a047',margin*(.22+blink*.77));
        if(p.tail){
          const a=blink**4*margin;
          strand(x-6,y+1,x+6,y-1,1.1,'#fffce4',a*.85);
          strand(x-1,y-5,x+1,y+5,1,'#fff9eb',a*.93);
        }
      }else{
        const dx=(ca*s+sa*tilt*c)*p.l,dy=(sa*s-ca*tilt*c)*p.l;
        const swatch=gold?warm:cool;
        dab(x,y,dx,dy,p.w,swatch[floor(f*swatch.length)],intensity*(gold ? .78 : .71));
      }
    }
    // The bright central bulge has a much shorter rotational period.
    for(let i=0;i<63;i++){
      const angle=i*2.4-t*.86,r=3+i*.69,c=cos(angle),s=sin(angle);
      dab(1444+r*(ca*c-sa*.45*s),272+r*(sa*c+ca*.45*s),
        6.3*s-1.5*c,-2.9*s-2.6*c,1.45,i%4?'#fffade':'#ffc259',.55+.18*peak);
    }
  }

  // Smooth, arc-length sampled splines keep paint from slowing down at
  // the control points. A transported normal gives each streamline depth.
  function path(points){
    const track=[];
    let total=0;
    for(let i=0;i<points.length-1;i++){
      const a=points[max(i-1,0)],b=points[i],c=points[i+1],d=points[min(i+2,points.length-1)];
      for(let j=0;j<=48;j++){
        if(j===0&&i)continue;
        const t=j/48,v=t*t;
        const at=k=>.5*(2*b[k]+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*v+(-a[k]+3*b[k]-3*c[k]+d[k])*t*v);
        const x=at(0),y=at(1),prev=track[track.length-1];
        if(prev)total+=hypot(x-prev.x,y-prev.y);
        track.push({x,y,w:at(2),length:total});
      }
    }
    const out=[];let k=1;
    for(let j=0;j<=600;j++){
      const length=total*j/600;
      while(k<track.length-1&&track[k].length<length)k++;
      const a=track[k-1],b=track[k],h=max(.00001,b.length-a.length),f=(length-a.length)/h;
      out.push({x:mix(a.x,b.x,f),y:mix(a.y,b.y,f),w:mix(a.w,b.w,f),dx:(b.x-a.x)/h,dy:(b.y-a.y)/h});
    }
    return u=>{
      const n=clamp(u)*599.99,idx=floor(n),f=n-idx,a=out[idx],b=out[idx+1];
      return {x:mix(a.x,b.x,f),y:mix(a.y,b.y,f),w:mix(a.w,b.w,f),dx:mix(a.dx,b.dx,f),dy:mix(a.dy,b.dy,f)};
    };
  }
  const ribbons=jobs?[
    [[1458,290,8],[1500,338,15],[1542,371,13],[1582,387,8],[1614,381,5],[1619,364,5],[1610,355,2],[1602,362,1]],
    [[1727,368,15],[1675,354,12],[1619,333,8],[1596,346,5],[1599,363,2],[1608,365,1]]
  ]:[
    [[666,795,7],[779,756,12],[892,691,18],[974,612,30],[1066,566,35],[1113,521,26],[1130,475,21],[1165,444,18],[1258,458,27],[1333,460,25],[1432,420,18],[1535,350,18],[1614,260,25],[1628,196,18],[1570,166,11]],
    [[1322,464,16],[1230,429,28],[1159,401,24],[1101,394,24],[1058,426,24],[1058,462,14],[1082,476,9],[1095,467,5],[1086,467,1]],
    [[785,604,14],[850,565,16],[898,515,16],[939,504,15],[995,532,21],[1032,534,18],[1089,504,14],[1105,475,12],[1097,463,7],[1086,471,1.5]],
    [[1361,439,17],[1271,457,21],[1211,460,19],[1171,475,16],[1159,501,9],[1175,511,6],[1187,505,4],[1181,498,2]],
    [[851,567,9],[928,565,13],[983,544,11],[946,525,13],[912,526,7],[908,540,5],[917,546,3],[918,540,1]],
    [[895,696,10],[963,667,22],[1005,633,21],[1082,594,33],[1152,531,20],[1201,518,13],[1204,550,9],[1246,588,12]],
    [[1227,455,6],[1300,481,16],[1272,531,17],[1312,560,10],[1377,584,6]]
  ];
  const curves=ribbons.map(path);
  const palette=jobs?['#b3e6ff','#d4f1ff','#ffffff','#7bb6ec']:['#fffcee','#d9f7fb','#1164ae','#ffecc4','#2767be','#5ac6ef','#f6ad46'];
  const streaks=Array.from({length:jobs?105:690},(_,i)=>{
    const j=i%(jobs?2:11),index=jobs?j:(j<5?0:j-4);
    return {curve:curves[index],index,u:random(),v:random()*2-1,z:random()*2-1,phi:random()*TAU,
      c:palette[floor(random()*palette.length)],speed:(.7+random()*.72)*(index===0&&!jobs ? .078 : .17),
      l:(jobs?2:3)+(jobs?4:10)*random(),r:(.5+random()**1.4*2.1)*(jobs ? .47 : 1)};
  });
  function flow(t){
    for(const p of streaks){
      const u=fract(p.u+t*p.speed);
      const q=p.curve(u);
      const phase=13*u-1.13*t+p.phi;
      const radial=q.w*(p.v+.21*sin(phase)+.15*cos(2*phase)+.18*driftY);
      const z=p.z*q.w;
      const x=q.x-q.dy*radial+z*(.1+.19*driftX),y=q.y+q.dx*radial+z*(.22+.15*driftY);
      const wake=.5+.5*sin(p.phi+.89*t+u*18);
      const light=beat(t,2.8+u*6.6,1.15);
      const alpha=clamp(8*u)*clamp(7*(1-u))*(.17+.42*wake+.36*light)*(.95+.25*p.z);
      const l=p.l*min(1,.23+q.w/13);
      dab(x,y,q.dx*l,q.dy*l,p.r,p.c,alpha);
    }
  }


  const duration=4600;
  let active=0;
  function stop(){
    if(active)cancelAnimationFrame(active);
    active=0;
    ctx.clearRect(0,0,canvas.width,canvas.height);
  }
  function play(){
    if(active||reduce.matches||document.hidden||!picture.naturalWidth)return;
    const width=picture.naturalWidth,height=picture.naturalHeight;
    const scale=min(1,canvas.clientWidth*devicePixelRatio/width);
    canvas.width=Math.round(width*scale);
    canvas.height=Math.round(height*scale);
    if(!canvas.width||!canvas.height)return;
    const start=performance.now();
    function frame(now){
      const p=clamp((now-start)/duration);
      if(p>=1){stop();return}
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.save();
      ctx.scale(canvas.width/width,canvas.height/height);
      pigment='';
      const t=1.7+p*3.4;
      if(!jobs)disk(t);
      flow(t);
      ctx.restore();
      canvas.style.opacity=String(.88*smooth(p*5)*smooth((1-p)*3.4));
      active=requestAnimationFrame(frame);
    }
    active=requestAnimationFrame(frame);
  }
  if(picture.complete)play();
  else picture.addEventListener('load',play,{once:true});
  painting.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')play()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  reduce.addEventListener('change',()=>{if(reduce.matches)stop()});
})();
