import { makeArt } from './art.js';
import { makeSounds } from './sounds.js';

const canvas=document.getElementById('playmat'), ctx=canvas.getContext('2d');
const art=makeArt(ctx);
const status=document.getElementById('status'), soundButton=document.getElementById('sound');
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
let muted=false;
try { muted=localStorage.getItem('splash-ding-muted')==='yes'; } catch {}
const sounds = makeSounds(playing => {
  soundButton.setAttribute('aria-pressed', String(playing));
});
sounds.mute(muted);
soundButton.addEventListener('click', () => {
  muted = sounds.playing();
  sounds.mute(muted);
  try { localStorage.setItem('splash-ding-muted', muted ? 'yes' : 'no'); } catch {}
  if (!muted) {
    sounds.wake();
    sounds.bell();
  }
});

let w,h,scale,layout,clock=0,frame=0,last=0;
let phase='play',phaseTime=0,fireIndex=0,wet=0,duck=0,duckSide=1,duckLift=0,duckQuackAt=0,bloom=0;
let owningPointer=null,point=null,pressTime=0,burst=0,spraying=false,prop=null,particleTime=0;
let stationTouch=null;
const garageTripSeconds=1.45;
const splashes=[];
const positions=[[-7,-247],[-119,-166],[110,-188]];
function size(){
  const bounds=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(bounds.width*dpr);canvas.height=Math.round(bounds.height*dpr);
  scale=Math.min(bounds.width/550,bounds.height/690);
  w=bounds.width/scale;h=bounds.height/scale;
  ctx.setTransform(scale*dpr,0,0,scale*dpr,0,0);ctx.lineCap='round';ctx.lineJoin='round';
  layout={bx:w*.5,by:h*.575,tx:w*.5,ty:h*.858,flowerX:w*.5-141};
  stopInput();splashes.length=0;
}
function firePos(){const [dx,dy]=positions[fireIndex];return {x:layout.bx+dx,y:layout.by+dy};}
function duckPerch(){
  return {x:layout.bx+duckSide*Math.min(w*.35,216), y:layout.by-105};
}
function coords(e){const b=canvas.getBoundingClientRect();return {x:(e.clientX-b.left)/scale,y:(e.clientY-b.top)/scale};}
function near(p,x,y,rx,ry){return p && ((p.x-x)/rx)**2+((p.y-y)/ry)**2<=1;}
function stopInput(){owningPointer=null;point=null;burst=0;prop=null;if(spraying)sounds.spray(false);spraying=false;}
function updateProp(p) {
  const {by,tx,ty,flowerX}=layout;
  const perch=duckPerch();
  let next=null;
  if(near(p,tx+68,ty-86,53,47))next='horn';
  else if(duck>0 && near(p,perch.x,perch.y-duckLift/2,63,58+duckLift/2))next='duck';
  else if(near(p,flowerX,by-3,53,52))next='flower';
  if(next!==prop){
    if(next==='horn')sounds.horn();
    if(next==='duck' && clock>=duckQuackAt){sounds.quack();duckQuackAt=clock+.8;}
    if(next==='flower')bloom=1;
  }
  prop=next;
}
function aim(p){point=p;updateProp(p);}
function startRound(){
  sounds.bell();phase='play';phaseTime=0;fireIndex=0;wet=0;duck=0;duckLift=0;bloom=0;stationTouch=null;
  status.textContent='The truck is back at Clover Farm.';
}
function down(e){
  if(e.pointerType==='mouse' && e.button!==0)return;
  const p=coords(e),edge=Math.min(p.x,w-p.x,p.y,h-p.y)*scale;
  // A hand holding the bezel must not take over from the finger playing in the scene.
  if(e.pointerType==='touch' && edge<20 && (owningPointer!==null || Math.max(e.width,e.height)>30))return;
  if(e.pointerType==='touch' && Math.min(e.width,e.height)>68)return;
  e.preventDefault();sounds.wake();
  if(phase==='home')startRound();
  owningPointer=e.pointerId;canvas.setPointerCapture(e.pointerId);pressTime=clock;burst=0;prop=null;aim(p);
}
canvas.addEventListener('pointerdown',down);
// Touch browsers may grant audio playback only on release.
canvas.addEventListener('touchend', sounds.wake, { passive: true });
canvas.addEventListener('pointermove',e=>{
  if(e.pointerId!==owningPointer)return;
  const p=coords(e);
  if(phase==='home' && stationTouch && Math.hypot(p.x-stationTouch.x,p.y-stationTouch.y)*scale>12)startRound();
  aim(p);
});
canvas.addEventListener('pointerup',e=>{
  sounds.wake();
  if(e.pointerId!==owningPointer)return;
  owningPointer=null;burst=clock-pressTime<.24?.78:.14;
});
for(const event of ['pointercancel','lostpointercapture']){
  canvas.addEventListener(event,e=>{if(e.pointerId===owningPointer)stopInput();});
}
canvas.addEventListener('keydown',e=>{
  if(!['Enter',' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();sounds.wake();
  if(e.key.startsWith('Arrow')){
    const p=point||{x:w/2,y:layout.by-240};aim({x:Math.max(0,Math.min(w,p.x+({ArrowLeft:-22,ArrowRight:22}[e.key]||0))),y:Math.max(0,Math.min(h,p.y+({ArrowUp:-22,ArrowDown:22}[e.key]||0)))});
  }else if(phase==='home')startRound();
  else {const target=firePos();aim(point||{x:target.x,y:target.y-35});burst=.8;}
});
function droplets(x,y,color,count,steam=false) {
  for(let i=0;i<count;i++)splashes.push({x:x+(Math.random()-.5)*18,y,vx:(Math.random()-.5)*(steam?45:135),vy:-(steam?40:60)-Math.random()*75,r:(steam?8:3)+Math.random()*(steam?10:4),age:0,life:steam?.72:.42,color,steam});
}
function update(dt) {
  clock+=dt;phaseTime+=dt;bloom=Math.max(.12,bloom-dt*.055);burst=Math.max(0,burst-dt);
  const active=!!point && (owningPointer!==null || burst>0);
  if(active!==spraying){sounds.spray(active);spraying=active;}
  if(phase==='play' && active){
    const f=firePos();
    if(near(point,f.x,f.y-37,78,88)){
      wet=Math.min(1,wet+dt/.99);
      if(wet>=1){
        droplets(f.x,f.y-30,'#fff6db',14,true);sounds.clear();phase='cleared';phaseTime=0;
        status.textContent='Fire out!';
        if(fireIndex===0){
          duckSide=point.x<layout.bx?1:-1;
          duck=.01;duckQuackAt=clock+.95;
        }
      }
    }
  }
  if(duck>0 && duck<1){
    duck=Math.min(1,duck+dt*2.4);
    if(duck===1)sounds.quack();
  }
  if(duck>0){
    const lift=active && prop==='duck'?74:0;
    duckLift=reduceMotion?lift:duckLift+(lift-duckLift)*(1-Math.exp(-dt*13));
  }
  if(phase==='cleared' && phaseTime>(fireIndex===0?2.0:1.2)){
    phaseTime=0;
    if(fireIndex===2){phase='return';}
    else{fireIndex++;phase='play';wet=0;}
  } else if(phase==='return' && phaseTime>=garageTripSeconds){
    phase='home';phaseTime=0;stationTouch=owningPointer!==null?point:null;
    status.textContent='Back at the station. Touch or drag anywhere to play again.';
  }
  sounds.drive(phase==='return' ? phaseTime/garageTripSeconds : null);
  if(active){particleTime+=dt;if(particleTime>.055){particleTime=0;droplets(point.x,point.y-6,'#d8f9ed',2);}}
  for(let i=splashes.length-1;i>=0;i--){const p=splashes[i];p.age+=dt;if(p.age>p.life){splashes.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*(p.steam?-6:240);}
}
function truckPose(){
  const {tx,ty,bx,by}=layout;
  const r=phase==='home'?1:phase==='return'?Math.min(1,phaseTime/garageTripSeconds):0;
  const k=r*r*(3-2*r);
  return {x:tx+(bx-tx)*k+Math.sin(k*Math.PI)*92,y:ty+(by-ty-7)*k,s:1.09-.68*k};
}
function hose(truck){
  const ox=truck.x-13*truck.s,oy=truck.y-119*truck.s;
  const angle=point?Math.atan2(point.y-oy,point.x-ox):-1.4;
  art.truck(truck.x,truck.y,truck.s,angle,phase==='return'?Math.sin(clock*24)*1.5:0);
  if(!point || !spraying)return;
  const sx=ox+Math.cos(angle)*29*truck.s,sy=oy+Math.sin(angle)*29*truck.s;
  const mx=(sx+point.x)/2,my=(sy+point.y)/2-Math.min(48,Math.abs(point.y-sy)*.1);
  for(const [width,col] of [[12,'#58b3c8'],[7,'#a7eced'],[2,'#eafbfa']]){
    ctx.beginPath();ctx.moveTo(sx,sy);ctx.quadraticCurveTo(mx,my,point.x,point.y);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();
  }
  art.ellipse(point.x,point.y,12,6,'#bcefeb');
  for(let i=0;i<4;i++){const a=-2.65+i*.65;const d=15+Math.sin(clock*18+i)*3;
    art.ellipse(point.x+Math.cos(a)*d,point.y+Math.sin(a)*d,3,5,'#e0faf2');}
}
function paint(){
  const {bx,by,flowerX}=layout;
  const t=reduceMotion?0:clock;
  art.scene(w,h,t);art.barn(bx,by,phase==='home'||phase==='return');
  art.flowerBox(flowerX,by-1,bloom,t);
  if(phase==='play'){const f=firePos();art.flame(f.x,f.y,1-wet*.70,t);}
  hose(truckPose());
  if(duck>0){
    const perch=duckPerch();
    art.duck(perch.x,perch.y,duckSide,t,duck,duckLift);
  }
  if(phase==='home')art.bell(bx,by-65,t);
  for(const p of splashes){ctx.globalAlpha=1-p.age/p.life;art.ellipse(p.x,p.y,p.r*(p.steam?1+p.age:1),p.r,p.color);}
  ctx.globalAlpha=1;art.finish(w,h);
}
function loop(now){const dt=last?Math.min(.06,(now-last)/1000):0;last=now;update(dt);paint();frame=requestAnimationFrame(loop);}
new ResizeObserver(size).observe(canvas);
size();frame=requestAnimationFrame(loop);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(frame);stopInput();sounds.sleep();}
  else{last=0;frame=requestAnimationFrame(loop);}
});
if('serviceWorker' in navigator){
  window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>{});});
}
