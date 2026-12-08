// Paint stays in truck-local coordinates, so the same marks travel around town.
export const PAINTS=['#df795f','#e7b052','#81ac7c','#65aeb9','#a088bf'];
const key='splash-ding-truck-paint-v1';
export function makeTruckPaint(c){
  let marks=[],selected=-1,dirty=false;
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(saved))marks=saved.slice(-180).filter(m=>Array.isArray(m)&&m.length===3&&m.every(Number.isFinite)&&Number.isInteger(m[2])&&PAINTS[m[2]]);
  }catch{}
  function save(){
    if(!dirty)return;
    try{localStorage.setItem(key,JSON.stringify(marks));dirty=false;}catch{}
  }
  function inside(x,y){
    return (x>=-124&&x<=28&&y>=-92&&y<=-37) || (x>=37&&x<=123&&y>=-76&&y<=-40)
      || Math.hypot(x+81,y+17)<16 || Math.hypot(x-82,y+17)<16;
  }
  function coat(x,y){
    if(selected<0 || !inside(x,y))return;
    const last=marks.at(-1);
    if(last && last[2]===selected && Math.hypot(x-last[0],y-last[1])<6)return;
    marks.push([Math.round(x),Math.round(y),selected]);
    if(marks.length>180)marks.shift();
    dirty=true;
  }
  function draw(x,y,s){
    if(!marks.length)return;
    c.save();c.translate(x,y);c.scale(s,s);c.beginPath();
    c.roundRect(-124,-92,152,55,5);c.roundRect(37,-76,86,36,5);
    for(const cx of [-81,82]){c.moveTo(cx+15,-17);c.arc(cx,-17,15,0,2*Math.PI);}
    c.clip();c.globalAlpha=.83;
    for(const [mx,my,color] of marks){
      c.fillStyle=PAINTS[color];c.beginPath();c.arc(mx,my,9,0,2*Math.PI);c.fill();
    }
    c.restore();
  }
  return {draw,coat,save,select(color){selected=color;},rinse(){selected=-1;if(marks.length){marks=[];dirty=true;save();}},get color(){return PAINTS[selected];}};
}
