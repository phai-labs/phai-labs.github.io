(() => {
  'use strict';
  const {sin,cos,PI,sqrt,max,min,abs}=Math,TAU=PI*2;
  const clamp=(x,a=0,b=1)=>min(b,max(a,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  function ease(a,b,v){const u=clamp((v-a)/(b-a));return u*u*(3-2*u)}
  let seed=17632;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const ink=(a,b,c)=>'rgb('+Math.round(a)+','+Math.round(b)+','+Math.round(c)+')';

  // Each section of the surface feeds one near or far arc of the disk.
  // Its samples keep the same identity all the way back up the page.
  const curves=Array.from({length:153},(_,i)=>{
    const v=(i+.31*random())/153,q=v*TAU;
    const h=.5+.5*cos(q+.34);
    const color=[6+14*h,36+104*h,128+102*sqrt(h)];
    const back=cos(q+.28)<0;
    const orbit=(.5-Math.asin(sin(q+.28))/PI)**1.12;
    const radius=.282+.647*orbit;
    const points=Array.from({length:130},(_,j)=>{
      const k=2*(j+random())/130-1;
      const spread=(.0015+.019*random()**9)*(.52+.48*sin(13*v+4*k));
      const dy=(random()-.5)*spread*4;
      const dx=(random()-.5)*spread*4;
      const r=.0011+.0038*random()**2;
      const a=(j===0?-1:j===129?1:k)*PI/2;
      const phi=a-(back ? .279 : .075)*sin(2*a);
      return {k,dy,dx,r,w:cos(k*PI/2),x:radius*sin(phi),z:radius*cos(phi)};
    });
    const opacity=.35+.46*random();
    return {q,points,color,back,radius,orbit,opacity,fine:i%2===0};
  });
  const far=curves.filter(c=>c.back);
  const near=curves.filter(c=>!c.back);

  function shadow(ctx,roll,mass,pitch){
    if(mass<=.002)return;
    // A lower, indirect image of the disk outlines the far edge of the shadow.
    const r=.244*mass*(.78+.22*mass);
    ctx.save();
    ctx.scale(1,1.228*(.49+.51*mass));
    ctx.rotate(roll);
    ctx.translate(0,.016*(1-mass));
    for(let j=0;j<30;j++){
      const f=j/30;
      ctx.globalAlpha=mass*(.69-.55*f);
      ctx.strokeStyle=ink(9,64+81*f,151+76*f);
      ctx.lineWidth=.0019+.00065*sin(j*11);
      ctx.beginPath();
      // Secondary arcs return to the plane on both sides of the lens.
      for(let i=0;i<=100;i++){
        const inset=.05+.14*(1-f);
        const a=inset+i*(PI-2*inset)/100;
        const l=sin(a);
        const x=r*(1.02+.38*f)*cos(a);
        const y=r*(1.04+(.14+pitch*.36)*f)*l;
        ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha=ease(.02,.41,mass);
    ctx.beginPath();ctx.arc(0,0,r,0,TAU);
    const inkFill=ctx.createRadialGradient(0,0,0,0,0,r);
    inkFill.addColorStop(0,'#041637');
    inkFill.addColorStop(.76,'#041b49');
    inkFill.addColorStop(.955,'#062e78');
    inkFill.addColorStop(1,'#0f6fca');
    ctx.fillStyle=inkFill;
    ctx.fill();
    ctx.globalAlpha=.82*mass;
    ctx.lineWidth=.0032;
    ctx.strokeStyle='#106ecc';
    ctx.beginPath();ctx.arc(0,0,r*1.024,0,TAU);ctx.stroke();
    ctx.restore();
  }

  function draw(ctx,t=0,mx=0,my=0,life=0){
    const focus=ease(.13,1,t),rollIn=ease(.015,.748,t),warp=ease(.34,.96,t);
    const tilt=.14+.15*my+.062*life;
    const cp=cos(tilt),sp=sin(tilt);
    const roll=-.14-.072*mx-.055*focus,cr=cos(roll),sr=sin(roll);
    const pitch=.123+.046*my;
    const yaw=.15*mx,cy=cos(yaw),sy=sin(yaw);
    const W=ctx.canvas.width,H=ctx.canvas.height;
    const center=mix(.435,.545,rollIn);
    ctx.clearRect(0,0,W,H);
    ctx.save();
    ctx.translate(.5*W,center*H);
    ctx.scale(.472*W,.854*H);
    function weave(arcs,isBack){
      for(const c of arcs){
        const {points,color,q,orbit,radius,fine,opacity}=c;
        const fade=1-ease(.735,1.01,orbit)*.68;
        const tone=isBack ? [7+26*orbit,39+92*orbit,145+87*orbit] :
          [12+74*orbit,63+128*orbit,175+76*orbit];
        const stroke=ink(mix(color[0],tone[0],focus),mix(color[1],tone[1],focus),mix(color[2],tone[2],focus));
        const a=opacity*mix(1,fade,focus);
        ctx.fillStyle=ctx.strokeStyle=stroke;
        ctx.lineWidth=mix(.0032,.00165+.00165*opacity,focus);
        const orbitPitch=pitch*(isBack?1:.88);
        const bendRadius=.257+.14*orbit;
        const lensPower=bendRadius*(bendRadius-orbitPitch*radius)*warp/radius;
        ctx.globalAlpha=a;
        if(fine || rollIn>0)ctx.beginPath();
        for(const p of points){
          const {k,w,r}=p;
          let X=0,Y=0;
          if(rollIn<1){
            const phase=q-1.18*sin(4*k+.27*life+.33*mx)+.19*my;
            const x=.93*k+w*.24*sin(phase);
            const y=w*(.22*sin(4*k+.5+.12*life+.08*mx)+.29*cos(phase+3*k));
            const z=w*.6*sin(phase+3*k);
            const u=x*cy+z*sy,d=z*cy-x*sy;
            X=cr*u-sr*y;Y=(sr*u+cr*y)*cp-d*sp;
          }
          if(rollIn>0){
            let x=p.x,y=p.z*orbitPitch*(isBack?-1:1);
            if(isBack){
              // Thin-lens deflection, with distance to the back arc as the source depth.
              const s=.5+.5*sqrt(1+4*lensPower*p.z/(x*x+y*y));
              x*=s;y*=s;
              const extra=1+.008*warp*(1-orbit);
              x*=extra;y*=extra;
            }
            X=mix(X,cr*x-sr*y,rollIn);
            Y=mix(Y,(sr*x+cr*y)*1.228,rollIn);
          }
          if(fine || rollIn>0)ctx.lineTo(X,Y);
          if(r>.00325)ctx.fillRect(X+p.dx,Y+p.dy*1.12,r*1.16,r*1.14);
        }
        if(fine || rollIn>0){
          ctx.globalAlpha=a*.94*(fine?1:rollIn*.85);
          ctx.stroke();
        }
      }
    }
    weave(far,true);
    shadow(ctx,roll,sqrt(warp),pitch);
    weave(near,false);
    ctx.restore();
  }
  // Driver. Read real document displacement, including keyboard and touch
  // scrolling. Neither wheel events nor native navigation are intercepted.
  const painting=document.querySelector('.home .painting');
  const scene=painting.querySelector('.scene');
  const canvas=scene.querySelector('canvas');
  const ctx=canvas.getContext('2d');
  if(!ctx || !window.ResizeObserver || !window.IntersectionObserver)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const mouse={x:0,y:0};
  let inView=false,openDialog=false,frame=0,last=0;
  let depth=0,velocity=0,ax=0,ay=0,span=104,travel=0;
  let origin=0,cx=0,width=0,height=0;
  let entrance=0,hasPlayed=false;

  function enabled(){
    return inView && !reduced.matches && !document.hidden && !openDialog;
  }
  function request(){
    if(!frame && enabled())frame=requestAnimationFrame(step);
  }
  function stop(){
    cancelAnimationFrame(frame);
    last=frame=velocity=0;
    entrance=0;
  }
  function step(now){
    frame=0;
    if(!enabled())return;
    const dt=last?clamp((now-last)/1000,.001,.064):.016;
    last=now;
    const progress=clamp(window.scrollY/span);
    // A critically damped response softens stepped mouse wheels while
    // allowing trackpad direction changes without a queued animation.
    const rate=12.8,decay=Math.exp(-rate*dt),gap=depth-progress;
    const impulse=velocity+rate*gap;
    depth=clamp(progress+(gap+impulse*dt)*decay);
    velocity=(velocity-rate*impulse*dt)*decay;
    if(abs(depth-progress)<.00075&&abs(velocity)<.012){
      depth=progress;
      velocity=0;
    }
    const damping=1-Math.exp(-dt*8.8);
    ax+=damping*(mouse.x-ax);
    ay+=damping*(mouse.y-ay);
    if(abs(mouse.x-ax)<.001)ax=mouse.x;
    if(abs(mouse.y-ay)<.001)ay=mouse.y;
    const u=entrance?clamp((now-entrance)/3800):1;
    const life=u<1?sin(u*TAU)*sin(u*PI)*(1-depth):0;
    draw(ctx,depth,ax,ay,life);
    scene.classList.add('running');
    // Use some of the existing blank margin to keep the lens visible.
    scene.style.setProperty('--offset',(depth*travel).toFixed(2)+'px');
    if(depth!==progress || velocity || ax!==mouse.x || ay!==mouse.y || u<1)request();
    else last=0;
  }

  function fit(){
    const rect=painting.getBoundingClientRect();
    width=rect.width;height=rect.height;
    if(!width)return;
    cx=rect.left+width/2;
    origin=rect.top+window.scrollY;
    span=clamp(origin*.88,88,111);
    travel=clamp(height*.175,16,43);
    const pixels=Math.round(min(1450,width*max(2,devicePixelRatio)));
    if(canvas.width!==pixels){
      canvas.width=pixels;
      canvas.height=Math.round(pixels*.45);
    }
    request();
  }

  function point(event){
    if(!enabled() || event.pointerType==='touch')return;
    const x=(event.clientX-cx)/width;
    const y=(event.clientY+window.scrollY-origin-depth*travel)/height-.5;
    const strength=(1-ease(.65,1.58,abs(x)))*(1-ease(.64,1.55,abs(y)));
    mouse.x=clamp(x*1.75,-1,1)*strength;
    mouse.y=clamp(y*1.8,-1,1)*strength;
    request();
  }
  function release(){
    mouse.x=mouse.y=0;
    request();
  }
  function sync(){
    openDialog=!!document.querySelector('dialog[open]');
    document.body.classList.toggle('interactive-field',!reduced.matches);
    if(reduced.matches){
      scene.classList.remove('running');
      scene.style.removeProperty('--offset');
    }
    if(!enabled()){stop();release();return}
    if(!hasPlayed){
      depth=clamp(window.scrollY/span);
      if(depth===0)entrance=performance.now();
      hasPlayed=true;
    }
    request();
  }
  new ResizeObserver(fit).observe(painting);
  new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    if(inView)depth=clamp(window.scrollY/span);
    sync();
  },{rootMargin:'56px 0px'}).observe(painting);
  new MutationObserver(sync).observe(document.getElementById('contacts'),{attributes:true,attributeFilter:['open']});
  window.addEventListener('scroll',request,{passive:true});
  window.addEventListener('resize',fit,{passive:true});
  window.addEventListener('pointermove',point,{passive:true});
  window.addEventListener('blur',release);
  window.addEventListener('pageshow',fit);
  document.documentElement.addEventListener('pointerleave',release);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  fit();sync();
})();
