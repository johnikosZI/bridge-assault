import { makeArt } from './art.js';
import { makeTownArt } from './town-art.js';
import { makeSounds } from './sounds.js';

const canvas=document.getElementById('playmat'), ctx=canvas.getContext('2d');
const art=makeArt(ctx), town=makeTownArt(ctx);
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
let location='farm', flour=1, buns=0, bakerWave=0, nextPatter=0;
let stationTouch=null, stationReady=false, hoveredPlace=null, hoverTime=0;
const mud=[{x:-81,y:-17},{x:82,y:-17},{x:-23,y:-62}];
const departureSeconds=.85;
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
function firePos(){const [dx,dy]=location==='bakery'?[-58,-44]:positions[fireIndex];return {x:layout.bx+dx,y:layout.by+dy};}
function duckPerch(){
  return {x:layout.bx+duckSide*Math.min(w*.35,216), y:layout.by-105};
}
function coords(e){const b=canvas.getBoundingClientRect();return {x:(e.clientX-b.left)/scale,y:(e.clientY-b.top)/scale};}
function near(p,x,y,rx,ry){return p && ((p.x-x)/rx)**2+((p.y-y)/ry)**2<=1;}
function stopInput(){owningPointer=null;point=null;burst=0;prop=null;if(spraying)sounds.spray(false);spraying=false;}
function updateProp(p) {
  const {by,tx,ty,flowerX}=layout;
  if (phase==='home' || phase==='return' || phase==='depart') {prop=null;return;}
  const perch=duckPerch();
  let next=null;
  if(near(p,tx+68,ty-86,53,47))next='horn';
  else if(duck>0 && near(p,perch.x,perch.y-duckLift/2,63,58+duckLift/2))next='duck';
  else if(location==='farm' && near(p,flowerX,by-3,53,52))next='flower';
  if(next!==prop){
    if(next==='horn')sounds.horn();
    if(next==='duck' && clock>=duckQuackAt){sounds.quack();duckQuackAt=clock+.8;}
    if(next==='flower')bloom=1;
  }
  prop=next;
}
function aim(p){point=p;updateProp(p);}
function washPose(){return {x:w/2,y:h*.76,s:1.43};}
function choiceLayout(){return {spread:Math.min(w*.24,158),base:h*.275};}
function destinationAt(p){
  const {spread,base}=choiceLayout();
  for(const [place,side] of [['farm',-1],['bakery',1]]){
    if(near(p,w/2+side*spread,base-53,114,82))return place;
  }
  return null;
}
function startRound(place){
  sounds.bell();
  location=place;phase='depart';phaseTime=0;fireIndex=0;wet=0;
  flour=1;buns=0;bakerWave=0;duck=0;duckLift=0;bloom=0;prop=null;
  stationTouch=null;hoveredPlace=null;hoverTime=0;
  status.textContent=place==='farm'?'The truck is back at Clover Farm.':'The truck is going to the bakery.';
}
function beginReturn(){
  phase='return';phaseTime=0;
  for(const spot of mud)spot.remaining=1;
  sounds.garage();
}
function park(){
  phase='home';phaseTime=0;stationTouch=owningPointer!==null?point:null;stationReady=false;
  hoveredPlace=null;hoverTime=0;
  status.textContent='Back at the station. Wash the muddy truck or choose the barn or bakery.';
}
function down(e){
  if(e.pointerType==='mouse' && e.button!==0)return;
  const p=coords(e),edge=Math.min(p.x,w-p.x,p.y,h-p.y)*scale;
  // A hand holding the bezel must not take over from the finger playing in the scene.
  if(e.pointerType==='touch' && edge<20 && (owningPointer!==null || Math.max(e.width,e.height)>30))return;
  if(e.pointerType==='touch' && Math.min(e.width,e.height)>68)return;
  e.preventDefault();sounds.wake();
  if(phase==='home'){
    stationReady=true;
    const place=destinationAt(p);
    if(place)startRound(place);
  }
  owningPointer=e.pointerId;canvas.setPointerCapture(e.pointerId);pressTime=clock;burst=0;prop=null;aim(p);
}
// Pointer events handle play. Cancel Safari's native long-press gesture on the canvas.
canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
canvas.addEventListener('pointerdown',down);
// Touch browsers may grant audio playback only on release.
canvas.addEventListener('touchend', sounds.wake, { passive: true });
canvas.addEventListener('pointermove',e=>{
  if(e.pointerId!==owningPointer)return;
  const p=coords(e);
  if(phase==='home' && stationTouch && Math.hypot(p.x-stationTouch.x,p.y-stationTouch.y)*scale>12)stationReady=true;
  if(phase==='home' && stationReady && point){
    const travel=Math.hypot(p.x-point.x,p.y-point.y);
    rinseMud(point,p,Math.min(.65,travel/180));
  }
  aim(p);
});
canvas.addEventListener('pointerup',e=>{
  sounds.wake();
  if(e.pointerId!==owningPointer)return;
  if(phase==='home' && stationReady){
    const p=coords(e), place=destinationAt(p), truck=washPose();
    if(place)startRound(place);
    else if(clock-pressTime<.24 && !near(p,truck.x,truck.y-64,235,132))
      startRound(p.x<w/2?'farm':'bakery');
  }
  owningPointer=null;burst=clock-pressTime<.24?.78:.14;
});
for(const event of ['pointercancel','lostpointercapture']){
  canvas.addEventListener(event,e=>{if(e.pointerId===owningPointer)stopInput();});
}
canvas.addEventListener('keydown',e=>{
  if(!['Enter',' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();sounds.wake();
  if(phase==='home'){
    if(e.key==='ArrowLeft')startRound('farm');
    else if(e.key==='ArrowRight')startRound('bakery');
    else if(e.key==='Enter')startRound(location==='farm'?'bakery':'farm');
    else if(e.key===' '){
      const spot=mud.find(s=>s.remaining>0);
      if(!spot)startRound(location==='farm'?'bakery':'farm');
      else{const truck=washPose();stationReady=true;aim({x:truck.x+spot.x*truck.s,y:truck.y+spot.y*truck.s});burst=.8;}
    }
    return;
  }
  if(e.key.startsWith('Arrow')){
    const p=point||{x:w/2,y:layout.by-240};aim({x:Math.max(0,Math.min(w,p.x+({ArrowLeft:-22,ArrowRight:22}[e.key]||0))),y:Math.max(0,Math.min(h,p.y+({ArrowUp:-22,ArrowDown:22}[e.key]||0)))});
  }else {const target=firePos();aim(point||{x:target.x,y:target.y-35});burst=.8;}
});
function droplets(x,y,color,count,steam=false) {
  for(let i=0;i<count;i++)splashes.push({x:x+(Math.random()-.5)*18,y,vx:(Math.random()-.5)*(steam?45:135),vy:-(steam?40:60)-Math.random()*75,r:(steam?8:3)+Math.random()*(steam?10:4),age:0,life:steam?.72:.42,color,steam});
}
function updateWash(dt,active){
  const place=active && stationReady && owningPointer!==null ? destinationAt(point):null;
  hoverTime=place && hoveredPlace===place ? hoverTime+dt : 0;
  hoveredPlace=place;
  if(place && hoverTime>.24){startRound(place);return;}
  if(!active || !stationReady)return;
  const truck=washPose();
  const local={x:(point.x-truck.x)/truck.s,y:(point.y-truck.y)/truck.s};
  if(!near(local,0,-58,158,92))return;
  if(clock>=nextPatter){sounds.patter();nextPatter=clock+.19;}
  rinseMud(point,point,dt*1.75);
}
function rinseMud(from,to,amount){
  const truck=washPose(),dx=to.x-from.x,dy=to.y-from.y;
  const lengthSquared=dx*dx+dy*dy;
  for(const spot of mud){
    if(spot.remaining<=0)continue;
    const x=truck.x+spot.x*truck.s,y=truck.y+spot.y*truck.s;
    const along=lengthSquared?Math.max(0,Math.min(1,((x-from.x)*dx+(y-from.y)*dy)/lengthSquared)):0;
    if(Math.hypot(from.x+along*dx-x,from.y+along*dy-y)>55*truck.s)continue;
    spot.remaining=Math.max(0,spot.remaining-amount);
    if(spot.remaining<.12)spot.remaining=0;
    if(spot.remaining===0){
      droplets(x,y-23,'#fff3aa',10,true);
      sounds.shine();
      status.textContent=mud.every(s=>s.remaining===0)?'The truck is sparkling clean!':'A clean patch shines!';
    }
  }
}
function update(dt) {
  clock+=dt;phaseTime+=dt;bloom=Math.max(.12,bloom-dt*.055);burst=Math.max(0,burst-dt);
  const active=!!point && (owningPointer!==null || burst>0);
  if(active!==spraying){sounds.spray(active);spraying=active;}
  const target=firePos();
  const onFire=phase==='play' && active && near(point,target.x,target.y-37,78,88);
  sounds.hiss(onFire);
  if(phase==='home')updateWash(dt,active);
  if(phase==='depart' && phaseTime>=departureSeconds){phase='play';phaseTime=0;}
  if(onFire){
    const f=target;
    wet=Math.min(1,wet+dt/.99);
    if(wet>=1){
      droplets(f.x,f.y-30,'#fff6db',14,true);phase='cleared';phaseTime=0;
      status.textContent='Fire out!';
      if(location==='farm')sounds.clear();
      if(location==='bakery'){
        phase='baked';sounds.oven();
        status.textContent='The buns are ready! Splash the floury window.';
      }else if(fireIndex===0){
        duckSide=point.x<layout.bx?1:-1;
        duck=.01;duckQuackAt=clock+.95;
      }
    }
  }
  if(location==='bakery' && (phase==='play' || phase==='baked')){
    if(active && flour>0 && near(point,layout.bx+80,layout.by-100,69,72)){
      flour=Math.max(0,flour-dt*1.4);
      if(flour===0){sounds.shine();status.textContent='The baker waves hello!';}
    }
    if(flour===0)bakerWave+=dt;
    if(phase==='baked'){
      buns=Math.min(1,buns+dt*1.6);
      if((flour===0 && bakerWave>2.2 && buns===1 && phaseTime>2.2) || phaseTime>9)beginReturn();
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
    if(fireIndex===2)beginReturn();
    else{fireIndex++;phase='play';wet=0;}
  } else if(phase==='return' && phaseTime>=garageTripSeconds){
    park();
  }
  const driveTime=phase==='return'?phaseTime/garageTripSeconds:phase==='depart'?phaseTime/departureSeconds:null;
  sounds.drive(driveTime);
  if(active){particleTime+=dt;if(particleTime>.055){particleTime=0;droplets(point.x,point.y-6,'#d8f9ed',2);}}
  for(let i=splashes.length-1;i>=0;i--){const p=splashes[i];p.age+=dt;if(p.age>p.life){splashes.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*(p.steam?-6:240);}
}
function truckPose(){
  const {tx,ty}=layout, wash=washPose();
  if(phase==='home')return wash;
  let progress=0;
  if(phase==='return')progress=Math.min(1,phaseTime/garageTripSeconds);
  if(phase==='depart')progress=1-Math.min(1,phaseTime/departureSeconds);
  const k=progress*progress*(3-2*progress);
  const side=phase==='depart' && location==='farm'?-1:1;
  return {x:tx+Math.sin(k*Math.PI)*68*side,y:ty+(wash.y-ty)*k,s:1.09+(wash.s-1.09)*k};
}
function hose(truck){
  const washing=phase==='home';
  const ox=washing?w/2-206:truck.x-13*truck.s,oy=washing?truck.y-27:truck.y-119*truck.s;
  const angle=point?Math.atan2(point.y-oy,point.x-ox):-1.4;
  art.truck(truck.x,truck.y,truck.s,washing?-1.3:angle,phase==='return'?Math.sin(clock*24)*1.5:0);
  if(washing || phase==='return')town.mud(truck.x,truck.y,truck.s,mud,reduceMotion?0:clock);
  if(washing){
    art.line([[ox-12,oy+32],[ox-14,oy+15],[ox,oy]],'#376f79',13);
    art.ellipse(ox,oy,10,8,'#edbb62');
  }
  if(!point || !spraying)return;
  const sx=washing?ox:ox+Math.cos(angle)*29*truck.s,sy=washing?oy:oy+Math.sin(angle)*29*truck.s;
  const mx=(sx+point.x)/2,my=(sy+point.y)/2-Math.min(48,Math.abs(point.y-sy)*.1);
  for(const [width,col] of [[12,'#58b3c8'],[7,'#a7eced'],[2,'#eafbfa']]){
    ctx.beginPath();ctx.moveTo(sx,sy);ctx.quadraticCurveTo(mx,my,point.x,point.y);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();
  }
  art.ellipse(point.x,point.y,12,6,'#bcefeb');
  for(let i=0;i<4;i++){const a=-2.65+i*.65;const d=15+Math.sin(clock*18+i)*3;
    art.ellipse(point.x+Math.cos(a)*d,point.y+Math.sin(a)*d,3,5,'#e0faf2');}
}
function approachRoads(){
  const {spread,base}=choiceLayout();
  ctx.fillStyle='#accb93';
  ctx.beginPath();ctx.moveTo(0,base+5);
  ctx.bezierCurveTo(w*.25,base-20,w*.65,base+6,w,base-15);
  ctx.lineTo(w,h*.61);ctx.lineTo(0,h*.61);ctx.fill();
  for(const side of [-1,1]){
    const x=w/2+side*spread;
    ctx.beginPath();ctx.moveTo(x-9,base);ctx.lineTo(x+9,base);
    ctx.bezierCurveTo(x+side*20+12,base+61,w/2+side*80+25,h*.46,w/2+42,h*.59);
    ctx.lineTo(w/2-42,h*.59);
    ctx.bezierCurveTo(w/2+side*80-25,h*.46,x+side*20-12,base+61,x-9,base);
    ctx.fillStyle='#e9cc9f';ctx.fill();
  }
}
function drawDestinations(t){
  const {spread,base}=choiceLayout();
  for(const [place,side] of [['farm',-1],['bakery',1]]){
    const x=w/2+side*spread;
    ctx.save();ctx.translate(x,base);
    art.ellipse(0,2,100,13,'#8eb985');
    const size=hoveredPlace===place?.60:.53;
    ctx.scale(size,size);
    if(place==='farm'){
      art.barn(0,0,false);
      art.duck(-110,-10,-1,t,1,0);
    }else town.bakery(0,0,1,0,t);
    ctx.restore();
  }
}
function paint(){
  const {bx,by,flowerX}=layout;
  const t=reduceMotion?0:clock;
  art.scene(w,h,t);
  if(phase==='home' || phase==='return'){
    approachRoads();
    const floor=washPose().y;
    town.washBay(bx,floor,t);
    if(phase==='return' && phaseTime<.78){
      ctx.save();ctx.translate(bx,floor);
      ctx.beginPath();ctx.roundRect(-171,-204,342,204,[57,57,0,0]);ctx.clip();
      const bottom=-205*Math.min(1,phaseTime/.78);
      ctx.fillStyle='#81a9ac';ctx.fillRect(-171,bottom-205,342,205);
      for(let y=bottom;y>-205;y-=19)art.line([[-171,y],[171,y]],'#547f85',3);
      ctx.restore();
    }
    if(phase==='home')drawDestinations(t);
  }else if(location==='bakery'){
    town.bakery(bx,by,buns,flour,reduceMotion?0:bakerWave);
  }else{
    art.barn(bx,by,false);
    art.flowerBox(flowerX,by-1,bloom,t);
  }
  if(phase==='play'){const f=firePos();art.flame(f.x,f.y,1-wet*.70,t);}
  hose(truckPose());
  if(duck>0 && (phase==='play' || phase==='cleared')){
    const perch=duckPerch();
    art.duck(perch.x,perch.y,duckSide,t,duck,duckLift);
  }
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
