import {paints,dinosaur,egg} from './dino-art.js';
import {MOVES,WASH} from './dino-words.js';

function frond(c,x,y,size,angle,color){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
  const {path,line}=paints(c);
  path('M0 0 Q-34 -56 -5 -104 Q26 -81 22 -56 L12 -59 L23 -44 Q20 -15 0 0Z',color);
  line('M0 -2 Q4 -50 -4 -87','#e0fa9d77',3);c.restore();
}

function palm(c,x,y,s,t){
  c.save();c.translate(x,y);c.scale(s,s);
  const {path,line,oval}=paints(c);
  path('M-19 0 Q-23 -89 18 -158 L34 -155 Q0 -76 20 0Z','#ba7640','#854933',4);
  for(let i=0;i<6;i++){
    c.save();c.translate(i*i*.6,-16-i*22);line('M-14 -3 Q-2 4 13 0','#8e4e32',4);c.restore();
  }
  for(let i=0;i<7;i++){
    c.save();c.translate(24,-154);c.rotate(i*.84+.04*Math.sin(t+i));
    path('M0 0 Q36 -72 125 -15 Q78 -22 54 1 L53 -14 L43 1 Q13 -1 0 0Z',i%2?'#239970':'#41b860','#22865b',2);
    line('M5 -6 Q48 -37 87 -27','#93dc65',3);c.restore();
  }
  oval(20,-148,12,14,'#a05a2b');oval(42,-146,12,15,'#be7438');c.restore();
}

export function valley(c,w,h,base,t){
  const {oval,path,line,fade}=paints(c);
  c.fillStyle=fade(0,base,'#71d4fa','#fff6c7');c.fillRect(0,0,w,h);
  const horizon=base-105;
  c.save();c.translate(w*.2,horizon-143);
  oval(0,0,55,55,'#fff5a5');oval(0,0,49,49,'#ffda59');c.restore();
  for(let i=0;i<4;i++){
    const x=(.08+i*.29)*w+Math.sin(t*.15+i)*8,y=horizon-141-(i%2)*60;
    for(const [dx,r] of [[-34,23],[-5,38],[28,29],[51,17]])oval(x+dx,y-r*.52,r,r*.75,'#ffffee');
  }
  for(let i=0;i<7;i++)oval(w*i/6,horizon+55,w*.17,100+63*(i%2),i%2?'#6dc2a4':'#57ab96');
  const falls=w/2+Math.min(w*.33,362);
  c.save();c.translate(falls,horizon);
  path('M-165 95 L-101 -53 Q-100 -94 -64 -96 L-58 -136 Q-38 -169 57 -155 L74 -101 L116 -85 L176 99Z','#638b82');
  path('M-145 68 L-103 -74 L-70 -85 L-61 29 L-37 84Z','#87ad83');
  path('M-56 -142 Q10 -156 50 -148 L83 80 L-69 80Z',fade(-140,72,'#67d2ed','#c7ffff'));
  for(let i=0;i<13;i++){
    const x=-42+i*7,y=(i*42+t*101)%180-135;
    line('M'+x+' '+y+' l0 21','#edffff99',4);
  }
  for(let i=0;i<10;i++)oval(-64+i*15,65+Math.sin(i+t*4)*4,15,14,'#faffff');
  for(let i=0;i<8;i++)oval(-60+i*19,-150+Math.sin(i)*6,21,11,i%2?'#55bb59':'#248966');
  c.restore();
  c.fillStyle=fade(horizon+70,h,'#34bdc7','#a8fcdb');c.fillRect(0,horizon+70,w,h-horizon);
  for(let i=0;i<25;i++)oval((i*197)%w+Math.sin(t*1.5+i)*6,base-25+i*13%100,17+i%7,2,'#d8ffffac');
  for(const side of [-1,1]){
    const x=w/2+side*Math.min(445,w*.51);
    palm(c,x,base-9,side<0?1.09:.91,t);
    for(let i=0;i<9;i++)frond(c,x+(i-4)*14,base-4,.68+(i%4)*.14,(i-4)*.27,'#248e5b');
  }
  c.save();c.translate(w/2,base);
  oval(0,26,Math.min(463,w*.55),73,'#b57237');
  oval(0,19,Math.min(466,w*.56),69,'#83c744');
  oval(0,8,Math.min(464,w*.54),64,'#b5e966');
  oval(3,4,241,38,'#e3ee85');
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const x=side*(166+15*i),y=39+(i%2)*14;
      oval(x,y,8,4,'#72b949',false,.4*side);
      if(i%2===1){
        for(let j=0;j<5;j++)oval(x+6*Math.cos(j*1.257),y-9+6*Math.sin(j*1.257),5,5,i===3?'#ff816c':'#fff9da');
        oval(x,y-9,4,4,'#ffb52a');
      }
    }
    for(let i=0;i<6;i++)frond(c,side*(w*.5-i*9),h-base+6,1+(i%3)*.47,-side*i*.23,i%2?'#168667':'#47b961');
  }
  c.restore();
}

