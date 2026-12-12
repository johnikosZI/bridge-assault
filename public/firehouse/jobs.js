import {dinosaur,egg} from './dino-art.js';
import {JOBS} from './dino-words.js';
import {makeArt} from './art.js';
import {makeShiftArt, NAMES} from './shift.js';
import {toyPiece} from './toys.js';

const sunnyJobs={farm:'Put out the fires',bakery:'Bake the buns',harbor:'Float the boat',garden:'Water the flowers',rail:'Wash the train'};
export function jobName(place,call){
  if(place==='dino')return JOBS[call];
  return [sunnyJobs[place],'Wash the bubbles','Clean the lanterns'][call];
}

export function makeJobPicker(dialog,onPick){
  const row=dialog.querySelector('.jobs'),title=dialog.querySelector('h2');
  let place;
  const cards=[0,1,2].map(call=>{
    const button=document.createElement('button');
    button.type='button';
    const picture=document.createElement('canvas');
    picture.width=240;picture.height=156;picture.setAttribute('aria-hidden','true');
    const label=document.createElement('strong'),number=document.createElement('small');
    number.textContent='Level '+(call+1);
    button.append(number,picture,label);
    row.append(button);
    button.addEventListener('click',()=>{dialog.close();onPick(place,call);});
    const c=picture.getContext('2d');
    c.scale(2,2);
    const art=makeArt(c),shift=makeShiftArt(c,art);
    return {button,label,draw(){
      c.clearRect(0,0,120,78);
      if(place==='dino'){
        if(call===1)egg(c,60,39,.51,.55);
        else dinosaur(c,call===2?'rex':'triceratops',56,70,.238,1,call===2?'wave':'',.42);
      }else if(call===1){for(let i=0;i<3;i++)shift.foam(25+i*34,i===1?29:51,.24,0,i);}
      else if(call===2){
        c.save();c.scale(.53,.53);
        for(let i=0;i<3;i++)shift.lantern(40+i*73,i===1?49:88,1,0,i);
        c.restore();
      }
      else if(place==='garden'){art.flowerBox(60,58,1,0);}
      else if(place==='farm'){art.flame(60,67,.66,0);}
      else{toyPiece(c,place,false,60,39,70);}
    }};
  });
  dialog.querySelector('.back').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('keydown',e=>{
    if(!e.repeat && /^[1-3]$/.test(e.key)){e.preventDefault();cards[Number(e.key)-1].button.click();}
  });
  return function show(destination,stickers){
    place=destination;
    dialog.querySelector('#open-book').hidden=place!=='dino';
    title.textContent=NAMES[place].replace(/^the /,'').replace(/^./,ch=>ch.toUpperCase());
    cards.forEach(({button,label,draw},i)=>{
      label.textContent=jobName(place,i);
      const earned=Boolean(stickers&(1<<i));
      button.classList.toggle('earned',earned);
      button.setAttribute('aria-label','Level '+(i+1)+'. '+label.textContent+(earned?'. Sticker earned. Play again.':'.'));
      draw();
    });
    dialog.showModal();
  };
}
