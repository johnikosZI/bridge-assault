import {puppy} from './pip.js';

export const countNames=['one','two','three'];
export const colorNames=['Red','Yellow','Blue'];
export const shapeNames=['Circle','Triangle','Star'];
const colors=['#fc393a','#ffcf1c','#238bf4'];
const ink='#214662';

// Keep the request stable if a child tries a different object first.
export function newLesson(call,random=Math.random){
  const order=[0,1,2];
  for(let i=2;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [order[i],order[j]]=[order[j],order[i]];
  }
  const names=call===1?colorNames:shapeNames;
  const first=Math.floor(random()*3);
  const remaining=new Set([first,(first+1)%3,(first+2)%3]);
  const model=()=>call && remaining.size?remaining.values().next().value:-1;
  const next=()=>order.indexOf(model());
  return {
    order,
    model,next,
    prompt:()=>model()<0?null:'find'+names[model()],
    solve(index){
      const matched=index===next();
      if(!remaining.delete(order[index]))return null;
      return {word:call?names[order[index]]:countNames[2-remaining.size],matched};
    }
  };
}

function shape(c,kind,r,fill,edge,width){
  c.beginPath();
  if(kind===0)c.arc(0,0,r*.89,0,Math.PI*2);
  else if(kind===1){c.moveTo(0,-r);c.lineTo(r*.98,r*.76);c.lineTo(-r*.98,r*.76);}
  else for(let i=0;i<10;i++){
    const a=i*Math.PI/5-Math.PI*.5,d=r*(i%2?.51:1);
    c.lineTo(Math.cos(a)*d,Math.sin(a)*d);
  }
  c.closePath();c.fillStyle=fill;c.fill();
  c.strokeStyle=edge;c.lineWidth=width;c.stroke();
}
function bubble(c,x,y,r,kind){
  const g=c.createRadialGradient(x-r*.38,y-r*.44,r*.12,x,y,r);
  g.addColorStop(0,'#fff8df');g.addColorStop(.36,colors[kind]+'aa');g.addColorStop(.93,colors[kind]);
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle='#fff';c.fill();
  c.fillStyle=g;c.fill();c.strokeStyle='#fffcdb';c.lineWidth=2.6;c.stroke();
  c.beginPath();c.arc(x-r*.3,y-r*.35,r*.19,0,Math.PI*2);c.fillStyle='white';c.fill();
}
export function foam(c,x,y,left,t,kind=2){
  if(left<=0)return;
  c.save();c.translate(x,y);c.scale(.35+.65*left,.35+.65*left);
  c.globalAlpha=Math.min(1,left*3);
  for(const [i,[dx,dy,r]] of [[-23,5,21],[19,-5,22],[-9,-12,24],[11,14,19],[-12,16,14],[30,-29,8]].entries()){
    bubble(c,dx,dy+Math.sin(t*3+i)*2,r,kind);
  }
  c.restore();
}
export function lantern(c,x,y,progress,t,kind=2){
  c.save();c.translate(x,y);c.lineJoin='round';
  c.beginPath();c.arc(0,-21,15,Math.PI,Math.PI*2);c.lineWidth=5;c.strokeStyle=ink;c.stroke();
  if(progress>0){
    const glow=c.createRadialGradient(0,0,3,0,0,70);
    glow.addColorStop(0,'rgba(255,235,103,'+progress+')');glow.addColorStop(1,'#ffd55500');
    c.fillStyle=glow;c.fillRect(-70,-70,140,140);
  }
  c.beginPath();c.roundRect(-32,-27,64,57,17);
  c.fillStyle=progress===1?'#ffb623':'#355777';c.fill();
  c.lineWidth=3;c.strokeStyle=ink;c.stroke();
  for(const y of [-32,26]){
    c.beginPath();c.roundRect(-28,y,56,9,4.5);c.fillStyle='#f6ab33';c.fill();c.stroke();
  }
  shape(c,kind,23,progress===1?'#fffbd4':'#b3d4ed',progress===1?'#ffec71':'white',3);
  if(progress<1){
    c.fillStyle='#222c46';c.globalAlpha=1-progress;
    for(let i=0;i<5;i++){
      c.beginPath();c.arc((i%2?1:-1)*(24-i),i*7-14,3+i%2,0,Math.PI*2);c.fill();
    }
  }
  c.restore();
}

// The picture is also a large replay button. It shows the requested item before
// a water drop points it out, giving a child time to make their own match.
export function drawCoach(c,t,talking,count,call,model){
  c.save();c.scale(2,2);c.clearRect(0,0,224,96);
  c.lineWidth=4;c.strokeStyle=ink;c.lineJoin='round';
  c.beginPath();c.roundRect(7,14,212,71,35);c.fillStyle='#fff9e0';c.fill();c.stroke();
  puppy(c,46,49,.8,t,talking);
  if(count===null){
    // Water links Pip's instruction with the matching marker on the playmat.
    for(let i=0;i<3;i++){
      c.save();c.translate(110+i*39,49);c.scale(.77,.77);
      c.beginPath();c.moveTo(0,-25);c.bezierCurveTo(-6,-12,-19,-6,-16,8);
      c.bezierCurveTo(-13,27,17,26,17,5);c.quadraticCurveTo(17,-4,0,-25);
      c.fillStyle='#41bcfc';c.fill();c.strokeStyle='#176397';c.stroke();
      c.beginPath();c.arc(-6,5,4,0,Math.PI*2);c.fillStyle='white';c.fill();c.restore();
    }
  }else if(model>=0){
    c.translate(114,49);
    if(call===1)bubble(c,0,0,25,model);
    else shape(c,model,24,'#ffbf1e','#b5651d',3);
    c.font='700 18px Fredoka,system-ui';c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;
    c.fillText((call===1?colorNames:shapeNames)[model],176-114,0,67);
  }else for(let j=0;j<3;j++){
    const x=108+j*41,done=j<count;
    c.beginPath();c.arc(x,49,18,0,Math.PI*2);c.fillStyle=done?'#ffcc32':'#cce8e6';c.fill();
    c.font='700 26px Fredoka,system-ui';c.fillStyle=done?'#76441b':'#40707e';
    c.textAlign='center';c.textBaseline='middle';c.fillText(j+1,x,49);
  }
  c.restore();
}

// A completed object gets its own short-lived number, even if three taps
// land close together. The number follows the object through a resize.
export function drawCount(c,x,y,number,age,still){
  const progress=Math.min(1,age/1.1);
  if(progress>=1)return;
  c.save();c.translate(x,Math.max(34,y-47-(still?0:progress*44)));
  c.globalAlpha=Math.min(1,(1-progress)*4);
  const s=still?1:Math.min(1,progress*10)*(.96+.15*Math.sin(Math.min(1,progress*3)*Math.PI));
  c.scale(s,s);
  c.beginPath();c.arc(0,0,28,0,Math.PI*2);c.fillStyle='#ffcc28';c.fill();
  c.lineWidth=4;c.strokeStyle='#fffbe3';c.stroke();
  c.font='700 39px Fredoka,system-ui';c.fillStyle='#73421b';
  c.textBaseline='middle';c.textAlign='center';c.fillText(number,0,-1);
  c.restore();
}
