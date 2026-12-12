import {PAGES,WORDS,title} from './dino-words.js';
import {wordPicture} from './valley.js';
import {DINO_LINES} from './dino-lines.js';

export function makeBook(dialog,sounds,progress,reduced,toggleSound){
  const grid=dialog.querySelector('.word-grid');
  const tabs=[...dialog.querySelectorAll('nav button')];
  let selected,frame,readingSentence,resetPicture;
  const caption=dialog.querySelector('.sr');
  const speaker=dialog.querySelector('#book-sound');
  speaker.append(document.querySelector('#sound svg').cloneNode(true));
  let current=['book'];
  function soundState(){
    speaker.setAttribute('aria-pressed',String(sounds.speechOn));
    speaker.setAttribute('aria-label',sounds.speechOn?'Mute sound':'Turn on sound and Pip’s voice');
  }
  speaker.addEventListener('click',()=>{
    toggleSound();soundState();
    if(sounds.speechOn){sounds.wake();sounds.speakDino(...current);}
  });
  function pictureTab(tab,index){
    const picture=document.createElement('canvas');
    picture.width=108;picture.height=74;
    picture.setAttribute('aria-hidden','true');
    wordPicture(picture.getContext('2d'),['triceratops','egg','wave'][index],54,36,84,.4);
    tab.prepend(picture);
  }
  tabs.forEach(pictureTab);
  function stop(){
    cancelAnimationFrame(frame);
    if(selected){
      selected.classList.remove('selected');
      resetPicture(.61);
    }
    selected=null;caption.textContent='';
    sounds.quiet();
  }
  function page(index){
    stop();current=['book'];
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===index)));
    grid.replaceChildren();
    for(const word of PAGES[index]){
      const number=WORDS.indexOf(word)+1;
      const button=document.createElement('button'),picture=document.createElement('canvas');
      const label=document.createElement('strong'),badge=document.createElement('small');
      badge.textContent=number;label.textContent=title(word);
      const found=progress.known.has(word);
      button.classList.toggle('found',found);
      button.setAttribute('aria-label',number+'. '+DINO_LINES[word][2]+(found?' Collected.':''));
      picture.width=248;picture.height=184;
      picture.setAttribute('aria-hidden','true');
      const c=picture.getContext('2d');
      function draw(t){
        c.clearRect(0,0,248,184);
        c.textAlign='center';
        wordPicture(c,word,124,99,173,t);
      }
      draw(.61);
      button.addEventListener('click',()=>{
        readingSentence=selected===button && !readingSentence;
        stop();sounds.wake();
        selected=button;resetPicture=draw;button.classList.add('selected');
        current=readingSentence?['use_'+word]:['n'+number,word];
        if(readingSentence)caption.textContent=DINO_LINES[current[0]][2];
        sounds.speakDino(...current);
        if(reduced)return;
        const start=performance.now();
        function animate(now){
          const t=Math.max(0,now-start)*.001;
          if(t>=3.1){draw(.61);return;}
          draw(t);frame=requestAnimationFrame(animate);
        }
        frame=requestAnimationFrame(animate);
      });
      button.append(badge,picture,label);grid.append(button);
    }
    dialog.scrollTop=0;
  }
  tabs.forEach((tab,i)=>tab.addEventListener('click',()=>{page(i);sounds.wake();sounds.pipe(i);}));
  dialog.querySelector('.back').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',stop);
  return function open(index=0){
    progress.sync();sounds.wake();
    dialog.querySelector('output').textContent=progress.known.size+' / '+WORDS.length;
    page(index);soundState();dialog.showModal();sounds.speakDino(...current);
  };
}
