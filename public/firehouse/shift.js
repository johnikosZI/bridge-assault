// Each landmark has three illustrated calls. The three bits are its earned stickers.
export const PLACES = ['farm','bakery','harbor','garden','rail'];
export const NAMES = { farm:'Clover Farm', bakery:'the bakery', harbor:'the harbor', garden:'the greenhouse', rail:'the railway' };
const key='splash-ding-neighborhood-v1';

export function openAlbum(onReset){
  const pages=Object.fromEntries(PLACES.map(place=>[place,0]));
  let generation='';
  const nextReplay={};
  function refresh(){
    try{
      const saved=JSON.parse(localStorage.getItem(key));
      if(!saved)return false;
      const savedGeneration=typeof saved.generation==='string'?saved.generation:'';
      const changed=savedGeneration!==generation;
      generation=savedGeneration;
      for(const place of PLACES){
        if(changed){pages[place]=0;delete nextReplay[place];}
        const mask=saved?.[place];
        if(Number.isInteger(mask) && mask>=0 && mask<=7)pages[place]|=mask;
      }
      return changed;
    }catch{return false;}
  }
  refresh();
  window.addEventListener('storage',e=>{if(e.key===key && refresh())onReset();});
  function reset(){
    const empty=Object.fromEntries(PLACES.map(place=>[place,0]));
    try{
      localStorage.setItem(key,JSON.stringify({...empty,generation:crypto.getRandomValues(new Uint32Array(4)).join('-')}));
    }catch{return false;}
    refresh();
    onReset();
    return true;
  }
  function next(place){
    for(let call=0;call<3;call++)if(!(pages[place] & (1<<call)))return call;
    return nextReplay[place]??0;
  }
  function award(place,call,startedIn){
    refresh();
    if(startedIn!==generation)return null;
    const mask=1<<call, fresh=!(pages[place]&mask);
    pages[place]|=mask;
    if(pages[place]===7)nextReplay[place]=(call+1)%3;
    if(fresh){
      try {localStorage.setItem(key,JSON.stringify(generation?{...pages,generation}:pages));} catch {}
    }
    return fresh;
  }
  const count=()=>PLACES.reduce((n,p)=>n+(pages[p]&1)+((pages[p]>>1)&1)+((pages[p]>>2)&1),0);
  return {pages,next,award,count,reset,get generation(){return generation;},complete:()=>PLACES.every(p=>pages[p]===7)};
}

// Keep the station compact, with extra finger room on tall phone screens.
export function mapPlots(w,h){
  const columns=w<=580 && h>w*1.35?3:5;
  const stride=columns===3?120:Math.min((w-20)/5,113);
  const half=stride*.46,height=columns===3?82:Math.min(79,stride*.78);
  return PLACES.map((place,i)=>{
    const row=Math.floor(i/columns),count=Math.min(columns,5-row*columns);
    const top=h*.16+53+row*(height+6);
    return {place,x:w/2+(i%columns-(count-1)/2)*stride,y:top+height-17,top,bottom:top+height,half,
      scale:Math.min((half*2-12)/410,(height-24)/302)};
  });
}

