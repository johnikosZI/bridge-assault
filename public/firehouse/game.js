import { jobName, makeJobPicker } from './jobs.js';
import { makeOutdoors } from './outdoors.js';
import { makeArt } from './art.js';
import { makeTownArt } from './town-art.js';
import { makeNeighborhoodArt, NEIGHBORHOOD_TARGETS, NEIGHBORHOOD_FIRES } from './neighborhood-art.js';
import { PLACES, NAMES, openAlbum, mapPlots, roadHalf, makeShiftArt } from './shift.js';
import { FRIENDS, drawFriends, moveFriend, dockPositions } from './friends.js';
import { toyPiece } from './toys.js';
import { makeTruckPaint } from './truck-paint.js';
import { makeWaterOrgan } from './water-organ.js';
import { makeSounds } from './sounds.js';

const canvas=document.getElementById('playmat'), ctx=canvas.getContext('2d');
const art=makeArt(ctx), town=makeTownArt(ctx);
const status=document.getElementById('status'), soundButton=document.getElementById('sound');
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const district=makeNeighborhoodArt(ctx,reduceMotion), shiftArt=makeShiftArt(ctx,art), album=openAlbum(restartAtStation);
const garageButton=document.getElementById('garage'),mapPicture=garageButton.querySelector('img');
const bonusButton=document.getElementById('bonus'),caption=document.getElementById('friend-caption');
const bonusBrush=bonusButton.querySelector('canvas').getContext('2d');
bonusBrush.scale(2,2);
const bonusArt=makeShiftArt(bonusBrush,makeArt(bonusBrush));
const jobDialog=document.getElementById('job-select'),currentJob=document.getElementById('current-job');
const showJobs=makeJobPicker(jobDialog,(place,chosen)=>{
  const atStation=phase==='home',onRoad=phase==='road';
  if(atStation || chosen!==call || phase==='reward' || phase==='friends'){
    const ride=trip;
    startRound(place,chosen);
    if(onRoad)trip=ride;
    else if(!atStation)arrive();
  }
  canvas.focus({preventScroll:true});
});
function chooseJob(place){
  putHoseAway();sounds.drive(null);
  showJobs(place,album.pages[place]);
}
currentJob.addEventListener('click',()=>chooseJob(location));
const parentsButton=document.getElementById('parents'),family=document.getElementById('family');
const resetCode=document.getElementById('reset-code'),resetButton=document.getElementById('reset-album');
function showCount(){document.getElementById('album-count').textContent=album.count()+' of 15 stickers collected.';}
parentsButton.addEventListener('click',()=>{
  putHoseAway();showCount();resetCode.value='';resetButton.disabled=true;
  document.getElementById('reset-error').hidden=true;
  family.showModal();
});
document.getElementById('close-family').addEventListener('click',()=>family.close());
resetCode.addEventListener('input',()=>{resetButton.disabled=resetCode.value.trim().toUpperCase()!=='RESET';});
resetButton.addEventListener('click',()=>{
  if(resetButton.disabled)return;
  if(album.reset())family.close();
  else document.getElementById('reset-error').hidden=false;
});
bonusButton.addEventListener('click',()=>{
  if(phase==='reward'){sounds.wake();startFriends();canvas.focus({preventScroll:true});}
});
let muted=false;
try { muted=localStorage.getItem('splash-ding-muted')==='yes'; } catch {}
const sounds = makeSounds(playing => {
  soundButton.setAttribute('aria-pressed', String(playing));
});
const paintBox=makeTruckPaint(ctx);
const organ=makeWaterOrgan(ctx,art,sounds,paintBox);
const outdoors=makeOutdoors(ctx,art,sounds,reduceMotion);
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
let phase='home',phaseTime=0,fireIndex=0,wet=0,duck=0,duckSide=1,duckLift=0,duckQuackAt=0,bloom=0;
let hoseOrigin=null,pullHit=false;
let owningPointer=null,point=null,pressTime=0,burst=0,spraying=false,prop=null,particleTime=0;
let location='farm', flour=1, buns=0, bakerWave=0, nextPatter=0;
let stationTouch=null, stationReady=false, pressedPlace=null;
const mud=[{x:-81,y:-17},{x:82,y:-17},{x:-23,y:-62}];
const garageTripSeconds=1.45;
const splashes=[];
const sparkleImage=new Image();sparkleImage.src='./sparkle.webp';
let call=0,plots=[],trip=null,friends=null;
const helpSeconds=1.6;
const soaking=new Set();
let focusHelp=0,helps=[0,0,0],returnCelebrate=false,parade=false,missSeconds=0,guideTarget=null;
let startedIn=album.generation;
const allHelped=[1,1,1],unhelped=[0,0,0];
const farmToys=[[-135,-34],[0,-175],[128,-62]],bakeryToys=[[-111,-89],[0,-42],[88,-100]];
const isNewPlace=()=>Object.hasOwn(NEIGHBORHOOD_TARGETS,location);
function toyTargets(){return NEIGHBORHOOD_TARGETS[location] ?? (location==='farm'?farmToys:bakeryToys);}
function announcement(message){status.textContent=message;}
garageButton.addEventListener('click',()=>{
  sounds.wake();
  if(phase==='home'){parade=!parade;sounds.bell();return;}
  if(phase!=='return')beginReturn();
});
const positions=[[-7,-247],[-119,-166],[110,-188]];
function size(){
  const bounds=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(bounds.width*dpr);canvas.height=Math.round(bounds.height*dpr);
  scale=Math.min(bounds.width/550,bounds.height/690);
  w=bounds.width/scale;h=bounds.height/scale;
  ctx.setTransform(scale*dpr,0,0,scale*dpr,0,0);ctx.lineCap='round';ctx.lineJoin='round';
  plots=mapPlots(w,h);
  bonusButton.style.setProperty('--bonus-y',Math.max(112,(h*.575-315)*scale)+'px');
  caption.style.setProperty('--caption-y',(h*.55-136)*scale+'px');
  garageButton.style.setProperty('--board-map-top',Math.min(bounds.height-64,(h*.55+125)*scale)+'px');
  layout={bx:w*.5,by:h*.575,tx:w*.5,ty:h*.858,flowerX:w*.5-141};
  stopInput();splashes.length=0;
}
function fireAnchors(){
  if(location==='farm')return positions;
  if(location==='bakery')return [[-58,-44]];
  return [NEIGHBORHOOD_FIRES[location][call===2?1:0]];
}
function firePos(){
  const anchors=fireAnchors(),[dx,dy]=anchors[(fireIndex+call)%anchors.length];
  return {x:layout.bx+dx,y:layout.by+dy};
}
function duckPerch(){
  return {x:layout.bx+duckSide*Math.min(w*.35,216), y:layout.by-105};
}
function coords(e){const b=canvas.getBoundingClientRect();return {x:(e.clientX-b.left)/scale,y:(e.clientY-b.top)/scale};}
function near(p,x,y,rx,ry){return p && ((p.x-x)/rx)**2+((p.y-y)/ry)**2<=1;}
function stopInput(){hoseOrigin=null;pullHit=false;pressedPlace=null;owningPointer=null;point=null;burst=0;prop=null;if(spraying)sounds.spray(false);spraying=false;}
function canSpray(){
  return ['play','cleared','baked','help','reward'].includes(phase) || (phase==='home' && stationReady && !pressedPlace);
}
function putHoseAway(){
  stopInput();
  sounds.hiss(false);
  particleTime=0;
  splashes.length=0;
}
function updateProp(p) {
  const {by,tx,ty,flowerX}=layout;
  if (!['play','cleared','baked','help','reward'].includes(phase)) {prop=null;return;}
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
// Credit the stroke between reported positions, including a quick sweep and lift on iOS.
function pullAcross(from,to){
  if(!hoseOrigin || !from || Math.hypot(to.x-from.x,to.y-from.y)<1 || Math.hypot(to.x-hoseOrigin.x,to.y-hoseOrigin.y)<35)return;
  const dx=to.x-from.x,dy=to.y-from.y,length=dx*dx+dy*dy;
  function crosses(x,y,rx,ry){
    const u=Math.max(0,Math.min(1,((x-from.x)*dx+(y-from.y)*dy)/length));
    return near({x:from.x+u*dx,y:from.y+u*dy},x,y,rx,ry);
  }
  if(phase==='play'){
    const fire=firePos();
    if(crosses(fire.x,fire.y-37,72,77) || crosses(fire.x,fire.y-98,23,23))pullHit=true;
  }
  if(phase==='baked' && crosses(layout.bx+80,layout.by-100,60,65) && flour>0){
    flour=0;sounds.shine();announcement('The baker waves hello!');
  }
  if(phase==='help'){
    toyTargets().forEach(([dx,dy],i)=>{
      if(helps[i]===1 || soaking.has(i))return;
      const x=layout.bx+dx,y=layout.by+dy;
      if(crosses(x,y,47,50) || (i===focusHelp && crosses(x,y-46,23,23))){
        focusHelp=i;soaking.add(i);waterHelp(i,.52);
      }
    });
  }
}
function washPose(){return {x:w/2,y:h*.76,s:1.43};}
function destinationAt(p){
  return plots.find(tile=>p.y>=tile.top && p.y<=tile.bottom && Math.abs(p.x-tile.x)<=tile.half)?.place;
}
function startRound(place,chosen){
  putHoseAway();sounds.bell();
  startedIn=album.generation;location=place;call=chosen;missSeconds=0;guideTarget=null;phase='road';phaseTime=0;fireIndex=0;wet=0;
  jobStep();
  currentJob.setAttribute('aria-label','Choose level. Current level '+(call+1)+'. '+jobName(place,call));
  trip={position:0,speed:0,splash:[0,0,0],aim:0,dragging:false};
  soaking.clear();focusHelp=0;helps=[0,0,0];friends=null;organ.reset();
  flour=1;buns=0;bakerWave=0;duck=0;duckLift=0;bloom=0;prop=null;
  stationTouch=null;pressedPlace=null;parade=false;paintBox.save();outdoors.reset();
  announcement('On the road to '+NAMES[place]+'. Drive through the puddles or touch the building.');
}
function jobStep(step){
  currentJob.querySelector('small').textContent=(call+1)+' · '+(step||jobName(location,call));
}
function arrive(){
  putHoseAway();phase='play';phaseTime=0;trip=null;
  if(isNewPlace() && call===0)startHelp();
  else{
    if(call>0 || location==='bakery')jobStep('Spray the fire first');
    announcement('The truck is at '+NAMES[location]+'. Spray the fire.');
  }
}
function roadInput(p,dragging=false){
  const half=roadHalf(w);
  if(near(p,w/2+half*.68,h*.36-57,100,89)){arrive();return;}
  const truckX=w/2-half+2*half*trip.position;
  const fraction=Math.max(0,Math.min(1,(p.x-w/2+half)/(2*half)));
  trip.dragging=dragging;
  trip.aim=dragging?Math.max(trip.position,fraction):Math.max(trip.position,near(p,truckX,h*.71-45,74,67)?1:fraction);

}
function updateRoad(dt){
  const old=trip.position,delta=trip.aim-old;
  trip.position+=Math.sign(delta)*Math.min(Math.abs(delta),dt*(trip.dragging?2.5:.55));
  trip.speed=Math.min(1,Math.abs(delta)*12);
  for(let i=0;i<3;i++){
    const at=.21+i*.28;
    trip.splash[i]=Math.max(0,trip.splash[i]-dt*1.4);
    if((old<at && trip.position>=at)||(old>at && trip.position<=at)){
      trip.splash[i]=1;sounds.puddle(i);
    }
  }
  if(trip.position>=.94)arrive();
}
function startHelp(){
  jobStep();phase='help';phaseTime=0;missSeconds=0;guideTarget=null;
  const task={harbor:'Float the boat, clean the lighthouse, and splash the seal.',garden:'Water the three thirsty flowers.',rail:'Wash the windows to meet the passengers.'};
  announcement(call===1?'Wash the three bubble piles.':call===2?'Wash the soot off the three star lanterns.':task[location]);
}
function earnSticker(){
  jobStep();
  const freshSticker=album.award(location,call,startedIn);
  if(freshSticker===null){restartAtStation();return;}
  if(freshSticker && album.count()%5===0)returnCelebrate=true;
  bonusBrush.clearRect(0,0,52,50);
  toyPiece(bonusBrush,location,false,22,29,40,0);
  bonusArt.sticker(41,11,10,call,true);
  bonusButton.querySelector('small').textContent=album.complete()?'15 of 15 stickers':freshSticker?'Sticker earned!':'Call complete!';
  bonusButton.querySelector('strong').textContent=FRIENDS[location].invite;
  phase='reward';phaseTime=0;sounds.shine();
  announcement('Call complete at '+NAMES[location]+'. Choose '+FRIENDS[location].invite+' or Map.');
}
function startFriends(){
  putHoseAway();
  phase='friends';phaseTime=0;
  friends={x:.5,y:.83,docked:[false,false,false],last:-1,age:0,touched:false,finishedAt:null};
  caption.textContent=FRIENDS[location].action;
  announcement(caption.textContent);
}
function updateFriends(active,dt){
  friends.age+=dt;
  if(friends.finishedAt!==null){
    if(friends.age-friends.finishedAt>=1.25)beginReturn();
    return;
  }
  if(active && point){
    friends.touched=true;
    const target=moveFriend(friends,point,w,h,dt);
    if(target>=0 && target!==friends.last){
      friends.docked[target]=true;
      sounds.friend(location,target);
      const dock=dockPositions(w,h)[target];
      droplets(dock.x,dock.y-55,'#fff3b0',8,true);
      if(friends.docked.every(Boolean)){
        friends.finishedAt=friends.age;
        caption.textContent='Everyone is home! Back to the map.';
        announcement(caption.textContent);
      }
    }
    friends.last=target;
  }

}
function updateHelp(dt,boost=0,exploring=false){
  if(!point)return;
  const targets=toyTargets();
  let nearest=-1,dist=Infinity;
  for(let i=0;i<targets.length;i++){
    if(helps[i]===1)continue;
    const [x,y]=targets[i];
    let d=Math.hypot(point.x-layout.bx-x,point.y-layout.by-y);
    if(i===focusHelp && near(point,layout.bx+x,layout.by+y-46,25,25))d=0;
    if(d<dist){dist=d;nearest=i;}
  }
  if(nearest<0)return;
  if(dist>84){
    if(exploring){missSeconds=0;guideTarget=null;return;}
    missSeconds+=dt;
    if(missSeconds<6)return;
    const [x,y]=targets[nearest];guideTarget={x:layout.bx+x,y:layout.by+y};
  }else{missSeconds=0;guideTarget=null;}
  focusHelp=nearest;
  if(!soaking.has(nearest))waterHelp(nearest,dt/helpSeconds+boost);
}
function waterHelp(i,amount){
  helps[i]=Math.min(1,helps[i]+amount);
  if(helps[i]<1)return;
  const [x,y]=toyTargets()[i];
  sounds.friend(location,i);droplets(layout.bx+x,layout.by+y-43,'#ffdc79',12,true);
  soaking.delete(i);missSeconds=0;guideTarget=null;
  focusHelp=helps.findIndex(n=>n<1);
  if(focusHelp===-1)earnSticker();
}
function beginReturn(){
  putHoseAway();phase='return';phaseTime=0;trip=null;guideTarget=null;missSeconds=0;
  for(const spot of mud)spot.remaining=1;
  sounds.garage();
}
function restartAtStation(){
  putHoseAway();sounds.drive(null);soaking.clear();friends=null;trip=null;
  returnCelebrate=false;guideTarget=null;organ.reset();park();
  if(jobDialog.open)jobDialog.close();
  if(family.open){showCount();resetCode.value='';resetButton.disabled=true;}
}
function park(){
  for(const spot of mud)spot.remaining=1;
  outdoors.reset();phase='home';phaseTime=0;stationTouch=owningPointer!==null?point:null;stationReady=false;
  pressedPlace=null;
  parade=returnCelebrate;returnCelebrate=false;
  announcement(parade?(album.complete()?'The whole neighborhood is here for the parade!':'Back at the station for the neighborhood parade!'):'At the fire station. Touch a building to visit or wash the truck.');
}
function down(e){
  if(phase==='return' || (e.pointerType==='mouse' && e.button!==0))return;
  const p=coords(e),edge=Math.min(p.x,w-p.x,p.y,h-p.y)*scale;
  // A hand holding the bezel must not take over from the finger playing in the scene.
  if(e.pointerType==='touch' && edge<20 && (owningPointer!==null || Math.max(e.width,e.height)>30))return;
  if(e.pointerType==='touch' && Math.min(e.width,e.height)>68)return;
  e.preventDefault();sounds.wake();
  if(phase==='home'){
    if(owningPointer!==null)return;
    stationReady=true;stationTouch=p;pressedPlace=destinationAt(p);
  }else if(phase==='road'){
    roadInput(p);
    if(phase!=='road')return;
  }
  const truck=truckPose();
  hoseOrigin=['play','help','baked'].includes(phase) && near(p,truck.x,truck.y-63*truck.s,155*truck.s,95*truck.s)?p:null;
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
  if(phase==='home' && stationTouch && Math.hypot(p.x-stationTouch.x,p.y-stationTouch.y)*scale>12){
    stationReady=true;pressedPlace=null;
  }
  if(phase==='home' && stationReady && point){
    const travel=Math.hypot(p.x-point.x,p.y-point.y);
    rinseMud(point,p,Math.min(.65,travel/180));
  }
  if(phase==='road'){
    roadInput(p,true);
    if(phase!=='road')return;
  }
  pullAcross(point,p);aim(p);
});
canvas.addEventListener('pointerup',e=>{
  sounds.wake();
  if(e.pointerId!==owningPointer)return;
  const end=coords(e);
  pullAcross(point,end);
  if(hoseOrigin)aim(end);
  if(phase==='home' && stationReady){
    const p=end;
    if(pressedPlace && destinationAt(p)===pressedPlace && Math.hypot(p.x-stationTouch.x,p.y-stationTouch.y)*scale<=12)chooseJob(pressedPlace);
    pressedPlace=null;
  }
  if(phase==='help' && clock-pressTime<.24)updateHelp(0,.14);
  paintBox.save();
  owningPointer=null;
  burst=hoseOrigin ? .95 : (clock-pressTime<.24 ? .78 : .14);
  hoseOrigin=null;
});
for(const event of ['pointercancel','lostpointercapture']){
  canvas.addEventListener(event,e=>{if(e.pointerId===owningPointer)stopInput();});
}
canvas.addEventListener('keydown',e=>{
  if(phase==='return')return;
  if(phase==='home' && /^[1-5]$/.test(e.key)){sounds.wake();chooseJob(PLACES[Number(e.key)-1]);return;}
  if(!['Enter',' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();sounds.wake();
  if(phase==='reward' && (e.key==='Enter'||e.key===' ')){startFriends();return;}
  if(phase==='road'){arrive();return;}
  if(phase==='baked'){
    aim({x:layout.bx+80,y:layout.by-100});burst=.85;return;
  }
  if(phase==='friends'){
    const next=friends.docked.indexOf(false);
    const target=dockPositions(w,h)[next<0?(friends.last+1)%3:next];
    aim(target);burst=.8;return;
  }
  if(phase==='help'){
    const [x,y]=toyTargets()[helps.findIndex(n=>n<1)];
    aim({x:layout.bx+x,y:layout.by+y});burst=.85;return;
  }
  if(phase==='home'){
    if(e.key==='ArrowLeft')chooseJob('farm');
    else if(e.key==='ArrowRight')chooseJob('bakery');
    else if(e.key==='Enter')chooseJob(location==='farm'?'bakery':'farm');
    else if(e.key===' '){
      const spot=mud.find(s=>s.remaining>0);
      if(!spot)chooseJob(location==='farm'?'bakery':'farm');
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
  if(!active || !stationReady)return;
  const truck=washPose();
  const local={x:(point.x-truck.x)/truck.s,y:(point.y-truck.y)/truck.s};
  if(near(point,truck.x,truck.y-250,40,38)){
    if(paintBox.color){sounds.puddle(0);droplets(truck.x,truck.y-275,'#72cbd5',9);}
    paintBox.rinse();
    return;
  }
  if(!near(local,0,-58,158,92))return;
  paintBox.coat(local.x,local.y);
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
  const hoseActive=active && canSpray();
  if(hoseActive!==spraying){sounds.spray(hoseActive);spraying=hoseActive;}
  const target=firePos();
  const outside=['home','play','help','reward','cleared','baked'].includes(phase);
  let ground=false;
  if(outside && active && point.y>layout.by+15){
    const truck=truckPose();
    ground=!near(point,truck.x,truck.y-59*truck.s,153*truck.s,87*truck.s);
    if(phase==='home' && ((Math.abs(point.x-w/2)<225 && point.y>truck.y-290 && point.y<truck.y+18) || organ.keyAt(point,w,h)>=0))ground=false;
  }
  const exploring=outdoors.update(outside && active?point:null,ground,w,h,clock,dt);
  let onFire=false;
  if(phase==='play' && active){
    const direct=near(point,target.x,target.y-37,83,90) || near(point,target.x,target.y-98,25,25);
    missSeconds=direct || exploring?0:missSeconds+dt;
    guideTarget=missSeconds>=7?{x:target.x,y:target.y-37}:null;
    onFire=direct || guideTarget!==null;
  }
  sounds.hiss(onFire);
  if(phase==='home'){organ.update(active && stationReady?point:null,w,h,clock,dt,reduceMotion);updateWash(dt,active);}
  if(phase==='road')updateRoad(dt);
  if(phase==='help'){
    for(const i of soaking)waterHelp(i,dt/helpSeconds);
    if(phase==='help' && active)updateHelp(dt,0,exploring);
  }
  if(phase==='friends')updateFriends(active,dt);

  if(phase==='play' && (onFire || pullHit)){
    const f=target;
    if(pullHit)wet=1;
    pullHit=false;
    wet=Math.min(1,wet+dt/.99);
    if(wet>=1){
      guideTarget=null;missSeconds=0;droplets(f.x,f.y-30,'#fff6db',14,true);phase='cleared';phaseTime=0;
      status.textContent='Fire out!';
      if(location==='farm')sounds.clear();
      if(location==='bakery' && call===0){
        phase='baked';jobStep('Wash the window');sounds.oven();
        status.textContent='The buns are ready! Splash the floury window.';
      }else if(location==='farm' && fireIndex===0){
        duckSide=point.x<layout.bx?1:-1;
        duck=.01;duckQuackAt=clock+.95;
      }
    }
  }
  if(location==='bakery' && (phase==='play' || phase==='baked')){
    if(active && flour>0 && near(point,layout.bx+80,layout.by-108,69,78)){
      flour=Math.max(0,flour-dt*1.4);
      if(flour===0){sounds.shine();status.textContent='The baker waves hello!';}
    }
    if(flour===0)bakerWave+=dt;
    if(phase==='baked'){
      buns=Math.min(1,buns+dt*1.6);
      if(flour===0 && bakerWave>1.2 && buns===1 && phaseTime>1.2)earnSticker();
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
  if(phase==='cleared' && phaseTime>(location==='farm' && fireIndex===0?2:1.1)){
    phaseTime=0;
    if(fireIndex+1<fireAnchors().length){fireIndex++;phase='play';wet=0;}
    else if(location==='farm' && call===0)earnSticker();
    else startHelp();
  } else if(phase==='return' && phaseTime>=garageTripSeconds){
    park();
  }
  const driveTime=phase==='return'?phaseTime/garageTripSeconds:phase==='road' && trip.speed>.02?trip.position:null;
  sounds.drive(driveTime);
  if(spraying && point){particleTime+=dt;if(particleTime>.055){particleTime=0;droplets(point.x,point.y-12,phase==='help'?'#24899e':'#d8f9ed',2);}}
  for(let i=splashes.length-1;i>=0;i--){const p=splashes[i];p.age+=dt;if(p.age>p.life){splashes.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*(p.steam?-6:240);}
}
function truckPose(){
  const {tx,ty}=layout, wash=washPose();
  if(phase==='home')return wash;
  let progress=0;
  if(phase==='return')progress=Math.min(1,phaseTime/garageTripSeconds);
  const k=progress*progress*(3-2*progress);
  return {x:tx+Math.sin(k*Math.PI)*68,y:ty+(wash.y-ty)*k,s:1.09+(wash.s-1.09)*k};
}
function hose(truck){
  const washing=phase==='home';
  const ox=washing?w/2-206:truck.x-13*truck.s,oy=washing?truck.y-27:truck.y-119*truck.s;
  const angle=point && canSpray()?Math.atan2(point.y-oy,point.x-ox):-1.4;
  art.truck(truck.x,truck.y,truck.s,washing?-1.3:angle,phase==='return'?Math.sin(clock*24)*1.5:0);
  paintBox.draw(truck.x,truck.y,truck.s);
  if(washing || phase==='return')town.mud(truck.x,truck.y,truck.s,mud,reduceMotion?0:clock);
  if(washing){
    art.line([[ox-12,oy+32],[ox-14,oy+15],[ox,oy]],'#376f79',13);
    art.ellipse(ox,oy,11,9,paintBox.color||'#edbb62');
  }
  if(!point || !spraying || !canSpray())return;
  const sx=washing?ox:ox+Math.cos(angle)*29*truck.s,sy=washing?oy:oy+Math.sin(angle)*29*truck.s;
  if(hoseOrigin && Math.hypot(point.x-hoseOrigin.x,point.y-hoseOrigin.y)>18){
    const slack=Math.min(65,Math.hypot(point.x-sx,point.y-sy)*.2);
    const midX=(sx+point.x)/2+slack, midY=(sy+point.y)/2+slack;
    for(const [width,color] of [[13,'#805b43'],[9,'#efb95e'],[2,'#ffe4a4']]){
      ctx.beginPath();ctx.moveTo(sx,sy);ctx.quadraticCurveTo(midX,midY,point.x,point.y);
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    art.ellipse(point.x,point.y-7,10,8,'#568789');
    for(let i=0;i<3;i++){
      const reach=24+Math.sin(clock*9+i)*4;
      art.line([[point.x,point.y-12],[point.x+(i-1)*11,point.y-reach]],phase==='help'?'#329bb3':'#d9faf7',4);
    }
    return;
  }
  const mx=(sx+point.x)/2,my=(sy+point.y)/2-Math.min(48,Math.abs(point.y-sy)*.1);
  for(const [width,col] of [[12,'#58b3c8'],[7,washing && paintBox.color?paintBox.color:'#a7eced'],[2,'#eafbfa']]){
    ctx.beginPath();ctx.moveTo(sx,sy);ctx.quadraticCurveTo(mx,my,point.x,point.y);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();
  }
  if(guideTarget){
    ctx.save();ctx.setLineDash([6,10]);ctx.lineDashOffset=-clock*35;
    art.line([[point.x,point.y],[guideTarget.x,guideTarget.y]],'#cefcff',6);
    ctx.restore();
  }
  art.ellipse(point.x,point.y,12,6,'#bcefeb');
  for(let i=0;i<4;i++){const a=-2.65+i*.65;const d=15+Math.sin(clock*18+i)*3;
    art.ellipse(point.x+Math.cos(a)*d,point.y+Math.sin(a)*d,3,5,'#e0faf2');}
}
// The five little landmarks are picture buttons. Paint each picture once per discovery.
const postcards=new Map();
function miniature(place,x,y,scale){
  const discovered=album.pages[place]!==0;
  let card=postcards.get(place);
  if(!card || card.discovered!==discovered){
    const image=document.createElement('canvas');
    image.width=450;image.height=345;
    const brush=image.getContext('2d');
    brush.translate(225,315);brush.lineCap='round';brush.lineJoin='round';
    if(place==='farm'){
      const farm=makeArt(brush);
      farm.barn(0,0,false);farm.duck(-110,-10,-1,0,1,0);
    }else if(place==='bakery')makeTownArt(brush).bakery(0,0,1,0,1);
    else makeNeighborhoodArt(brush,true)(place,0,0,discovered?allHelped:unhelped,0);
    card={image,discovered};postcards.set(place,card);
  }
  ctx.drawImage(card.image,x-225*scale,y-315*scale,450*scale,345*scale);
}
function approachRoads(){
  const base=plots.at(-1).bottom+29;
  ctx.fillStyle='#accb93';ctx.beginPath();ctx.moveTo(0,base-17);
  ctx.bezierCurveTo(w*.25,base-45,w*.65,base-26,w,base-38);
  ctx.lineTo(w,h*.61);ctx.lineTo(0,h*.61);ctx.fill();
  for(const tile of plots){
    ctx.beginPath();ctx.moveTo(tile.x-7,tile.y);ctx.lineTo(tile.x+7,tile.y);
    ctx.bezierCurveTo(tile.x+20,tile.y+50,w/2+35,h*.48,w/2+34,h*.59);
    ctx.lineTo(w/2-34,h*.59);
    ctx.bezierCurveTo(w/2-28,h*.48,tile.x-12,tile.y+50,tile.x-7,tile.y);
    ctx.fillStyle='#e9cc9f';ctx.fill();
  }
}
function drawDestinations(){
  if(mapPicture.complete && mapPicture.naturalWidth)ctx.drawImage(mapPicture,w/2-26,plots[0].top-38,52,34);
  for(const tile of plots){
    const {place,x,y}=tile;
    ctx.beginPath();ctx.roundRect(x-tile.half,tile.top,tile.half*2,tile.bottom-tile.top,14);
    ctx.fillStyle=pressedPlace===place?'#fff0b4':'#f5ecd1';ctx.fill();
    ctx.strokeStyle='#879f89';ctx.lineWidth=2;ctx.stroke();
    art.ellipse(x,y,tile.half*.83,9,'#90b683');
    miniature(place,x,y,tile.scale*(pressedPlace===place?1.06:1));
    for(let i=0;i<3;i++)shiftArt.sticker(x+(i-1)*18,y+11,7,i,album.pages[place]&(1<<i));
  }
}
function lessonProps(t){
  for(const [i,[dx,dy]] of toyTargets().entries()){
    const x=layout.bx+dx,y=layout.by+dy;
    if(call===1)shiftArt.foam(x,y,1-helps[i],t);
    if(call===2)shiftArt.lantern(x,y,helps[i],t);
  }
  if(phase==='help' && focusHelp>=0){
    const [dx,dy]=toyTargets()[focusHelp];
    shiftArt.waterCue(layout.bx+dx,layout.by+dy,helps[focusHelp],t);
  }
}
function paint(){
  const {bx,by,flowerX}=layout;
  const t=reduceMotion?0:clock;
  art.scene(w,h,t);
  if(phase!=='home' && phase!=='return')shiftArt.sky(w,h,call,t);
  currentJob.hidden=phase==='home' || phase==='return';
  bonusButton.hidden=phase!=='reward';
  caption.hidden=phase!=='friends';
  parentsButton.hidden=phase!=='home';
  garageButton.classList.toggle('parade-bell',phase==='home');
  garageButton.hidden=phase==='home' && !album.complete();
  garageButton.classList.toggle('board-map',phase==='friends');
  garageButton.classList.toggle('next-place',['reward','friends'].includes(phase));
  const label=phase==='home'?'Ring the parade bell':'Choose a place on the map';
  if(garageButton.getAttribute('aria-label')!==label)garageButton.setAttribute('aria-label',label);
  if(phase==='road'){
    shiftArt.road(w,h,trip,(x,y,s)=>miniature(location,x,y,s),paintBox,t);
    art.finish(w,h);return;
  }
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
    if(phase==='home')drawDestinations();
  }else if(isNewPlace()){
    district(location,bx,by,call>0?allHelped:helps,t);
  }else if(location==='bakery'){
    town.bakery(bx,by,buns,flour,reduceMotion?0:bakerWave);
  }else{
    art.barn(bx,by,false);
    art.flowerBox(flowerX,by-1,bloom,t);
  }
  if(!['return','friends'].includes(phase))outdoors.draw(w,h);
  if(phase==='help' || (phase==='reward' && call>0))lessonProps(t);
  if(phase==='baked' && flour>0)shiftArt.waterCue(bx+80,by-100,1-flour,t);
  if(phase==='play'){const f=firePos();art.flame(f.x,f.y,1-wet*.55,t);shiftArt.waterCue(f.x,f.y-52,wet,t);}
  if(phase==='friends')drawFriends(ctx,art,location,w,h,friends,t);
  if(phase!=='friends')hose(truckPose());
  if(phase==='home')organ.draw(w,h);
  if(phase==='home' && parade){
    shiftArt.bunting(w,h,t);
    const width=Math.min(w*.85,640),y=h*.83;
    for(let i=0;i<PLACES.length;i++){
      const x=bx-width/2+((i+.5)*width/5+t*24)%width;
      toyPiece(ctx,PLACES[i],false,x,y+Math.sin(t*3+i)*4,45,t);
    }
  }
  if(duck>0 && (phase==='play' || phase==='cleared')){
    const perch=duckPerch();
    art.duck(perch.x,perch.y,duckSide,t,duck,duckLift);
  }
  for(const p of splashes){
    ctx.globalAlpha=1-p.age/p.life;
    // Celebration bursts twinkle as gold sparkles (Kenney Particle Pack, CC0); water stays as drops.
    if(p.steam && sparkleImage.complete && sparkleImage.naturalWidth){
      const size=p.r*(3.2+p.age*2);
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.vx*.004+p.age*2.4);
      ctx.drawImage(sparkleImage,-size/2,-size/2,size,size);ctx.restore();
    }else art.ellipse(p.x,p.y,p.r*(p.steam?1+p.age:1),p.r,p.color);
  }
  ctx.globalAlpha=1;art.finish(w,h);
}
function loop(now){const dt=last?Math.min(.06,(now-last)/1000):0;last=now;if(!jobDialog.open)update(dt);paint();frame=requestAnimationFrame(loop);}
new ResizeObserver(size).observe(canvas);
size();
park();
if(window.location.pathname.endsWith('/levels.html')){
  const place=new URLSearchParams(window.location.search).get('place');
  if(PLACES.includes(place))chooseJob(place);
}
frame=requestAnimationFrame(loop);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){paintBox.save();cancelAnimationFrame(frame);stopInput();sounds.sleep();}
  else{last=0;frame=requestAnimationFrame(loop);}
});
if('serviceWorker' in navigator){
  window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>{});});
}

window.addEventListener('pagehide',()=>paintBox.save());
