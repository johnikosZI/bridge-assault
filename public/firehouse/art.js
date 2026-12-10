const TAU = Math.PI * 2;
const cream = '#fff0c5', ink = '#294c4b', ochre = '#d39148';
export function makeArt(c) {
  function shape(fill, draw, stroke, width=2) {
    c.beginPath(); draw(); c.fillStyle=fill; c.fill();
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
  }
  function ellipse(x,y,rx,ry,color) {
    shape(color,()=>c.ellipse(x,y,rx,ry,0,0,TAU));
  }
  function box(x,y,w,h,r,color,edge) {
    shape(color,()=>c.roundRect(x,y,w,h,r),edge);
  }
  function poly(points,color,edge) {
    shape(color,()=>{c.moveTo(...points[0]);for(const p of points.slice(1)) c.lineTo(...p);c.closePath();},edge);
  }
  function line(points,color,w=2) {
    c.beginPath(); c.moveTo(...points[0]); for(const p of points.slice(1))c.lineTo(...p);
    c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function label(text,x,y,size,color) {
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
    c.font='900 '+size+'px ui-rounded, Fredoka, "Trebuchet MS", system-ui, sans-serif';c.fillText(text,x,y);
  }
  // A small repeating grain gives the painted pieces a common paper texture.
  const sheet=document.createElement('canvas');sheet.width=128;sheet.height=128;
  const gc=sheet.getContext('2d');let seed=31;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(let i=0;i<1900;i++){gc.fillStyle=rand()>.5?'rgba(93,58,41,.065)':'rgba(255,255,235,.20)';gc.fillRect(rand()*128,rand()*128,rand()*2+.6,rand()*1.8+.5);}
  const grain=c.createPattern(sheet,'repeat');
  function cloud(x,y,s){
    c.save();c.translate(x,y);c.scale(s,s);
    for(const [cx,cy,r] of [[-35,1,20],[-18,-10,21],[6,-16,26],[31,-4,23],[47,4,15]])ellipse(cx,cy,r,r*.75,'#fff6da');
    box(-48,0,101,14,7,'#fff6da');c.restore();
  }
  function tree(x,y,s,col) {
    c.save();c.translate(x,y);c.scale(s,s);box(-7,-59,14,64,5,'#99724e');
    line([[0,-34],[-19,-59]],'#99724e',6);
    for(const [dx,dy,r] of [[-22,-65,23],[16,-71,29],[-3,-95,28],[-21,-86,18]])ellipse(dx,dy,r,r*1.05,col);
    line([[-17,-90],[-12,-96]],'#cee39b',3);line([[14,-69],[19,-75]],'#cee39b',3);c.restore();
  }
  function scene(w,h,t) {
    const grad=c.createLinearGradient(0,0,0,h*.65);
    grad.addColorStop(0,'#91d9d8');grad.addColorStop(1,'#e4eed4');c.fillStyle=grad;c.fillRect(0,0,w,h);
    const sunX=w*.18,sunY=h*.16;
    for(let i=0;i<12;i++){const a=i*TAU/12;line([[sunX+Math.cos(a)*40,sunY+Math.sin(a)*40],[sunX+Math.cos(a)*47,sunY+Math.sin(a)*47]],'#ffe5a2',5);}
    ellipse(sunX,sunY,32,32,'#ffe292');
    cloud(w*.77+Math.sin(t*.07)*6,h*.13,.85);cloud(w*.37,h*.24,.48);cloud(w*.94,h*.34,.55);
    shape('#a7c7a1',()=>{c.moveTo(0,h*.51);c.bezierCurveTo(w*.25,h*.20,w*.37,h*.55,w*.52,h*.4);c.bezierCurveTo(w*.72,h*.26,w*.85,h*.37,w,h*.32);c.lineTo(w,h);c.lineTo(0,h);});
    shape('#88b6a1',()=>{c.moveTo(0,h*.48);c.bezierCurveTo(w*.18,h*.30,w*.36,h*.48,w*.58,h*.43);c.quadraticCurveTo(w*.88,h*.31,w,h*.42);c.lineTo(w,h);c.lineTo(0,h);});
    shape('#b9ca88',()=>{c.moveTo(0,h*.52);c.quadraticCurveTo(w*.41,h*.42,w,h*.49);c.lineTo(w,h);c.lineTo(0,h);});
    tree(w*.035,h*.55,.95,'#72aa83');tree(w*.91,h*.53,1.12,'#69a682');tree(w*.99,h*.52,.8,'#96bd87');
    const fy=h*.56;line([[0,fy-12],[w,fy-12]],'#efe0af',7);
    for(let x=2;x<w;x+=36)poly([[x,fy+5],[x,fy-24],[x+5,fy-29],[x+10,fy-24],[x+10,fy+5]],'#fff0c6');
    shape('#e7c692',()=>{c.moveTo(0,h*.76);c.quadraticCurveTo(w*.49,h*.61,w,h*.70);c.lineTo(w,h);c.lineTo(0,h);});
    shape('#efd9ad',()=>{c.moveTo(0,h*.784);c.quadraticCurveTo(w*.47,h*.655,w,h*.72);c.lineTo(w,h);c.lineTo(0,h);});
    for(let i=0;i<30;i++){const x=((i*197+11)%997)/997*w,y=h*(.83+(i%7)*.023);line([[x,y],[x+6+i%5,y-1]],'#dec294',2);}
  }
  function duck(x,y,side,t,reveal,lift) {
    // The duck faces the barn, even when it comes out on the other side.
    c.save();c.translate(x,y);c.scale(-side,1);
    ellipse(0,24,42,7,'rgba(77,107,77,.22)');
    c.translate(0,(1-reveal)*24-lift+Math.sin(t*3)*2);
    c.scale(2.35,2.35);c.globalAlpha=reveal;
    line([[-5,13],[-6,18],[-2,18]],'#cc8043',3);
    line([[4,13],[5,18],[9,18]],'#cc8043',3);
    poly([[-11,4],[-23,-4],[-18,10],[-9,13]],'#efb545');
    ellipse(0,6,17,12,'#f5c557');ellipse(6,-7,12,13,'#ffdf76');
    poly([[15,-8],[26,-4],[15,0]],'#db7842');ellipse(9,-10,2,2,ink);
    c.save();c.translate(-5,5);c.rotate(-.25+Math.sin(t*7)*.23);
    ellipse(-3,0,10,5,'#e8a63c');c.restore();c.restore();
  }
  function barn(x,y,home) {
    c.save();c.translate(x,y);
    ellipse(5,3,174,15,'#a8b67d');
    box(93,-237,30,80,4,'#a15047');box(88,-240,40,12,4,'#bd7260');
    box(-153,-151,306,149,4,'#ba5148','#975347');
    for(let j=-144;j<150;j+=21)line([[j,-148],[j,-4]],'#a84c44',2);
    poly([[-161,-151],[-112,-202],[0,-249],[107,-205],[163,-151]],'#c96650','#995246');
    line([[-172,-146],[-120,-208],[0,-258],[115,-212],[173,-147]],'#354e51',17);
    line([[-172,-153],[-120,-215],[0,-265],[115,-219],[173,-154]],'#668481',9);
    line([[-149,-145],[149,-145]],cream,8);
    box(-145,-144,11,140,1,cream);box(134,-144,11,140,1,cream);
    box(-74,-120,148,117,5,'#783f37',cream);
    if(!home){
      box(-67,-113,65,109,1,'#398583');box(2,-113,65,109,1,'#438f88');
      for(const dx of [-65,4]){line([[dx,-109],[dx+59,-12]],'#a6c5ac',5);line([[dx+59,-109],[dx,-12]],'#a6c5ac',5);}
      box(-11,-62,5,12,2,ink);box(6,-62,5,12,2,ink);
    }else {box(-66,-113,132,109,3,'#3b5754');line([[-60,-10],[63,-10]],'#74958a',4);}
    for(const wx of [-109,109]){box(wx-17,-106,34,45,4,cream);box(wx-13,-102,26,36,2,'#7db4ac');line([[wx,-101],[wx,-66]],cream,3);line([[wx-12,-84],[wx+12,-84]],cream,3);}
    box(-29,-211,58,51,16,cream);box(-24,-207,48,44,12,ink);
    for(const side of [-1,1]){const sx=side<0?-47:28;box(sx,-203,19,42,3,'#6aa89c');for(let k=0;k<4;k++)line([[sx+3,-197+k*8],[sx+15,-197+k*8]],'#508a82',2);}
    box(-36,-163,72,6,3,'#f5d9a7');
    box(-67,-143,134,18,5,'#ffebbc');label(home?'FIRE STATION':'CLOVER FARM',0,-134,11,'#87503d');
    c.restore();
  }
  function flowerBox(x,y,bloom,t) {
    c.save();c.translate(x,y);
    for(let i=-1;i<=1;i++){const stem=21+bloom*10+(i===0?6:0),px=i*16,py=-stem;line([[px,0],[px+2,py]],'#528861',3);
      ellipse(px-3,-10,7,3,'#5c9c69');const r=3+bloom*3;
      for(let k=0;k<5;k++){const a=k*TAU/5+t*.12;ellipse(px+Math.cos(a)*r,py+Math.sin(a)*r,r*.82,r*.82,i===0?'#fff0ba':'#f19579');}ellipse(px,py,r*.51,r*.51,'#e5a144');}
    poly([[-32,-4],[32,-4],[27,13],[-27,13]],'#ba7152');box(-34,-7,68,8,3,'#d99870');c.restore();
  }
  function wheel(x){ellipse(x,-17,25,25,'#253f43');ellipse(x,-17,17,17,'#506369');ellipse(x,-17,12,12,cream);ellipse(x,-17,6,6,'#ae6850');}
  function truck(x,y,s=1,angle=-Math.PI/2,bob=0) {
    c.save();c.translate(x,y);c.scale(s,s);ellipse(0,3,137,12,'#c9aa80');
    c.translate(0,bob);
    box(-133,-56,264,36,9,'#843d37');box(-132,-95,167,63,8,'#cf5542','#98483d');
    box(-128,-51,158,8,2,'#f9cd77');box(-121,-87,55,29,5,'#f1cc8d');
    for(let i=0;i<3;i++)line([[-116,-80+i*7],[-71,-80+i*7]],'#be996c',3);
    ellipse(-36,-72,21,21,'#853d35');for(const r of [17,12,7]){c.beginPath();c.arc(-36,-72,r,0,TAU);c.strokeStyle='#dab279';c.lineWidth=3;c.stroke();}
    box(-4,-88,29,31,4,'#b1473b');label('✦',10,-73,19,cream);
    shape('#e56147',()=>{c.moveTo(31,-38);c.lineTo(31,-100);c.quadraticCurveTo(31,-114,44,-114);c.lineTo(85,-114);c.quadraticCurveTo(94,-114,101,-99);c.lineTo(115,-77);c.lineTo(128,-72);c.quadraticCurveTo(134,-69,134,-54);c.lineTo(134,-38);c.closePath();},'#99473c');
    box(31,-119,64,9,4,'#fff0c6');
    poly([[44,-106],[83,-106],[96,-82],[44,-82]],'#a9d7cc','#426366');line([[65,-106],[65,-82]],'#fce6b6',4);
    line([[42,-76],[42,-48],[87,-48]],'#bd4c3c',2);box(46,-71,11,3,1,'#ffe5ae');
    box(120,-68,13,9,3,'#ffdf80');box(118,-48,18,8,3,'#667b75');
    box(-139,-34,24,11,4,'#94aca3');box(102,-34,38,10,4,'#a1b8b0');
    for(const dx of [-81,82]) wheel(dx);
    line([[-130,-99],[19,-99]],'#32575b',6);line([[-130,-114],[19,-114]],'#547878',5);
    for(let a=-122;a<20;a+=21)line([[a,-113],[a+5,-100]],'#6d8e84',4);
    box(51,-134,21,15,7,'#e7654a');box(49,-122,25,4,2,ink);
    c.translate(-13,-119);ellipse(0,2,16,9,'#a87a43');c.rotate(angle);
    box(-3,-6,29,12,5,'#edbd64',ochre);box(19,-9,10,18,3,'#ffe0a0',ochre);c.restore();
  }
  function flame(x,y,f,phase) {
    c.save();c.translate(x,y);c.scale(f,f);
    ellipse(0,2,42,8,'rgba(223,134,63,.28)');c.rotate(Math.sin(phase*4)*.045);
    shape('#f27741',()=>{c.moveTo(-38,-3);c.bezierCurveTo(-55,-25,-28,-41,-30,-61);c.quadraticCurveTo(-18,-59,-17,-43);c.bezierCurveTo(-8,-60,1,-71,-3,-92);c.bezierCurveTo(19,-84,21,-59,17,-47);c.quadraticCurveTo(28,-54,29,-65);c.bezierCurveTo(49,-48,50,-15,35,-4);c.quadraticCurveTo(5,12,-38,-3);},'#d7613c',3);
    shape('#ffc350',()=>{c.moveTo(-21,-2);c.quadraticCurveTo(-30,-18,-17,-38);c.quadraticCurveTo(-12,-32,-12,-23);c.quadraticCurveTo(2,-36,3,-55);c.quadraticCurveTo(27,-33,16,-19);c.quadraticCurveTo(25,-23,26,-29);c.quadraticCurveTo(36,1,9,4);c.closePath();});
    ellipse(2,-7,10,7,'#ffe79b');c.restore();
  }
  function bell(x,y,t) {
    c.save();c.translate(x,y);c.rotate(Math.sin(t*3)*.09);ellipse(0,0,57,54,'#fff1ca');ellipse(0,27,8,10,'#a36e38');
    shape('#f9c45e',()=>{c.moveTo(-32,20);c.bezierCurveTo(-19,6,-30,-23,-8,-30);c.quadraticCurveTo(0,-42,9,-30);c.bezierCurveTo(31,-23,19,5,33,20);c.quadraticCurveTo(1,33,-32,20);},'#a67343',3);
    line([[-15,-8],[-11,-18]],'#fff0ae',4);c.restore();
  }
  function finish(w,h){c.save();c.globalAlpha=.45;c.fillStyle=grain;c.fillRect(0,0,w,h);c.restore();}
  return {scene,barn,duck,flowerBox,truck,flame,bell,finish,ellipse,line};
}
