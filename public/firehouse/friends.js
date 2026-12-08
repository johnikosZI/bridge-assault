import { toyPiece } from './toys.js';
// Free-play reward for a finished call. The same drag carries a different toy at each stop.
export const FRIENDS = {
  farm:   {color:'#8dcdb4', invite:'Help the ducklings', action:'Tap a nest or drag the duck to it.'},
  bakery: {color:'#ebb78f', invite:'Deliver the buns', action:'Tap a basket or drag a bun to it.'},
  harbor: {color:'#87cbd6', invite:'Sail the boat', action:'Tap a buoy or drag the boat to it.'},
  garden: {color:'#b6cf85', invite:'Fly the butterfly', action:'Tap a flower or drag the butterfly to it.'},
  rail:   {color:'#aac5cf', invite:'Drive the train', action:'Tap a platform or drag the train to it.'}
};
export function dockPositions(w,h){
  const stride=Math.min(w*.29,208);
  return [-1,0,1].map((side,i)=>({x:w/2+side*stride,y:h*.55+(i===1?-54:20)}));
}
export function drawFriends(c,art,place,w,h,friends,t){
  const {color}=FRIENDS[place],docks=dockPositions(w,h);
  const left=docks[0].x-69,top=h*.55-128,width=docks[2].x-left+69;
  c.save();c.fillStyle='#ffedbf';c.strokeStyle='#ba925f';c.lineWidth=4;
  c.beginPath();c.roundRect(left,top,width,240,46);c.fill();c.stroke();
  c.fillStyle=color;c.beginPath();c.roundRect(left+8,top+8,width-16,224,39);c.fill();
  // The table surface matches the toy: rails, water, meadow, or picnic cloth.
  c.save();c.beginPath();c.roundRect(left+8,top+8,width-16,224,39);c.clip();
  if(place==='bakery'){
    c.globalAlpha=.28;c.fillStyle='#fff5d6';
    for(let x=left;x<left+width;x+=42)c.fillRect(x,top,13,240);
    for(let y=top;y<top+240;y+=42)c.fillRect(left,y,width,13);
  }else if(place==='rail'){
    for(let i=0;i<16;i++)art.line([[left+i*width/15,top+149],[left+i*width/15+6,top+174]],'#967552',6);
    for(const y of [top+152,top+169])art.line([[left,y],[left+width,y]],'#647c79',4);
  }else{
    for(let i=0;i<15;i++){
      const x=left+24+(i*79)%(width-48),y=top+26+(i*47)%184;
      if(place==='garden'){art.ellipse(x,y,6,3,'#88ac70');art.ellipse(x+5,y-4,3,6,'#88ac70');}
      else art.line([[x-7,y],[x,y+2],[x+8,y-1]],'#bfdfcd',2.5);
    }
  }
  c.restore();
  c.beginPath();c.moveTo(docks[0].x,docks[0].y);
  c.quadraticCurveTo(w/2-65,top+41,w/2,docks[1].y);
  c.quadraticCurveTo(w/2+65,top+41,docks[2].x,docks[2].y);
  c.strokeStyle='#fff0be';c.lineWidth=17;c.stroke();
  const next=friends.docked.indexOf(false);
  for(let i=0;i<3;i++){
    const {x,y}=docks[i],done=friends.docked[i];
    if(i===next){
      const wave=Math.sin(t*3)*4;
      c.beginPath();c.ellipse(x,y+6,50+wave,29+wave,0,0,Math.PI*2);
      c.strokeStyle='#376d72';c.lineWidth=5;c.stroke();
      c.strokeStyle='#fff3b8';c.lineWidth=2;c.stroke();
    }
    art.ellipse(x,y+9,45,24,done?'#f6cf7c':'#f5e8bb');
    toyPiece(c,place,true,x,y-7,60,t);
    if(done)toyPiece(c,place,false,x+23,y-29,39,t);
    else art.ellipse(x,y+24,5+Math.sin(t*3+i),4,'#fff6cf');
  }
  // Lift the character above the spray, where a hand cannot cover its arrival.
  let x=left+friends.x*width,y=top+friends.y*240;
  if(!friends.touched && friends.age<1.8 && t!==0){
    const peek=Math.sin(Math.PI*Math.min(1,friends.age/1.8))**2*.48;
    x+=(docks[0].x-x)*peek;y+=(docks[0].y-y)*peek;
  }
  art.ellipse(x,y+5,20,6,'#6e9ca0');
  toyPiece(c,place,false,x,y-51+Math.sin(t*3)*3,75,t);
  c.restore();
}
export function moveFriend(friends,point,w,h,dt){
  const docks=dockPositions(w,h),left=docks[0].x-69,width=docks[2].x-left+69,top=h*.55-128;
  const clamp=n=>Math.max(.05,Math.min(.95,n));
  const x=clamp((point.x-left)/width),y=clamp((point.y-top)/240);
  const follow=1-Math.exp(-dt*12);
  friends.x+=(x-friends.x)*follow;friends.y+=(y-friends.y)*follow;
  return docks.findIndex(d=>Math.hypot(point.x-d.x,point.y-d.y)<72);
}
