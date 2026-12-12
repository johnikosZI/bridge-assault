// The order doubles as the page order in the talking book. Save names, not
// offsets, so shuffling pictures or adding pages never moves a child's stamps.
export const WASH = [
  { species:'triceratops', spots:{horn:[149,-214],beak:[200,-111],tail:[-157,-113]} },
  { species:'stegosaurus', spots:{plates:[-47,-216],foot:[53,-25],tail:[-164,-119]} },
  { species:'brachiosaurus', spots:{neck:[90,-176],belly:[-30,-81],foot:[54,-25]} }
];
export const BABY = [
  ['leaf','water','nest'],
  ['berry','ball','blanket'],
  ['brush','hat','drum']
];
export const MOVES = ['stomp','jump','roar','sleep','splash','wiggle','spin','blink','wave','stretch'];
export const PAGES = [
  [...new Set(WASH.flatMap(d=>[d.species,...Object.keys(d.spots)]))],
  ['egg',...BABY.flat()],
  MOVES
];
export const WORDS = PAGES.flat();
export const JOBS = ['Dino wash','Hatch & help','Dino dance'];
export const title = word=>word==='rex'?'T. rex':word[0].toUpperCase()+word.slice(1);

function shuffle(items,random){
  const copy=[...items];
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}

// Each replay prioritizes words still missing, while the objects on the
// screen keep changing places. A round lasts a few actions, never 30 taps.
export function planRound(call,known,previous=-1,random=Math.random){
  if(call===2){
    const pool=shuffle(MOVES,random).sort((a,b)=>Number(known.has(a))-Number(known.has(b)));
    return {species:'rex',targets:pool.slice(0,4)};
  }
  const groups=call===0?WASH.map(d=>[d.species,...Object.keys(d.spots)]):BABY;
  const score=i=>groups[i].filter(word=>!known.has(word)).length;
  const order=[1,2,3].map(offset=>(previous+offset)%groups.length);
  const index=order.sort((a,b)=>score(b)-score(a))[0];
  if(call===0){
    const {species,spots}=WASH[index];
    return {index,species,spots,targets:shuffle(Object.keys(spots),random)};
  }
  return {index,species:WASH[index].species,targets:['egg',...BABY[index]]};
}

export function choicesFor(call,word,random=Math.random){
  if(!call || word==='egg')return [];
  const others=shuffle(PAGES[call].filter(w=>w!==word && w!=='egg'),random);
  return shuffle([word,...others.slice(0,2)],random);
}

// Keep the original 15-sticker parade independent. The album generation
// ties the extra pages to the existing parental reset, including other tabs.
const storageKey='splash-ding-dino-book-v1';
export function openBookProgress(album){
  const known=new Set(),last=[-1,-1];
  let stickers=0,generation=album.generation;
  function sync(){
    if(generation!==album.generation){
      known.clear();stickers=0;last.fill(-1);generation=album.generation;
    }
    try{
      const saved=JSON.parse(localStorage.getItem(storageKey));
      if(saved?.generation!==generation)return;
      for(const word of WORDS)if(saved.words?.includes(word))known.add(word);
      stickers|=saved.stickers&7;
      for(const i of [0,1])if([0,1,2].includes(saved.last?.[i]))last[i]=saved.last[i];
    }catch{ /* Storage is optional. */ }
  }
  sync();
  function save(){
    try{localStorage.setItem(storageKey,JSON.stringify({generation,words:[...known],stickers,last}));}catch{}
  }
  return {
    known,sync,get stickers(){return stickers;},
    start(call){
      sync();
      const round=planRound(call,known,last[call]);
      if(call!==2){last[call]=round.index;save();}
      return round;
    },
    discover(words,finishedCall){
      sync();
      const before=known.size;
      for(const word of words)if(WORDS.includes(word))known.add(word);
      if(finishedCall!==undefined)stickers|=1<<finishedCall;
      save();
      return before<WORDS.length && known.size===WORDS.length;
    }
  };
}
