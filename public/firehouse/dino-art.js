// Side-view puppets. Coordinates are relative to the ground between the
// feet, so the same drawing works on the map, the playmat and in the book.
export function paints(c){
  c.lineJoin=c.lineCap='round';
  function finish(color,edge,width=3){
    c.fillStyle=color;c.fill();
    if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke();}
  }
  function oval(x,y,rx,ry,color,edge,rotation=0,width=3){
    c.beginPath();c.ellipse(x,y,rx,ry,rotation,0,2*Math.PI);finish(color,edge,width);
  }
  function path(d,color,edge,width=3){
    const p=new Path2D(d);
    c.fillStyle=color;c.fill(p);
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p);}
  }
  function line(d,color,width=3){
    c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(d));
  }
  function fade(top,bottom,a,b){
    const g=c.createLinearGradient(0,top,0,bottom);
    g.addColorStop(0,a);g.addColorStop(1,b);return g;
  }
  return {oval,path,line,fade};
}

const palettes={
  triceratops:['#76ecbf','#1cb7a2','#146665','#d7f78f'],
  stegosaurus:['#d6afff','#925fe2','#56328a','#ffe5af'],
  brachiosaurus:['#ffdb73','#f29832','#a35023','#fff1b2'],
  rex:['#aff464','#43b862','#156043','#fff19a']
};

