import {sunPosition} from './outdoors.js';
import {puppy} from './pip.js';
const TAU = Math.PI * 2;
const cream = '#fff3cf', ink = '#233d51';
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
    c.font='900 '+size+'px Fredoka, ui-rounded, "Trebuchet MS", system-ui, sans-serif';c.fillText(text,x,y);
  }
  // A small repeating grain gives the painted pieces a common paper texture.
  const sheet=document.createElement('canvas');sheet.width=128;sheet.height=128;
  const gc=sheet.getContext('2d');let seed=31;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(let i=0;i<1900;i++){gc.fillStyle=rand()>.5?'rgba(93,58,41,.043)':'rgba(255,255,235,.12)';gc.fillRect(rand()*128,rand()*128,rand()*2+.6,rand()*1.8+.5);}
  const grain=c.createPattern(sheet,'repeat');
  function shade(y,end,top,bottom){
    const g=c.createLinearGradient(0,y,0,end);
    g.addColorStop(0,top);g.addColorStop(1,bottom);
    return g;
  }
  function cloud(x,y,s){
    c.save();c.translate(x,y);c.scale(s,s);
    box(-54,1,119,25,13,'#c2e8ee');
    for(const [cx,cy,r] of [[-34,4,21],[-12,-10,28],[15,-11,34],[40,-1,20],[56,8,14]])ellipse(cx,cy,r,r*.8,'#fffef5');
    box(-54,0,119,21,11,'#fffef5');c.restore();
  }
  function tree(x,y,s,col) {
    c.save();c.translate(x,y);c.scale(s,s);
    ellipse(0,3,49,9,'#539c6566');
    box(-8,-60,16,64,6,'#945839');box(-6,-55,6,56,3,'#c7804c');
    line([[0,-24],[-28,-54]],'#945839',7);
    for(const [dx,dy,r] of [[-21,-65,33],[21,-71,34],[-4,-101,38]]){
      ellipse(dx,dy,r,r,'#238474');ellipse(dx,dy-7,r-1,r-3,col);
      ellipse(dx-7,dy-21,r*.52,r*.28,'#a6d969');
    }
    for(const [dx,dy] of [[-30,-68],[24,-73],[3,-102]]){
      ellipse(dx,dy,5,6,'#ff8952');ellipse(dx-1,dy-2,2,2,'#ffe680');
    }
    c.restore();
  }
  function scene(w,h,t,home=false,night=false){
    const horizon=h*(home?.29:.51);
    c.fillStyle=night?shade(0,horizon,'#273976','#ae90cc'):shade(0,horizon,'#6bd1fa','#fffbd2');
    c.fillRect(0,0,w,h);
    const {x:sunX,y:sunY}=sunPosition(w,h,home);
    if(!night){
      const glow=c.createRadialGradient(sunX,sunY,22,sunX,sunY,96);
      glow.addColorStop(0,'#ffef8988');glow.addColorStop(1,'#fff5aa00');
      c.fillStyle=glow;c.fillRect(sunX-96,sunY-96,192,192);
      for(let i=0;i<12;i++){
        const a=i*TAU/12+Math.sin(t*.4)*.06;
        line([[sunX+Math.cos(a)*41,sunY+Math.sin(a)*41],[sunX+Math.cos(a)*48,sunY+Math.sin(a)*48]],'#ffed94',5);
      }
      ellipse(sunX,sunY,34,34,'#fff7bb');
      ellipse(sunX,sunY,31,31,shade(sunY-30,sunY+30,'#ffe554','#ffb238'));
      for(const side of [-1,1])ellipse(sunX+side*11,sunY-3,3,4,'#7b472d');
      c.beginPath();c.arc(sunX,sunY+2,8,.16*Math.PI,.84*Math.PI);c.strokeStyle='#9b512c';c.lineWidth=3;c.stroke();
      cloud(w*.8+Math.sin(t*.09)*9,h*.15,.74);cloud(w*.02,h*.26,.85);cloud(w*.94,horizon*.64,.57);
      if(!home)cloud(w*.33+Math.sin(t*.08)*12,h*.27,.5);
    }
    for(let i=0;i<9;i++){
      const r=w*(.125+.045*(i%3)),x=w*i/8;
      const y=horizon-(i%2?21:0);
      ellipse(x,y,r,Math.min(151,horizon*(.23+.055*(i%3))),i%2?'#68bfab':'#86cdb0');
    }
    shape(shade(horizon-70,h*.8,'#ace167','#68bc68'),()=>{
      c.moveTo(0,horizon-31);c.bezierCurveTo(w*.33,horizon-104,w*.67,horizon+16,w,horizon-64);
      c.lineTo(w,h);c.lineTo(0,h);
    });
    if(!home){
      const fy=h*.55;
      line([[0,fy-12],[w,fy-12]],'#d6ae75',10);
      line([[0,fy-14],[w,fy-14]],'#fff3c9',7);
      for(let x=2;x<w;x+=36)poly([[x,fy+6],[x,fy-26],[x+7,fy-32],[x+14,fy-26],[x+14,fy+6]],'#fff7d4');
    }
    tree(w*.026,h*.56,1.06,'#59b962');tree(w*.93,h*.54,1.22,'#4ab975');tree(w*.999,h*.57,.84,'#7cc84b');
    for(let i=0;i<60;i++){
      const x=((i*173+11)%997)/997*w,y=h*(.56+(i%7)*.021);
      if(Math.abs(x-w/2)<185)continue;
      const k=2+i%4;
      line([[x-5,y-k],[x,y],[x+4,y-k-2]],'#489c59',2);
      if(i%3===0){
        for(let j=0;j<5;j++)ellipse(x+Math.sin(j*1.257)*4,y-9+Math.cos(j*1.257)*4,3,3,i%2?'#fff6cc':'#ff9579');
        ellipse(x,y-9,3,3,'#ffbe24');
      }
    }
    shape('#e7a968',()=>{c.moveTo(0,h*.76);c.quadraticCurveTo(w*.49,h*.61,w,h*.70);c.lineTo(w,h);c.lineTo(0,h);});
    shape(shade(h*.7,h,'#ffdfa0','#ffcd85'),()=>{c.moveTo(0,h*.777);c.quadraticCurveTo(w*.47,h*.645,w,h*.717);c.lineTo(w,h);c.lineTo(0,h);});
    for(let i=0;i<42;i++){const x=((i*197+11)%997)/997*w,y=h*(.794+(i%9)*.023);ellipse(x,y,4+i%6,2+i%2,i%2?'#efb36c':'#ffebaf');}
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
  function wheel(x,spin){
    c.save();c.translate(x,-17);c.rotate(spin);
    ellipse(0,0,26,26,'#192b42');ellipse(0,0,22,22,'#344756');
    for(let i=0;i<10;i++){c.rotate(TAU/10);box(-2,-25,4,4,1,'#26384a');}
    ellipse(0,0,17,17,'#d4ecec');ellipse(0,0,14,14,'#7195a0');ellipse(0,0,10,10,'#fff3c1');
    ellipse(0,0,7,7,'#ed4126');ellipse(-2,-2,2,2,'#ffae79');
    for(let i=0;i<6;i++){c.rotate(TAU/6);ellipse(0,12.3,1.4,1.4,'#fff');}
    c.restore();
  }
  function truck(x,y,s=1,angle=-Math.PI/2,bob=0,t=0,spin=0) {
    c.save();c.translate(x,y);c.scale(s,s);
    ellipse(0,6,146,13,'#a45d3940');ellipse(0,6,115,8,'#864d3950');
    c.translate(0,bob);
    const red=shade(-96,-34,'#ff6042','#db2330');
    const chrome=shade(-36,-21,'#faffed','#7faec4');
    box(-133,-56,264,36,9,'#8b2832',ink);
    box(-133,-96,171,66,9,red,'#912e30');box(-129,-94,159,4,2,'#ffb398');
    box(-130,-52,165,9,2,'#ffca31');box(-130,-52,165,3,1,'#fff5b5');
    box(-122,-86,53,30,5,'#94b7bc',ink);
    for(let i=0;i<4;i++)line([[-117,-81+i*6],[-75,-81+i*6]],'#e2f4ec',3);
    ellipse(-39,-72,21,21,'#90252a');
    for(const r of [17,12,7]){
      c.beginPath();c.arc(-39,-72,r,0,TAU);c.strokeStyle='#ffc359';c.lineWidth=3.6;c.stroke();
    }
    ellipse(-39,-72,4,4,'#fff0b3');
    for(let j=0;j<2;j++){ellipse(6+j*15,-77,6,6,ink);ellipse(6+j*15,-77,4,4,'#e8fdf3');}
    box(-5,-65,33,5,2,'#af1f2f');
    shape(red,()=>{c.moveTo(30,-33);c.lineTo(30,-103);c.quadraticCurveTo(30,-119,45,-119);c.lineTo(85,-119);c.quadraticCurveTo(97,-119,102,-102);c.lineTo(115,-76);c.lineTo(128,-73);c.quadraticCurveTo(135,-71,135,-54);c.lineTo(135,-33);c.closePath();},'#912e30');
    box(28,-122,69,10,5,cream,'#a33129');
    const window=[[41,-108],[89,-108],[104,-78],[41,-78]];
    poly(window,shade(-108,-78,'#417899','#9de3ee'),ink);
    c.save();c.clip();line([[85,-82],[94,-103]],'#d3f6fb',4);
    puppy(c,64,-90+Math.sin(t*3)*.8,.345,t);c.restore();
    line([[41,-76],[104,-76]],'#ffb697',2);
    box(38,-51,92,7,2,'#ffcd39');box(41,-71,12,4,2,ink);
    poly([[62,-70],[81,-70],[80,-56],[71,-50],[63,-56]],cream,'#a72f2a');
    label('1',71,-60,15,'#ed3431');
    box(118,-68,15,12,4,'#ffe583','#af3d31');box(121,-66,11,6,3,'white');
    for(let i=0;i<2;i++)box(111,-53+i*6,22,4,2,ink);
    box(-139,-35,28,13,5,chrome,ink);box(102,-35,38,13,5,chrome,ink);
    box(-45,-35,90,11,4,chrome,ink);
    for(const dx of [-81,82]){
      c.beginPath();c.arc(dx,-17,28,Math.PI*1.055,Math.PI*1.945);
      c.strokeStyle='#952730';c.lineWidth=6;c.stroke();wheel(dx,spin);
    }
    for(let a=-122;a<20;a+=20)line([[a,-113],[a+5,-100]],'#537286',5);
    for(const v of [-100,-114]){line([[-130,v],[20,v]],ink,6);line([[-130,v-1],[20,v-1]],'#bedce5',3);}
    box(50,-138,24,16,7,'#f72c39',ink);box(53,-135,6,10,3,'#ffac91');box(48,-124,28,5,2,ink);
    if(t && spin){
      const glow=c.createRadialGradient(62,-132,1,62,-132,24);
      glow.addColorStop(0,'rgba(255,255,180,'+(.56+.35*Math.sin(t*6))+')');glow.addColorStop(1,'#ff422800');
      box(37,-157,50,50,5,glow);
    }
    c.translate(-13,-119);ellipse(0,2,16,9,ink);c.rotate(angle);
    box(-3,-6,29,12,5,'#ffc247','#955437');box(19,-9,10,18,3,'#ffe894','#955437');
    box(5,-5,12,3,1,'#ffedbb');c.restore();
  }
  function flame(x,y,f,phase) {
    c.save();c.translate(x,y);c.scale(f,f);
    ellipse(0,2,42,8,'rgba(223,134,63,.28)');c.rotate(Math.sin(phase*4)*.045);
    shape(shade(-90,0,'#ff8631','#f53723'),()=>{c.moveTo(-38,-3);c.bezierCurveTo(-55,-25,-28,-41,-30,-61);c.quadraticCurveTo(-18,-59,-17,-43);c.bezierCurveTo(-8,-60,1,-71,-3,-92);c.bezierCurveTo(19,-84,21,-59,17,-47);c.quadraticCurveTo(28,-54,29,-65);c.bezierCurveTo(49,-48,50,-15,35,-4);c.quadraticCurveTo(5,12,-38,-3);},'#cb3721',3);
    shape('#ffcb29',()=>{c.moveTo(-21,-2);c.quadraticCurveTo(-30,-18,-17,-38);c.quadraticCurveTo(-12,-32,-12,-23);c.quadraticCurveTo(2,-36,3,-55);c.quadraticCurveTo(27,-33,16,-19);c.quadraticCurveTo(25,-23,26,-29);c.quadraticCurveTo(36,1,9,4);c.closePath();});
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
