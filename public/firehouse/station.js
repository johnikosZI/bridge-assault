import {wordmark} from './pip.js';

const labels={dino:'Dinos',farm:'Farm',bakery:'Bakery',harbor:'Harbor',garden:'Garden',rail:'Train'};
export function stationLayout(w,h){
  const twoRows=h>=885 && w<=600;
  const columns=twoRows?3:6;
  const stride=Math.min((w-12)/columns,211);
  const bottom=h*.76-296;
  const heading=twoRows?Math.max(195,h*.156):h*.156;
  const rowHeight=Math.min(stride*1.02,(bottom-heading)/(twoRows?2:1));
  const top=bottom-rowHeight*(twoRows?2:1);
  const titleScale=Math.min(.99,(top-13)/126,(w-190)/450);
  const titleY=twoRows?Math.max(top*.51,h>=1150?130:148):top*.51;
  return {columns,stride,rowHeight,top,bottom,titleScale,titleY};
}

export function makeStation(c,art,shift,miniature){
  function road(x,y,tx,ty,width){
    for(const [weight,color] of [[width+6,'#c99255'],[width,'#ffe2a0']]){
      c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x,ty-35,tx,y+32,tx,ty);
      c.strokeStyle=color;c.lineWidth=weight;c.stroke();
    }
  }
  function landscape(w,h,plots){
    const {columns,bottom}=stationLayout(w,h);
    const homeY=h*.76-156;
    for(const {x,y} of plots){
      road(x,y,w/2,homeY,columns===3?31:24);
    }
    for(let i=0;i<20;i++){
      const x=w*((i*73+4)%101)/101,y=bottom+18+i*11%90;
      if(Math.abs(x-w/2)<235)continue;
      art.ellipse(x,y,14,6,'#53ab62');
      art.ellipse(x+6,y-3,9,7,'#72cc5b');
      art.ellipse(x,y-7,4,4,i%2?'#fff2a4':'#fffdef');
    }
  }
  function places(w,h,plots,pages,pressed,t,talking){
    const {titleY,titleScale}=stationLayout(w,h);
    wordmark(c,w/2,titleY,titleScale,t,talking);
    for(const tile of plots){
      const {place,x,y,half,bottom,scale}=tile;
      c.save();c.translate(x,y+(pressed===place?5:0));
      const ry=(bottom-y)*.66;
      art.ellipse(0,ry*.64,half,ry+2,'#45734759');
      art.ellipse(0,6,half,ry,'#96663e');
      art.ellipse(0,3,half,ry,'#e8a54b');
      art.ellipse(0,-2,half,ry,'#fff8d9');
      art.ellipse(0,-3,half-4,ry-3,'#8bce55');
      miniature(place,0,-4,scale);
      const bar=Math.min(half*.95,80),textSize=bar*.24+2;
      c.fillStyle='#275678';c.beginPath();c.roundRect(-bar,4,bar*2,bar*.4+3,bar*.23);c.fill();
      c.fillStyle='#fff8de';c.beginPath();c.roundRect(-bar,1,bar*2,bar*.4+3,bar*.23);c.fill();
      c.fillStyle='#204765';c.textAlign='center';c.textBaseline='middle';
      c.font='700 '+textSize+'px Fredoka,system-ui';
      c.fillText(labels[place],-bar*.33,bar*.20+2,bar*1.09);
      for(let i=0;i<3;i++){
        const px=bar*(.31+i*.255),py=bar*.2+2;
        if(pages[place]&(1<<i))shift.sticker(px,py,bar*.132,i,true);
        else shift.star(px,py,bar*.135,'#c4c9b8');
      }
      c.restore();
    }
  }
  return {landscape,places};
}
