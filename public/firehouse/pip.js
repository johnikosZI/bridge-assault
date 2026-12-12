// Pip appears on the title, in the cab and on the little repeat button.
export function puppy(c,x,y,s,t=0,talking=false) {
  const ink='#203950',ivory='#fffaf0';
  c.save();c.translate(x,y);c.scale(s,s);
  c.lineCap=c.lineJoin='round';
  function fill(color,edge=ink,width=2.6) {
    c.fillStyle=color;c.fill();
    if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke();}
  }
  function oval(x,y,a,b,color,edge=false,rotation=0) {
    c.beginPath();c.ellipse(x,y,a,b,rotation,0,Math.PI*2);fill(color,edge);
  }
  function path(d,color,edge=ink,width) {
    const p=new Path2D(d);
    c.fillStyle=color;c.fill(p);
    if(edge){c.strokeStyle=edge;c.lineWidth=width||2.6;c.stroke(p);}
  }
  c.rotate(.055*Math.sin(t*1.7)-.04);
  path('M-27 18 Q0 5 27 18 L22 35 Q4 52 -22 35Z','#e44339');
  path('M21 20 Q39 14 44 26 L33 27 L39 38 Q21 36 21 20Z','#ff593d');
  oval(0,38,6,6,'#ffcc36',ink);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    path('M26 -19 Q46 -22 51 -3 Q61 25 39 21 Q26 15 26 -19Z','#29415b');
    oval(44,1,4,10,'#425971',false,-.26);c.restore();
  }
  path('M-33 -17 C-28 -38 27 -38 33 -17 C37 -3 32 2 37 11 C43 36 -36 43 -37 13 Q-32 -5 -33 -17Z',ivory);
  oval(-17,-1,14,16,'#334b65',false,.38);
  oval(25,-10,5,5,ink);oval(27,-3,2,2,ink);
  oval(-25,13,5.8,3,'#ffb593');oval(25,13,5.8,3,'#ffb593');
  const blink=t%4.1>3.94;
  for(const side of [-1,1]){
    const x=side*15;
    oval(x,1,6,blink?1.3:7.3,side<0?'#101e32':ink);
    if(!blink)oval(x-1.4,-1.5,2.4,2.4,'white');
  }
  const open=talking?3+3*Math.sin(t*15):0;
  oval(0,16+open*.5,11,9+open*.5,ink);
  oval(1,21+open*.65,7.2,4.1+open*.25,'#ff8084');
  oval(-6,11,9,6,'#ffe6c5');oval(6,11,9,6,'#ffe6c5');
  path('M-7 7 Q0 4 7 7 Q8 12 0 14 Q-7 12 -7 7Z',ink);
  oval(-2,7,2.8,1.5,'#607286');
  for(const side of [-1,1]){
    oval(side*11,10,1,1,'#a27052');oval(side*14,13,1,1,'#a27052');
  }
  // A deep rolled brim, helmet ribs and enamel shield.
  path('M-35 -19 Q-34 -48 -3 -48 Q30 -49 35 -19Z','#ffb11c');
  path('M-30 -20 Q-27 -43 -7 -44 L-13 -20Z','#ffdb46',false);
  path('M-10 -19 Q-10 -52 -1 -51 Q9 -52 11 -19Z','#ffd33c','#b85b24',2);
  path('M-42 -17 Q-39 -23 0 -24 Q38 -23 42 -17 Q46 -10 34 -11 Q0 -15 -34 -11 Q-46 -10 -42 -17Z','#ffa21d');
  path('M-12 -36 L0 -41 L12 -36 L11 -23 Q8 -16 0 -14 Q-10 -17 -11 -23Z','#e93232','#863737',2);
  path('M0 -37 L3 -31 L9 -30 L4 -26 L5 -20 L0 -23 L-5 -20 L-4 -26 L-9 -30 L-3 -31Z','#fff9ce',false);
  oval(-21,-34,6,2.4,'#fff4ad',false,-.7);
  c.restore();
}

export function wordmark(c,x,y,s,t,talking) {
  c.save();c.translate(x,y);c.scale(s,s);
  puppy(c,-169,0,1.04,t,talking);
  c.lineJoin='round';c.textBaseline='middle';c.textAlign='center';
  const words=[['Splash',-22,-5,-.07,'#1d9aea'],['&',83,1,.07,'#ffae12'],['Ding!',169,-5,-.09,'#f04b35']];
  // Shared white keyline behind the three words.
  for(const layer of ['shadow','border','fill'])for(const [text,x,y,r,color] of words){
    c.save();c.translate(x,y);c.rotate(r);
    c.font='700 '+(text==='&'?44:61)+'px Fredoka,system-ui';
    if(layer==='fill'){
      c.fillStyle=color;c.fillText(text,0,0,text==='Splash'?162:119);
    }else{
      c.lineWidth=layer==='shadow'?16:11;
      c.strokeStyle=layer==='shadow'?'#276080':'#fffced';
      c.strokeText(text,0,layer==='shadow'?4:0,text==='Splash'?162:119);
    }
    c.restore();
  }
  c.restore();
}
