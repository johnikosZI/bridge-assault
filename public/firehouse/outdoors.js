export function sunPosition(w,h,home){
  return {x:home && w<=600 && h<1150?50:w*.18,y:h*.16};
}

// Water leaves a trail where it lands, so a sweeping finger can grow a whole patch.
export function makeOutdoors(ctx, art, sounds, still) {
  const flowers = [];
  const petals = ['#ef917f', '#ae99d5', '#f6ce63', '#eeacc2'];
  let sun = 0, rainbow = 0, nextChime = 0, nextPlop = 0;
  function reset() {
    flowers.length = 0;
    sun = 0;
    rainbow = 0;
  }
  function update(point, ground, w, h, time, dt, home, night) {
    const {x,y}=sunPosition(w,h,home);
    const sunny = !night && point && Math.hypot(point.x-x, point.y-y) <= 48;
    if (sunny) {
      if (sun === 0 && time >= nextChime) { sounds.sunshine(); nextChime = time+1.6; }
      sun = 1;
      rainbow = Math.min(1, rainbow+dt*2.5);
    } else {
      sun = Math.max(0, sun-dt*.5);
      rainbow = Math.max(0, rainbow-dt*.28);
    }
    for (const f of flowers) {
      f.open = Math.min(f.goal, f.open+dt*2.4);
      f.ripple = Math.max(0, f.ripple-dt*1.8);
    }
    if (sunny || !point || !ground) return Boolean(sunny);
    let f = flowers.find(f => Math.hypot(point.x-f.x*w,point.y-f.y*h)<37);
    if (!f) {
      if (flowers.length >= 28) flowers.shift();
      f = {x:point.x/w, y:point.y/h, open:.08, goal:.58, ripple:1, color:petals[Math.floor(time*7)%4]};
      flowers.push(f);
      if (time>=nextPlop) { sounds.puddle(1); nextPlop=time+.38; }
    }
    f.goal=Math.min(1, f.goal+dt*1.45);
    if (f.ripple===0) f.ripple=1;
    return true;
  }
  function draw(w,h,home) {
    ctx.save();
    for (const f of flowers) {
      const x=f.x*w, y=f.y*h, rise=f.open*62;
      art.ellipse(x,y,21+f.open*9,6,'#8abfc1');
      if (f.ripple>0) {
        ctx.globalAlpha=f.ripple;
        ctx.beginPath();ctx.ellipse(x,y,11+(1-f.ripple)*25,3+(1-f.ripple)*5,0,0,Math.PI*2);
        ctx.strokeStyle='#d3efde';ctx.lineWidth=2;ctx.stroke();ctx.globalAlpha=1;
      }
      art.line([[x,y-1],[x-3,y-rise*.56],[x,y-rise]],'#548366',4);
      art.ellipse(x-6,y-rise*.45,8,4,'#7aa579');
      const r=2+f.open*5;
      for (let i=0;i<5;i++) {
        const a=i*Math.PI*2/5;
        art.ellipse(x+Math.cos(a)*r,y-rise+Math.sin(a)*r,r,r,f.color);
      }
      art.ellipse(x,y-rise,r*.69,r*.69,'#ffeba3');
    }
    if (sun>0 || rainbow>0) {
      const {x,y}=sunPosition(w,h,home);
      ctx.globalAlpha=rainbow*.86;
      const radius=Math.min(w*.16,94), cx=x+radius+25;
      for (const [i,color] of ['#ec947e','#f4bf6c','#f5e398','#95c79c','#82bdd1'].entries()) {
        ctx.beginPath();ctx.arc(cx,y+7,radius-i*5,Math.PI,Math.PI*(1+(still?1:rainbow)));
        ctx.lineWidth=5.5;ctx.strokeStyle=color;ctx.stroke();
      }
      ctx.globalAlpha=sun;
      for(const side of [-1,1]) {
        ctx.beginPath();ctx.arc(x+side*11,y-3,4,Math.PI,2*Math.PI);
        ctx.strokeStyle='#845e46';ctx.lineWidth=3;ctx.stroke();
        art.ellipse(x+side*18,y+5,4,2.5,'#f3ab79');
      }
      ctx.beginPath();ctx.arc(x,y+3,9,.12*Math.PI,.88*Math.PI);ctx.stroke();
    }
    ctx.restore();
  }
  return {update,draw,reset};
}
