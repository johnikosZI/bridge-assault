import {puppy} from './pip.js';
import {paints,dinosaur,egg} from './dino-art.js';
import {item,valley} from './valley.js';
import {DINO_LINES} from './dino-lines.js';
import {choicesFor,title} from './dino-words.js';

const ink='#204967',cream='#fff9e3';
const endings=['washDone','hatchDone','moveDone'];
const clamp=n=>Math.max(0,Math.min(1,n));

export function stage(w,h,call){
  const x=w/2,base=h*(call===0?.69:.652);
  const top=w>1100?91:Math.max(143,h*.182);
  const size=Math.min(call===1?.84:1.1,(base-top-51)/(call===2?343:316));
  const stride=Math.min(w*.313,195),tray=h*.848;
  return {x,base,top,size,stride,tray,truckY:h*.952};
}

export function makeDinoGame(c,art,decor,paintBox,sounds,progress,announce,openBook,reduced){
  const {line,oval,path}=paints(c);
  let call,round,step,choices,age,answer,finish,hint,intro,complete,explore;
  let encore;
  const washed=new Map();
  const target=()=>round.targets[step];
  function start(level){
    call=level;round=progress.start(call);step=0;finish=null;complete=false;encore=-1;
    washed.clear();ask(true);
  }
  function ask(first=false){
    choices=choicesFor(call,target());
    age=0;answer=null;hint=false;explore=null;
    intro=first && call!==1 ? DINO_LINES[round.species][1] : 0;
    const clue=call===0?'washAny':'ask_'+target();
    sounds.speakDino(...(intro?[round.species]:[]),clue);
    describe(clue);
  }
  function describe(clue,prefix=''){
    const options=choices.length?' '+choices.map((w,i)=>(i+1)+'. '+title(w)+'.').join(' '):'';
    announce(prefix+DINO_LINES[clue][2]+options);
  }
  function repeat(){
    if(finish)sounds.speakDino(explore?'use_'+explore.word:finish);
    else if(call===0){hint=true;sounds.speakDino('washAny');}
    else if(answer)sounds.speakDino(target());
    else {intro=0;hint=true;sounds.speakDino('ask_'+target());}
  }
  function respond(word){
    if(answer||finish)return;
    intro=0;
    if(word!==target()){
      // A different answer has a name, too. Keep the choices where they
      // are and let a child try again immediately, even while Pip talks.
      if(explore?.word===word && explore.time<.65)return;
      explore={word,time:0};hint=true;
      sounds.speakDino(word,'ask_'+target());
      describe('ask_'+target(),DINO_LINES[word][2]+' ');
      return;
    }
    explore=null;answer=word;age=0;
    const last=step===round.targets.length-1;
    complete=progress.discover([word],last?call:undefined)||complete;
    sounds.dinoEffect(word);
    sounds.speakDino(word);
    announce(DINO_LINES[word][2]);
  }
  function rinse(word){
    if(!word || washed.has(word))return;
    washed.set(word,0);
    answer=word;age=0;intro=0;hint=false;
    const last=washed.size===round.targets.length;
    complete=progress.discover([round.species,word],last?0:undefined)||complete;
    sounds.puddle(washed.size-1);
    sounds.speakDino('wash_'+word);
    announce(DINO_LINES['wash_'+word][2]+' '+washed.size+' of '+round.targets.length+' clean.');
  }
  function update(dt){
    age+=dt;
    if(explore){
      explore.time+=dt;
      if(explore.time>DINO_LINES[(finish?'use_':'')+explore.word][1])explore=null;
    }
    if(finish||!answer)return;
    if(!call)for(const [word,time] of washed)washed.set(word,time+dt);
    if(age<1.35 || (sounds.talking() && age<3))return;
    if(!call){
      if(washed.size<round.targets.length){answer=null;return;}
    }else if(step+1<round.targets.length){step++;ask();return;}
    age=0;answer=null;
    finish=complete?'allWords':endings[call];
    sounds.shine();sounds.speakDino(finish);
    announce(DINO_LINES[finish][2]+' Space to play again. B for the word book.');
  }
  function spot(word,a){
    const [dx,dy]=round.spots[word];
    return {x:a.x+dx*a.size,y:a.base+dy*a.size};
  }
  // Visit every patch crossed between two touch events. A tap only
  // selects the closest patch, even when two touch targets overlap.
  function washStroke(p,a,from){
    const dx=p.x-from.x,dy=p.y-from.y,length=dx*dx+dy*dy;
    const hits=[];
    for(const word of round.targets){
      if(washed.has(word))continue;
      const {x,y}=spot(word,a);
      const at=length?clamp(((x-from.x)*dx+(y-from.y)*dy)/length):0;
      const distance=Math.hypot(x-from.x-at*dx,y-from.y-at*dy);
      if(distance<=(length?48:70))hits.push({word,at,distance});
    }
    hits.sort((a,b)=>a.at-b.at || a.distance-b.distance);
    if(!length)rinse(hits[0]?.word);
    else for(const hit of hits)rinse(hit.word);
    return hits.length>0;
  }
  function press(p,w,h,from=null){
    const a=stage(w,h,call),{x,base,top,tray,stride}=a;
    const dx=p.x-x,dy=p.y-base;
    if(from){
      if(!call && !finish && (p.x!==from.x || p.y!==from.y))washStroke(p,a,from);
      return;
    }
    if(Math.abs(dx)<214 && Math.abs(p.y-top)<58){repeat();return;}
    if(finish){
      if(Math.abs(p.y-tray)<86 && Math.abs(dx)<253){
        if(dx<0)start(call);else openBook(call);
      }else if(Math.abs(dx)<256 && dy<64 && dy>-363){
        // Tap the happy dinosaur to replay the words in short sentences.
        encore=(encore+1)%round.targets.length;
        const word=round.targets[encore];
        explore={word,time:0};
        sounds.dinoEffect(word);sounds.speakDino('use_'+word);
        announce(DINO_LINES['use_'+word][2]);
      }
      return;
    }
    if(call===0){
      if(!washStroke(p,a,p) && !answer){
        if(dy>42 && Math.abs(dx)<190)sounds.horn();
        hint=true;
      }
      return;
    }
    if(answer)return;
    if(target()==='egg'){
      if(Math.abs(dx)<156 && dy<70 && dy>-340)respond('egg');
      else repeat();
    }else if(Math.abs(p.y-tray)<stride*.56 && Math.abs(dx)<stride*1.5){
      respond(choices[Math.round(dx/stride)+1]);
    }else if(dy<60 && dy>-345 && Math.abs(dx)<245){
      sounds.speakDino(round.species,'ask_'+target());
      hint=true;
    }else repeat();
  }
  function key(k){
    if(k.toLowerCase()==='b'){openBook(call);return;}
    if(k==='Enter'){repeat();return;}
    if(k===' '){
      if(finish)start(call);
      else if(!call)rinse(round.targets.find(word=>!washed.has(word)));
      else respond(target());
    }else if(choices[Number(k)-1])respond(choices[Number(k)-1]);
  }

  function panel(x,y,w,h,fill=cream,edge=ink){
    for(const off of [6,0]){
      c.beginPath();c.roundRect(x-w/2,y-h/2+off,w,h,Math.min(h*.43,31));
      c.fillStyle=off?edge:fill;c.fill();c.lineWidth=4;c.strokeStyle=edge;c.stroke();
    }
  }
  function label(text,x,y,font,width,color=ink){
    c.fillStyle=color;c.textBaseline='middle';c.textAlign='center';
    c.font='700 '+font+'px Fredoka,system-ui';c.fillText(text,x,y,width);
  }
  function banner({x,top},t){
    const name=explore?title(explore.word):finish?(complete?'30 words!':['All clean!','Happy baby!','Great moves!'][call]):
      !call?title(answer||round.species):title(age<intro?round.species:target());
    panel(x,top,371,89,answer?'#ecffd6':cream);
    puppy(c,x-154,top-1,.89,t,sounds.talking());
    label(name,x+15,top-11,42,220);
    const n=round.targets.length;
    const earned=call?step+Number(!!answer):washed.size;
    for(let i=0;i<n;i++)decor.star(x+11+(i-(n-1)/2)*29,top+23,12,
      finish||i<earned?'#f6a823':'#cccec2');
    c.save();c.translate(x+150,top);
    path('M-18 -8 H-9 L3 -21 V21 L-9 8 H-18Z','#217baf');
    line('M11 -9 Q19 0 11 9 M17 -16 Q31 0 17 16','#217baf',4);c.restore();
  }
  function pointHere(x,y,t){
    c.save();c.translate(x,y+5*Math.sin(t*4));
    path('M-11 -36 H11 V-19 H24 L0 4 L-24 -19 H-11Z','#ffda3a','#984c23',4);
    line('M-4 -30 V-13 H-11','#fff6c8',4);c.restore();
  }
  function sparkle(x,y,t){
    for(let i=0;i<9;i++){
      const a=i*2.4,r=31+52*t;
      decor.star(x+Math.cos(a)*r,y+Math.sin(a)*r-32*t,12*(1-t),i%2?'#fff5ae':'#fff');
    }
  }
  function wash(a,t,show){
    const {x,base,truckY:ty}=a,s=Math.min(1.21,(ty-base-24)/145);
    const aim=answer?spot(answer,a):{x,y:base-140},ox=x-13*s,oy=ty-119*s;
    const angle=Math.atan2(aim.y-oy,aim.x-ox);
    art.truck(x,ty,s,angle,0,t,0);paintBox.draw(x,ty,s);
    for(const word of round.targets){
      const {x,y}=spot(word,a);
      if(washed.has(word)){
        const since=washed.get(word);
        if(since<.73){
          const jet='M'+ox+' '+oy+' Q'+((ox+x)/2)+' '+((oy+y)/2-37)+' '+x+' '+y;
          line(jet,'#177abd',19);line(jet,'#83e8ff',13);
          c.save();c.setLineDash([14,22]);c.lineDashOffset=-t*140;line(jet,'white',5);c.restore();
        }
        if(since<1.16)sparkle(x,y,since/1.16);
        if(since>.56 && since<1.35)oval(x,y,39,39,'#fffad815','#fff9be',0,4);
        continue;
      }
      c.save();c.translate(x,y);
      if(show)oval(0,0,43+3*Math.sin(t*5),43+3*Math.sin(t*5),'#ffe23166','white',0,5);
      path('M-20 -12 Q-31 -35 -6 -25 Q6 -42 16 -18 Q40 -14 24 6 Q34 28 7 21 Q-16 41 -18 17 Q-48 10 -20 -12Z','#995532','#6e4029',3);
      oval(-8,-7,10,6,'#d78e4c',null,-.45);oval(19,29,5,5,'#824629');oval(34,-15,5,5,'#9d5d2f');
      c.restore();
    }
  }
  function trayCards({x,stride,tray},t,show){
    choices.forEach((word,i)=>{
      const selected=answer===word||explore?.word===word;
      const active=show && target()===word;
      const cx=x+(i-1)*stride,cy=tray-(selected?10:0);
      panel(cx,cy,stride*.91,stride*.88,answer===word?'#d6ffad':active?'#fff1a1':cream,
        active?'#ea8a22':selected?'#208866':ink);
      item(c,word,cx,cy-stride*.086,stride*.60,t);
      label(title(word),cx,cy+stride*.275,stride*.159,stride*.82);
      if(active)pointHere(cx,cy-stride*.438,t);
    });
  }
  function reward({x,tray},t){
    for(const side of [-1,1]){
      const cx=x+side*123;
      panel(cx,tray,224,134,side<0?'#ffdd66':cream);
      if(side<0){
        dinosaur(c,round.species,cx-29,tray+9,.215,t,'dance',(t*.64)%1);
        c.save();c.translate(cx+48,tray-21);
        path('M-15 -23 Q-15 -32 -7 -27 L24 -6 Q32 0 24 6 L-7 27 Q-15 32 -15 23Z','#239b63','#146246',4);c.restore();
      }else{
        c.save();c.translate(cx,tray-22);
        path('M-47 -27 Q-19 -37 0 -21 Q19 -37 47 -27 V29 Q22 20 0 35 Q-22 20 -47 29Z','#fffdf2','#2786a7',6);
        line('M0 -19 V31','#2786a7',4);decor.star(-23,0,16,'#ffac23');label('Aa',24,1,21,37);c.restore();
      }
      label(side<0?'Again':progress.known.size+' / 30 words',cx,tray+35,29,201);
    }
  }
  function draw(w,h,t){
    const a=stage(w,h,call),{x,base,size}=a;
    const show=!answer&&!finish && (hint||age>intro+3.7||!sounds.playing()||!sounds.voiceOn);
    const p=reduced?.42:clamp(age/1.35);
    valley(c,w,h,base,t);
    const hatching=call===1 && step===0 && (!answer||age<.4);
    if(hatching){
      const s=Math.min(2.04,size*2.5),y=base-s*57;
      oval(x,base,97,16,'#25603847');
      c.save();c.translate(x,y);c.rotate(Math.sin(t*(answer?36:3))*(answer?.15:.05));
      egg(c,0,0,s,answer?1:0);c.restore();
      if(show)pointHere(x,y-62*s,t);
    }else{
      const move=explore?.word||answer||(finish?'dance':'');
      const q=reduced?.42:explore?clamp(explore.time/1.35):finish?(t*.63)%1:p;
      const grow=answer==='egg'&&!reduced?.15+.85*clamp((age-.4)*2.9):1;
      dinosaur(c,round.species,x,base,size*grow,t,move,q);
      if(answer==='egg'){
        sparkle(x,base-88,p);
        if(!reduced && p<.91){
          for(const side of [-1,1]){
            c.save();c.translate(x+183*side*p,base-27-96*Math.sin(p*Math.PI));
            c.rotate(p*side*3.2);
            path('M-46 -4 L-28 -22 L-9 1 L10 -20 L28 -3 L41 -16 Q45 38 0 41 Q-47 34 -46 -4Z','#ffd795','#a05f30',3);
            oval(1,19,11,12,'#27b9a0');c.restore();
          }
        }
      }
      if(call===1 && (answer || finish) && move && !['egg','hat','dance'].includes(move)){
        const food=['leaf','berry','water'].includes(move);
        const dx=food?208:move==='brush'?-24+29*Math.sin(q*16):move==='ball'?-193:0;
        const dy=food?({triceratops:-114,stegosaurus:-80,brachiosaurus:-223}[round.species]):
          move==='brush'?-170:move==='ball'?-30-99*Math.abs(Math.sin(q*8)):move==='nest'?-10:-69;
        const f=reduced||finish?1:clamp(p*4);
        item(c,move,x+(choices.indexOf(answer)-1)*a.stride*(1-f)+dx*size*f,
          a.tray+(base+dy*size-a.tray)*f,move==='nest'||move==='blanket'?165:food?72:91,t);
      }
      if(move==='splash'){
        for(let i=0;i<16;i++){
          const side=i%2?1:-1,reach=40+i*11;
          oval(x+side*reach*q,base-6-(41+i*4)*Math.sin(q*Math.PI),5,10,'#44c5ff','white',side*.46);
        }
      }
    }
    if(finish){decor.bunting(w,h,t);reward(a,t);}
    else if(!call)wash(a,t,show);
    else if(choices.length)trayCards(a,t,show);
    else if(!answer){
      c.save();c.translate(x,base+9);
      path('M-124 -28 Q0 16 124 -28 Q104 54 0 57 Q-115 54 -124 -28Z','#d78a37','#904c27',6);
      for(let i=-4;i<5;i++)line('M'+(i*22-9)+' '+(10-i*i*1.22)+' l23 17','#ffcf69',7);
      c.restore();
      for(const i of [-1,1]){c.save();c.translate(x+i*144,base-98);line('M-12 -22 l24 7 M-12 15 l24 -7',cream,7);c.restore();}
    }
    banner(a,t);
  }
  return {start,press,update,draw,key,repeat,get done(){return !!finish;}};
}
