// A pentatonic water organ at the station. Released bubbles can be chased and popped.
import { PAINTS as colors } from './truck-paint.js';
export function makeWaterOrgan(c,art,sounds,paint){
  let lastKey=-1,lastHit=-1;
  const bubbles=[];
  function keyAt(p,w,h){
    if(!p || p.y<h*.91-44 || p.y>h*.91+40)return -1;
    const index=Math.floor((p.x-w/2+200)/80);
    return index>=0&&index<5?index:-1;
  }
  function update(p,w,h,time,dt,still){
    const key=keyAt(p,w,h);
    if(key!==lastKey && key>=0 && time-lastHit>.08){
      lastHit=time;sounds.pipe(key);paint.select(key);
      const x=w/2+(key-2)*80;
      for(let i=0;i<3;i++)bubbles.push({x:x+(i-1)*14,y:h*.91-28,vx:(i-1)*17,r:11+i*3,age:0,key});
      if(bubbles.length>44)bubbles.splice(0,bubbles.length-44);
    }
    lastKey=key;
    for(let i=bubbles.length-1;i>=0;i--){
      const b=bubbles[i];b.age+=dt;
      b.y-=dt*(still?33:58);b.x+=dt*b.vx;
      const popped=p && b.age>.28 && Math.hypot(p.x-b.x,p.y-b.y)<b.r+25;
      if(popped || b.age>3.8){
        bubbles.splice(i,1);
        if(popped && time-lastHit>.09){sounds.pop(b.key);lastHit=time;}
      }
    }
  }
  function draw(w,h){
    const y=h*.91;
    c.save();c.beginPath();c.roundRect(w/2-206,y+2,412,30,15);c.fillStyle='#866a53';c.fill();
    for(let i=0;i<5;i++){
      const x=w/2+(i-2)*80,height=33-i*3,down=lastKey===i?6:0;
      c.fillStyle=colors[i];c.beginPath();c.roundRect(x-29,y-height+down,58,height+21-down,13);c.fill();
      art.ellipse(x,y-height+6+down,29,10,'#fff0c9');
      art.ellipse(x,y-height+6+down,20,5,colors[i]);
      if(colors[i]===paint.color){
        c.beginPath();c.ellipse(x,y-height+6+down,32,12,0,0,Math.PI*2);
        c.lineWidth=4;c.strokeStyle='#355f65';c.stroke();
        art.ellipse(x,y-height+6+down,10,4,'#fff9c9');
      }
      art.line([[x-17,y-height+21+down],[x-17,y+9]],'#fff0ce',3);
    }
    for(const b of bubbles){
      art.ellipse(b.x,b.y,b.r,b.r,'rgba(207,245,236,.68)');
      c.beginPath();c.arc(b.x,b.y,b.r,0,Math.PI*2);c.strokeStyle=colors[b.key];c.lineWidth=2;c.stroke();
      art.ellipse(b.x-b.r*.32,b.y-b.r*.38,3,2,'#ffffff');
    }
    c.restore();
  }
  return {update,draw,keyAt,reset(){lastKey=-1;bubbles.length=0;}};
}