export function dinosaur(c,species,x,y,size,t=0,move='',progress=0){
  c.save();c.translate(x,y);c.scale(size,size);
  const {oval,path,line,fade}=paints(c);
  const [light,body,edge,bib]=palettes[species];
  const tri=species==='triceratops',stego=species==='stegosaurus',long=species==='brachiosaurus',rex=species==='rex';
  const wave=Math.sin(progress*Math.PI),bounce=Math.sin(t*3)*2.3;
  const leap=move==='jump'?wave*68:move==='splash'?wave*31:0;
  const sleep=move==='sleep'||move==='blanket'||move==='nest';
  const shake=move==='wiggle'||move==='tail'||move==='dance';
  const eating=['beak','berry','leaf','water'].includes(move);
  const lift=move==='stretch'||move==='neck'?wave:0;
  const mouth=move==='roar'?wave: eating?Math.abs(Math.sin(progress*15))*.5:0;
  const stomp=move==='stomp'||move==='foot'||move==='dance'?Math.sin(progress*Math.PI*4):0;
  const blink=sleep || t%4.5>4.34 || (move==='blink' && Math.sin(progress*13)>0);
  oval(0,0,152-leap*.6,16,'#1a623a45');
  c.translate(0,-leap);
  if(move==='spin')c.scale(Math.cos(progress*Math.PI*2),1);
  if(move==='dance')c.rotate(.05*Math.sin(progress*17));
  const leg=(x,far,raised)=>{
    c.save();c.translate(x,-raised);
    const color=far?edge:fade(-77,0,body,light);
    path('M-23 -71 Q-34 -41 -27 -12 Q-26 0 -13 0 L22 0 Q38 -1 30 -18 L22 -30 L22 -69Z',color,edge,4);
    for(let i=0;i<3;i++)oval(2+i*10,-6,5,5,far?'#ead39f':'#fff0c3');
    c.restore();
  };
  if(!rex){leg(-58,true,0);leg(92,true,0);}
  else leg(42,true,Math.max(0,-stomp)*24);
  c.save();c.translate(0,bounce);
  // Tail hinges independently from the hips.
  c.save();c.translate(-66,-93);c.rotate((shake?.32: .035)*Math.sin(shake?progress*20:t*2));
  if(stego){
    for(let i=0;i<3;i++){
      c.save();c.translate(-114+i*22,-36+i*6);c.rotate(-.48);
      path('M-7 11 Q-5 -12 2 -31 Q9 -34 10 13Z','#fff1be',edge);c.restore();
    }
  }
  path('M36 -56 Q-36 -21 -135 -57 Q-172 -73 -141 -37 Q-94 22 -2 41 L38 12Z',fade(-50,23,light,body),edge,4);
  path('M-127 -29 Q-63 2 -6 5 L2 35 Q-86 12 -127 -29',bib);
  for(let i=0;i<4;i++)oval(-104+i*22,-32+i*5,4+i,4+i,edge+'85');
  c.restore();
  if(stego){
    for(let i=0;i<7;i++){
      c.save();c.translate(-112+i*31,-132-47*Math.sin(i*.54));c.rotate((i-3)*.24);
      const s=.72+.29*Math.sin(i*.54);c.scale(s,s);
      path('M-18 15 L-26 -22 Q-25 -35 -4 -63 Q1 -69 8 -62 L26 -30 Q31 -22 18 13Z',fade(-59,5,'#ffb355','#fa4c69'),'#a33164',4);
      line('M-11 -25 L-3 -46','#ffe590',5);c.restore();
    }
  }
  oval(-10,-108,112,88,fade(-194,-39,light,body),edge,0,4);
  oval(0,-80,85,56,bib);
  for(const [sx,sy,r] of [[-79,-147,10],[-49,-164,8],[-16,-163,12],[12,-148,6],[-91,-122,6]]){
    oval(sx,sy,r,r*.85,edge+'77');oval(sx-1,sy-2,r*.65,r*.54,light);
  }
  if(long){
    c.save();c.translate(0,-lift*17);
    path('M30 -173 C64 -189 55 -262 78 -273 L139 -240 Q105 -203 110 -131 Q112 -63 58 -46',fade(-240,-58,light,body),edge,4);
    path('M99 -236 Q80 -212 79 -151 Q73 -92 29 -73 L46 -39 Q114 -62 106 -139 Q102 -201 128 -226Z',bib);
    for(let i=0;i<3;i++)oval(73-i*4,-208+i*24,6,7,'#dd7732');
    c.restore();
  }
  if(rex){
    for(const side of [-1,1]){
      c.save();c.translate(62+side*23,-98);c.rotate(side>0?-.4:-.1);
      if(move==='wave' || lift)c.rotate(-1.18+Math.sin(progress*22)*.27);
      path('M-9 1 Q-4 28 30 23 L42 19 Q49 13 41 10 L33 10 Q44 -3 33 -4 L23 4 L9 -6',side>0?body:light,edge,4);
      c.restore();
    }
  }
  c.save();
  c.translate(long?122:stego?131:rex?101:120,(long?-248:stego?-115:rex?-196:-150)-lift*28);
  c.rotate((sleep?.21:0)+(move==='roar'?-.28*wave:0)+(eating?.17*Math.sin(progress*14):Math.sin(t*1.9)*.03));
  if(tri){
    // Large scalloped frill and two cream brow horns.
    path('M-40 44 Q-113 34 -107 -4 Q-146 -38 -111 -61 Q-120 -99 -82 -99 Q-65 -133 -34 -104 Q-5 -123 12 -89 Q44 -85 31 -47Z',fade(-116,8,'#30c7b3','#0a918f'),edge,5);
    for(const [fx,fy,r] of [[-91,-24,8],[-98,-53,9],[-79,-82,9],[-54,-91,8],[-25,-80,7]]){
      oval(fx,fy,r,r,'#ffbb41','#f87839');oval(fx-2,fy-2,r*.53,r*.53,'#fff390');
    }
    for(const j of [0,1]){
      c.save();c.translate(j*48-40,-47);c.rotate(.36+j*.24);
      path('M-17 10 Q-14 -33 8 -62 Q16 -69 14 -50 L17 8Z',fade(-59,0,'#fffee3','#ffc675'),'#925437',4);
      line('M-7 -15 L6 -43','#fff7d5',4);c.restore();
    }
  }
  if(rex)c.scale(1.21,1.19);
  if(long)c.scale(.84,.84);
  // Snout and jaw.
  path('M-57 27 C-95 -37 -33 -91 18 -63 Q45 -55 50 -27 Q99 -30 99 13 Q105 64 35 68 Q-39 74 -57 27Z',fade(-67,54,light,body),edge,4);
  path('M-39 33 Q-4 50 35 25 Q63 13 95 18 Q97 66 32 64 Q-15 66 -39 33',bib);
  if(tri){
    path('M59 -22 Q75 -57 84 -53 L84 -21Z','#fff0bf','#955432');
    path('M70 10 Q104 6 102 35 L83 28 L77 42 L61 21Z','#ffb42c','#9c5329');
  }
  const eyeX=-5;
  oval(eyeX,-12,24,29,'#fffdf3');
  if(blink)line('M-21 -11 Q-6 4 12 -11','#203a49',6);
  else {
    oval(eyeX+4,-11,17,23,'#5d3c36');oval(eyeX+5,-14,15,18,'#21344b');
    oval(eyeX+11,-22,6,7,'white');oval(eyeX,-5,3,3,'#fff9db');
  }
  line('M-24 -43 Q-16 -49 -4 -47',edge,5);
  oval(-29,18,14,7,'#ff967a',null,.16);
  oval(77,-6,4.2,5.8,edge,null,-.3);
  oval(62,-8,3,4.5,edge);
  for(let i=0;i<3;i++)oval(-49+i*8,-10+i%2*7,3.5,3.5,edge+'99');
  const bottom=42+mouth*31;
  if(sleep)line('M21 33 Q40 42 55 31',edge,4);
  else{
    path('M12 24 Q33 32 66 22 Q45 '+(bottom+18)+' 12 24Z','#4c2532','#542a33',3);
    oval(38,32+mouth*12,10,4+mouth*5,'#ff7b83');
    if(rex)path('M23 28 L29 37 L34 28 M49 27 L55 34 L60 25','#fff8df');
  }
  if(move==='hat'){
    path('M-72 -42 Q-76 -100 -19 -103 Q32 -105 41 -54 L58 -45 Q-18 -34 -83 -34Z','#ff5638','#943439',4);
    path('M-25 -87 L4 -87 L5 -61 L-11 -49 L-26 -60Z','#ffdd4d','#913e32',3);
  }
  c.restore();c.restore();
  leg(-78,false,Math.max(0,stomp)*28);
  if(!rex)leg(52,false,Math.max(0,-stomp)*30);
  if(sleep){
    c.font='700 27px Fredoka,system-ui';c.textAlign='center';c.fillStyle='#315475';
    c.fillText('z',182,-244+Math.sin(t*2)*6);c.fillText('Z',203,-271+Math.cos(t*2)*5);
  }
  c.restore();
}

export function egg(c,x,y,size,crack=0){
  c.save();c.translate(x,y);c.scale(size,size);
  const {oval,path,line,fade}=paints(c);
  path('M0 -66 C44 -66 84 56 4 59 C-77 62 -47 -66 0 -66Z',fade(-68,60,'#ffffd9','#ffce85'),'#9a582e',4);
  for(const [a,b,r] of [[-15,-31,9],[13,-13,13],[-25,9,8],[24,23,9],[-3,38,10]]){
    oval(a,b,r,r*1.13,'#2aaf98');oval(a-2,b-2,r*.7,r*.72,'#63dac1');
  }
  oval(-18,-45,4,10,'white',false,.65);
  if(crack)line('M-43 7 L-25 -9 L-10 2 L5 -17 L24 -2 L39 -8','#754e3f',3+crack*5);
  c.restore();
}