export function roadHalf(w){return Math.min(w*.37,355,w/2-105);}
const colors=['#f3be57','#88cbd1','#a89bdb'];
const ink='#476466';
export function makeShiftArt(c,art){
  function stroke(points,color,width){art.line(points,color,width);}
  function oval(x,y,rx,ry,color){art.ellipse(x,y,rx,ry,color);}
  function star(x,y,size,color){
    c.beginPath();
    for(let i=0;i<10;i++){
      const r=i%2?size*.44:size,a=i*Math.PI/5-Math.PI/2;
      if(i)c.lineTo(x+r*Math.cos(a),y+r*Math.sin(a));else c.moveTo(x,y-r);
    }
    c.closePath();c.fillStyle=color;c.fill();
  }
  function sticker(x,y,r,call,earned){
    oval(x,y+1,r+1,r+1,earned?'#9c8059':'#a4b2a2');
    oval(x,y,r,r,earned?colors[call]:'#dae0c9');
    if(!earned){oval(x,y,r*.32,r*.32,'#bbc8b3');return;}
    if(call===0){
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        stroke([[x+Math.cos(a)*r*.47,y+Math.sin(a)*r*.47],[x+Math.cos(a)*r*.69,y+Math.sin(a)*r*.69]],'#fff4be',r*.1);
      }
      oval(x,y,r*.36,r*.36,'#fff6cd');
    }else if(call===1){
      for(let i=0;i<3;i++){const dx=(i-1)*r*.38,dy=i===1?-r*.23:r*.2;
        oval(x+dx,y+dy,r*.26,r*.26,'#f1ffff');oval(x+dx,y+dy,r*.16,r*.16,'#81c6dc');}
    }else star(x,y,r*.7,'#fff1b5');
  }
  function sky(w,h,call,t){
    if(!call)return;
    c.fillStyle=call===2?'rgba(45,59,119,.37)':'rgba(107,150,172,.14)';
    c.fillRect(0,0,w,h);
    if(call===2){
      oval(w*.78,h*.12,26,26,'#fff0ac');
      for(let i=0;i<19;i++)star(w*((i*59+11)%101)/101,h*((i*17)%35)/100,2.7+(i%3),'#fff2c3');
    }else{
      for(let i=0;i<32;i++){
        const x=w*((i*43+7)%101)/101,y=(i*79+t*80)%(h*.52);
        stroke([[x,y],[x-2,y+7]],'#b4d9df',2);
      }
    }
  }
  function foam(x,y,left,t){
    if(left<=0)return;
    c.save();c.translate(x,y);c.scale(.35+.65*left,.35+.65*left);
    c.globalAlpha= Math.min(1,left*3);
    for(let i=0;i<8;i++){
      const a=i*2.4,rx=22+i%3*4,dx=Math.cos(a)*24,dy=Math.sin(a)*15;
      oval(dx,dy,rx,rx*.88,'#85c4d0');oval(dx,dy-3,rx-2,rx*.88-2,'#e4f6ec');
      oval(dx-6,dy-9+Math.sin(t+i),5,3,'#ffffff');
    }
    c.restore();
  }
  function lantern(x,y,progress,t){
    c.save();c.translate(x,y);
    if(progress===1){
      const glow=c.createRadialGradient(0,-15,1,0,-15,62);
      glow.addColorStop(0,'rgba(255,229,121,'+(.62*progress)+')');glow.addColorStop(1,'rgba(255,229,121,0)');
      c.fillStyle=glow;c.fillRect(-65,-80,130,130);
    }
    stroke([[-13,-23],[-12,-38],[0,-44],[12,-38],[13,-23]],ink,4);
    oval(0,0,24,25,'#42757d');oval(0,0,19,22,'#a8cfcc');
    oval(0,-1,18,21,progress===1?'#ffe591':'#b6b5a3');
    star(0,-3,12,progress===1?'#fff9cb':'#e8dcab');
    if(progress<1){
      c.save();
      c.beginPath();c.ellipse(0,0,19,22,0,0,Math.PI*2);c.clip();
      const left=1-progress;
      for(let i=0;i<9;i++){
        const dx=(i%3-1)*12,dy=(Math.floor(i/3)-1)*14;
        oval(dx,dy,4+15*left,4+13*left,i%2?'#585a58':'#74726b');
      }
      c.restore();
    }
    stroke([[-21,24],[21,24]],ink,7);stroke([[-21,-23],[21,-23]],ink,6);c.restore();
  }
  // A toy road. Moving the engine with a finger rings the bridge bell and splashes its wheels.
  function road(w,h,ride,drawPlace,paint,t){
    const half=roadHalf(w),ground=h*.71;
    drawPlace(w/2+half*.68,h*.36,.48);
    c.fillStyle='#caa984';c.fillRect(0,ground-10,w,84);
    c.fillStyle='#efd6ae';c.fillRect(0,ground-4,w,60);
    const left=w/2-half,right=w/2+half;
    for(let i=0;i<3;i++){
      const px=left+(right-left)*(.21+i*.28);
      oval(px,ground+10,39,10,'#84c5cc');oval(px+2,ground+6,30,5,'#bce9e2');
      if(ride.splash[i]>0){
        for(let j=0;j<5;j++){
          const u=1-ride.splash[i],dx=(j-2)*(8+u*17),rise=Math.sin(u*Math.PI)*(45-Math.abs(j-2)*8);
          oval(px+dx,ground-rise,5,8,'#9adce4');
        }
      }
    }
    const tx=left+(right-left)*ride.position;
    art.truck(tx,ground,.71,-1.2,Math.sin(t*12)*ride.speed*1.5);
    paint.draw(tx,ground,.71);
    stroke([[right,ground-2],[right,ground-109]],'#a67950',8);
    c.fillStyle='#4c9c8a';c.beginPath();c.moveTo(right-29,ground-115);c.lineTo(right+14,ground-115);
    c.lineTo(right+32,ground-100);c.lineTo(right+14,ground-85);c.lineTo(right-29,ground-85);c.closePath();c.fill();
    stroke([[right-12,ground-100],[right+9,ground-100],[right+2,ground-106]],'#fff2cf',4);
  }
  // A hanging drop points to the object. The outer ring fills where a finger cannot cover it.
  function waterCue(x,y,p,t){
    c.save();c.translate(x,y);
    const bounce=p>0?0:Math.sin(t*3)*2;
    c.translate(0,bounce);
    c.fillStyle='#fff2cd';c.strokeStyle='#315859';c.lineWidth=3;
    c.beginPath();c.moveTo(-8,-26);c.lineTo(0,-13);c.lineTo(8,-26);c.fill();c.stroke();
    oval(0,-46,23,23,'#fff2cd');oval(0,-46,20,20,'#315859');
    if(p>0){
      c.beginPath();c.arc(0,-46,19,-Math.PI/2,-Math.PI/2+p*Math.PI*2);
      c.strokeStyle='#73eee1';c.lineWidth=6;c.stroke();
    }
    c.beginPath();c.moveTo(0,-58);c.bezierCurveTo(-2,-53,-10,-47,-9,-42);
    c.bezierCurveTo(-8,-30,9,-30,9,-43);c.quadraticCurveTo(8,-49,0,-58);c.fillStyle='#98e8ec';c.fill();
    oval(-3,-43,2,3,'#f2ffff');c.restore();
  }
  function bunting(w,h,t){
    const top=h*.095;
    for(let i=0;i<13;i++){
      const x=w*i/12,y=top+Math.sin(i*Math.PI/12)*23;
      c.save();c.translate(x,y);c.rotate(Math.sin(t*2+i)*.055);
      c.fillStyle=['#db775c','#eec461','#71b6b1','#9d8cc7'][i%4];
      c.beginPath();c.moveTo(-9,0);c.lineTo(9,0);c.lineTo(0,22);c.closePath();c.fill();c.restore();
      if(i<12)stroke([[x,y],[w*(i+1)/12,top+Math.sin((i+1)*Math.PI/12)*23]],'#876e56',2);
    }
  }
  return {sticker,sky,foam,lantern,road,bunting,star,waterCue};
}
