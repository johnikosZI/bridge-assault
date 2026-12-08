// Painted wooden pieces used on the rescue play table and in the station parade.
export function toyPiece(c,place,dock,x,y,size,t=0){
  c.save();c.translate(x,y);c.scale(size/64,size/64);c.lineJoin='round';c.lineCap='round';
  function oval(x,y,a,b,color){
    c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function block(x,y,w,h,r,color){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
  }
  function line(points,color,width){
    c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function poly(points,color){
    c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);
    c.closePath();c.fillStyle=color;c.fill();
  }
  if(place==='farm'){
    if(dock){
      oval(0,7,27,13,'#ab7849');oval(0,2,23,8,'#745841');
      for(let i=-2;i<=2;i++)line([[i*9-5,10],[i*9+7,4]],'#dfaf64',3);
      oval(-9,-1,5,7,'#fff1cd');
    }else{
      oval(0,9,21,13,'#e7a643');poly([[-12,5],[-28,-4],[-23,12]],'#e7a643');
      oval(6,-7,14,14,'#ffda65');oval(-6,7,11,6,'#f7c24f');
      poly([[16,-7],[30,-3],[17,2]],'#e57e43');oval(10,-10,2.2,2.2,'#355052');
    }
  }else if(place==='bakery'){
    if(dock){
      c.beginPath();c.arc(0,-2,16,Math.PI,Math.PI*2);c.strokeStyle='#a97748';c.lineWidth=5;c.stroke();
      poly([[-29,0],[29,0],[22,19],[-22,19]],'#be8a52');block(-29,-3,58,8,3,'#f6d495');
      for(let i=-2;i<=2;i++)line([[i*9,5],[i*8,16]],'#dfb27a',2);
    }else{
      oval(0,3,26,16,'#bc7b43');oval(-1,-1,24,15,'#e9ae64');
      for(let i=-1;i<=1;i++)line([[i*12-4,-6],[i*12+1,-11]],'#fff0bc',4);
    }
  }else if(place==='harbor'){
    if(dock){
      c.beginPath();c.arc(0,1,19,0,Math.PI*2);c.strokeStyle='#fff0cd';c.lineWidth=11;c.stroke();
      for(let i=0;i<4;i++){c.beginPath();c.arc(0,1,19,i*Math.PI/2,i*Math.PI/2+.63);c.strokeStyle='#d96c55';c.stroke();}
    }else{
      poly([[-29,7],[29,7],[17,20],[-19,20]],'#cc644c');line([[-27,7],[27,7]],'#fff2cf',4);
      line([[0,5],[0,-26]],'#715342',3);
      poly([[-2,-24],[-22,2],[-2,2]],'#f2c354');poly([[3,-17],[21,2],[3,2]],'#fff0ce');
    }
  }else if(place==='garden'){
    if(dock){
      line([[0,2],[0,23]],'#4f896a',4);oval(6,15,7,3,'#66a779');
      for(let i=0;i<6;i++){const a=i*Math.PI/3;oval(Math.cos(a)*11,Math.sin(a)*11-5,8,8,'#fff5d1');}
      oval(0,-5,8,8,'#e5a849');
    }else{
      const wing=14+Math.sin(t*5)*2;
      for(const side of [-1,1]){
        oval(side*14,-8,wing,13,'#bc7463');oval(side*13,-8,wing*.74,9,'#efa861');
        oval(side*11,9,10,10,'#76b4bb');oval(side*14,-7,4,4,'#fff0c8');
      }
      oval(0,0,4,14,'#53615b');line([[0,-9],[-5,-18]],'#53615b',2);line([[1,-9],[6,-18]],'#53615b',2);
    }
  }else if(dock){
    block(-22,-3,44,21,2,'#e5be80');poly([[-29,-3],[0,-23],[29,-3]],'#6d9a9a');
    block(-12,3,9,12,2,'#769a98');block(4,1,9,18,2,'#997351');block(-27,18,54,5,2,'#927e68');
  }else{
    block(-24,-4,43,15,5,'#c76850');block(-24,-20,18,22,3,'#538f90');
    block(-20,-16,9,8,2,'#e6edcb');block(-27,-22,24,5,2,'#ebbc6a');block(9,-17,7,15,2,'#5a7573');
    block(6,-19,13,5,2,'#416568');block(-24,8,52,6,3,'#5b7876');
    for(const px of [-15,0,15]){oval(px,14,7,7,'#475a59');oval(px,14,3,3,'#f0cd8d');}
  }
  c.restore();
}