// Items use the same silhouette in the choice tray and when the baby uses one.
export function item(c,word,x,y,size,t=0){
  c.save();c.translate(x,y);c.scale(size/100,size/100);
  const {oval,path,line,fade}=paints(c);
  const brown='#894734',blue='#155d92',green='#217543';
  if(word==='egg')egg(c,0,0,.78);
  if(word==='leaf'){
    path('M-25 26 Q-57 -33 42 -43 Q44 42 -25 26Z',fade(-43,26,'#b5ea3b','#38b950'),green,4);
    line('M-38 43 L26 -26 M-5 8 L-12 -19 M-10 14 L17 12',green,5);
  }
  if(word==='berry'){
    path('M-38 -3 Q-43 -41 0 -29 Q39 -40 38 -4 Q30 31 3 45 Q-24 34 -38 -3Z',fade(-34,40,'#ff7862','#ed2246'),'#b72b3e',4);
    path('M0 -24 Q-19 -56 -34 -36 L-16 -26 L-29 -13 L-6 -20 L0 -8 L12 -21 L30 -18 L19 -30 L32 -42 Q16 -47 0 -34Z','#6ccc46',green);
    for(const [a,b] of [[-19,-6],[13,0],[23,-9],[-8,9],[7,22],[-16,20]])oval(a,b,2.7,4,'#fff5b7');
  }
  if(word==='water'){
    path('M0 -47 Q-6 -34 -29 -3 A34 34 0 1 0 30 -3Z',fade(-30,45,'#9de9ff','#1d96fc'),blue,4);
    oval(-14,6,7,13,'#fff',false,.4);
  }
  if(word==='nest'){
    oval(0,9,46,28,'#c47a3c',brown);oval(0,2,45,19,'#74422c');
    for(let i=0;i<3;i++)egg(c,(i-1)*20,-6-Math.sin(i*1.57)*7,.28);
    path('M-46 5 Q0 28 46 5 Q44 38 0 41 Q-42 37 -46 5Z','#c7803e',brown);
    for(let i=-3;i<=3;i++)line('M'+(i*11-5)+' 15 l15 11','#f9ce78',5);
  }
  if(word==='ball'){
    oval(0,0,42,42,'#ff5d45','#a82f41');
    path('M-35 -23 Q0 -46 40 -10 Q24 -8 17 2 Q-5 -16 -40 -10Z','#ffdf6a');
    path('M-42 3 Q-8 4 7 17 Q-4 24 -30 29 Q-40 19 -42 3Z','#ffe36d');
    path('M12 -39 Q40 -3 -9 41 Q14 44 26 32 Q52 -13 12 -39Z','#2d9af1');
    oval(-21,-23,11,6,'white',false,-.6);
  }
  if(word==='blanket'){
    c.rotate(-.14);
    path('M-40 -28 Q-36 -38 34 -31 L44 19 Q50 36 26 36 L-37 32 Q-46 27 -40 -28Z','#b391f5','#59448e',4);
    line('M-34 19 L34 19 M-21 -26 L-21 27 M6 -29 L6 30 M31 -24 L31 28 M-34 -7 L36 -7','#e7bcff',5);
    for(let i=0;i<5;i++)line('M'+(i*15-31)+' 33 l-4 9','#775aba',5);
  }
  if(word==='brush'){
    c.rotate(-.72);
    for(let i=0;i<8;i++)line('M'+(i*7-5)+' -5 l0 22','#7b462f',5);
    path('M-46 -2 Q-50 -14 -39 -15 L-8 -15 Q8 -35 42 -21 Q55 -7 43 1 L-6 0 L-35 5Z','#ffab42',brown,4);
    oval(-36,-5,4,4,'#fff3be');
  }
  if(word==='hat'){
    path('M-39 17 Q-36 -39 2 -39 Q42 -37 39 14 Q64 23 34 29 L-36 31 Q-59 28 -39 17Z',fade(-30,28,'#ff8350','#e62f27'),brown,4);
    line('M-36 15 L36 15','#ffda55',7);
    path('M-15 -19 L0 -25 L15 -19 L14 0 L0 11 L-14 0Z','#ffdf4e',brown);
    line('M-3 -10 L2 -13 L2 1',brown,4);
  }
  if(word==='drum'){
    path('M-40 -10 L-40 25 Q0 52 40 25 L40 -10Z','#ff6645',brown);
    for(let i=0;i<4;i++)line('M'+(-39+i*19)+' 0 l10 26 l9 -26','#ffea78',4);
    oval(0,-9,41,14,'#fff0b2',brown);
    line('M-41 -38 L-9 -12 M41 -39 L13 -11',brown,6);
    oval(-10,-12,7,7,'#42c5d2',blue);oval(12,-10,7,7,'#42c5d2',blue);
  }
  if(MOVES.includes(word)){
    // Give the little actor on each button its own movement cue.
    const p=(t*.65)%1;
    dinosaur(c,'rex',-2,31,.21,t,word,p);
    if(word==='jump'||word==='stretch')line(word==='jump'?'M-32 8 V-28 l-8 9 M-32 -28 l8 9':'M9 -25 V-46 l-7 7 M9 -46 l7 7',blue,5);
    if(word==='stomp')line('M-37 26 l-8 -8 M-39 35 h-9 M-34 40 l-6 6 M-27 33 h34',brown,5);
    if(word==='roar')line('M38 -30 l6 -9 M44 -19 l8 -4 M44 -8 l9 3','#da522e',5);
    if(word==='wiggle')line('M-38 -27 q-12 10 0 19 M-28 -31 q-12 11 0 20','#8c51b0',4);
    if(word==='spin')line('M37 20 C77 51 -69 49 -38 16 M-46 21 l10 -6 l1 11',blue,5);
    if(word==='blink')line('M-38 -32 Q-26 -16 -14 -32 M-33 -29 l-4 6 M-24 -27 v7 M-18 -29 l4 5',blue,4);
    if(word==='wave')line('M33 5 q7 6 4 16 M42 0 q9 10 4 23','#8c51b0',5);
    if(word==='sleep'){
      c.font='700 27px Fredoka,system-ui';c.fillStyle=blue;c.fillText('Z',-22,-19);
    }
    if(word==='splash'){
      oval(0,34,45,9,'#35afff');oval(-35,0,5,10,'#35afff',null,-.4);oval(32,9,5,10,'#35afff',null,.5);
    }
  }
  c.restore();
}

export function wordPicture(c,word,x,y,size,t=0){
  const d=WASH.find(d=>d.species===word || Object.hasOwn(d.spots,word));
  if(!d){item(c,word,x,y,size,t);return;}
  c.save();c.translate(x,y);c.scale(size/100,size/100);
  dinosaur(c,d.species,0,32,.224,t);
  if(word!==d.species){
    const [sx,sy]=d.spots[word],{oval}=paints(c);
    oval(sx*.224,32+sy*.224,11,11,'#ffcd4744','white',0,8);
    oval(sx*.224,32+sy*.224,11,11,'#ffcd4744','#e6413c',0,4);
  }
  c.restore();
}
