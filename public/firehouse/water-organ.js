// A pentatonic water organ at the station. Released bubbles can be chased and popped.
import { PAINTS as colors } from './truck-paint.js';
export function makeWaterOrgan(c,art,sounds,paint){
  let lastKey=-1,lastHit=-1;
  const names=['Red','Yellow','Green','Blue','Purple'];
  const bubbles=[];
  function keyAt(p,w,h){
    if(!p || p.y<h*.91-44 || p.y>h*.91+40)return -1;
    const index=Math.floor((p.x-w/2+200)/80);
    return index>=0&&index<5?index:-1;
  }
  function update(p,w,h,time,dt,still){
    const key=keyAt(p,w,h);
    if(key!==lastKey && key>=0 && time-lastHit>.08){
      lastHit=time;sounds.pipe(key);paint.select(key);sounds.say(names[key]);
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
    c.save();
    c.beginPath();c.roundRect(w/2-213,y-33,426,73,32);c.fillStyle='#a25933';c.fill();
    c.beginPath();c.roundRect(w/2-213,y-39,426,72,32);c.fillStyle='#fff4c6';c.fill();
    c.beginPath();c.roundRect(w/2-205,y-32,410,58,26);c.fillStyle='#275271';c.fill();
    for(let i=0;i<5;i++){
      const x=w/2+(i-2)*80,height=38-i*2,down=lastKey===i?6:0;
      c.fillStyle=colors[i];c.beginPath();c.roundRect(x-33,y-height+down,66,height+22-down,13);c.fill();
      art.ellipse(x,y-height+6+down,33,12,'#fff0c9');
      art.ellipse(x,y-height+6+down,25,7,colors[i]);
      if(colors[i]===paint.color){
        c.beginPath();c.ellipse(x,y-height+6+down,34,13,0,0,Math.PI*2);
        c.lineWidth=4;c.strokeStyle='#173f65';c.stroke();
        art.ellipse(x,y-height+6+down,10,4,'#fff9c9');
      }
      art.line([[x-23,y-height+24+down],[x-23,y+8]],'#ffffff88',5);
      c.fillStyle=i===1?'#855622':'#fffcea';c.textAlign='center';c.textBaseline='middle';c.font='700 23px Fredoka,system-ui';
      c.fillText('♪',x,y+3+down*.5);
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
