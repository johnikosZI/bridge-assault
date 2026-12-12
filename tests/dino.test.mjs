import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {voiceTrack} from '../public/firehouse/voice-clips.js';
import assert from 'node:assert/strict';
import {DINO_LINES} from '../public/firehouse/dino-lines.js';
import {LINES} from '../public/firehouse/lines.js';
import {PAGES,WORDS,WASH,choicesFor,openBookProgress} from '../public/firehouse/dino-words.js';
import {stage,makeDinoGame} from '../public/firehouse/dino.js';
import {narrator} from '../public/firehouse/narration.js';

test('each picture has a number, name, example sentence and playable clue',()=>{
  assert.deepEqual(PAGES.map(p=>p.length),[10,10,10]);
  assert.equal(new Set(WORDS).size,30);
  let end=0;
  for(const [offset,duration,text] of Object.values(DINO_LINES)){
    assert.ok(offset>=end && duration>0 && text.length>0);
    end=offset+duration;
  }
  for(const [i,word] of WORDS.entries()){
    assert.ok(DINO_LINES['n'+(i+1)]);
    assert.ok(DINO_LINES[word][2].toLowerCase().includes(word));
    assert.ok(DINO_LINES['use_'+word][2].toLowerCase().includes(word));
    if(!WASH.some(d=>d.species===word))assert.ok(DINO_LINES[(i<10?'wash_':'ask_')+word]);
    for(const random of [()=>0,()=>.42,()=>.99999]){
      const page=Math.floor(i/10);
      const cards=choicesFor(page,word,random);
      if(page===0 || word==='egg')assert.deepEqual(cards,[]);
      else{
        assert.equal(cards.length,3);
        assert.equal(new Set(cards).size,3);
        assert.ok(cards.includes(word) && !cards.includes('egg'));
        assert.ok(cards.every(option=>PAGES[page].includes(option)));
      }
    }
  }
});

test('three short visits per game cover the book, reload safely and preserve the original stickers',t=>{
  const store=new Map([['splash-ding-neighborhood-v1','{"rail":7}']]);
  globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  t.after(()=>delete globalThis.localStorage);
  const album={generation:''};
  const book=openBookProgress(album);
  let complete=0;
  for(const level of [2,1,0]){
    for(let visit=0;visit<3;visit++){
      const round=book.start(level);
      assert.ok(round.targets.length<=4);
      assert.equal(new Set(round.targets).size,round.targets.length);
      const learned=[...round.targets];
      if(!level)learned.push(round.species);
      if(book.discover(learned,level))complete++;
      assert.deepEqual(openBookProgress(album).known,book.known);
    }
    assert.ok(PAGES[level].every(word=>book.known.has(word)));
  }
  assert.equal(complete,1);
  assert.equal(book.stickers,7);
  assert.equal(book.discover(WORDS,0),false);
  assert.equal(store.get('splash-ding-neighborhood-v1'),'{"rail":7}');
  album.generation='fresh';
  book.sync();
  assert.equal(book.known.size,0);
  assert.equal(book.stickers,0);
  assert.equal(openBookProgress(album).known.size,0);
});

test('a missed picture has a name, gives another chance and never counts as a correct answer',()=>{
  const calls=[],words=[];
  const progress={start:()=>({species:'rex',targets:['jump','blink']}),discover:w=>words.push(...w)};
  const audio={speakDino:(...clips)=>calls.push(clips),dinoEffect(){},talking:()=>false};
  let options;
  const game=makeDinoGame({},null,null,null,audio,progress,msg=>{
    options=[...msg.matchAll(/\d\. (\w+)\./g)].map(m=>m[1].toLowerCase());
  },()=>{},false);
  game.start(2);
  assert.deepEqual(calls[0],['rex','ask_jump']);
  const a=stage(550,960,2);
  const other=options.findIndex(w=>w!=='jump');
  game.press({x:a.x+(other-1)*a.stride,y:a.tray},550,960);
  assert.deepEqual(calls.at(-1),[options[other],'ask_jump']);
  assert.deepEqual(words,[]);
  game.key(String(options.indexOf('jump')+1));
  game.key(' ');
  assert.deepEqual(words,['jump']);
  game.update(1.6);
  assert.deepEqual(calls.at(-1),['ask_blink']);
});

test('a late download cannot swap dinosaur and neighborhood recordings for the word nest',async t=>{
  globalThis.document={hidden:false};
  t.after(()=>delete globalThis.document);
  const ready={},played=[];
  const node=()=>({connect:n=>n,disconnect(){}});
  const ctx={currentTime:0,
    createGain:()=>({...node(),gain:{setTargetAtTime(){}}}),
    createBufferSource:()=>({...node(),start(){played.push(this.buffer);},stop(){}})};
  const voice=narrator(ctx,node(),()=>{},name=>new Promise(resolve=>{
    ready[name]=()=>resolve((ctx,offset)=>[name,offset]);
  }));
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  voice.dino('nest');voice.say('nest');await tick();
  ready.dino();await tick();
  assert.deepEqual(played,[]);
  ready.pip();await tick();
  voice.dino('nest');
  assert.deepEqual(played,[['pip',LINES.nest[0]],['dino',DINO_LINES.nest[0]]]);
});

test('every voice line produces audible samples without a browser media decoder',()=>{
  const ctx={createBuffer(channels,length,rate){
    assert.equal(channels,1);
    assert.equal(rate,16000);
    const data=new Float32Array(length);
    return {getChannelData:()=>data};
  }};
  for(const [track,index] of [['pip',LINES],['dino',DINO_LINES]]){
    const render=voiceTrack(readFileSync(new URL('../public/firehouse/audio/'+track+'-v2.wav',import.meta.url)));
    for(const [key,[offset,length]] of Object.entries(index)){
      const samples=render(ctx,offset,length).getChannelData(0);
      assert.ok(samples.length<=16000*4,key+' should only decode the current phrase');
      const power=samples.reduce((sum,n)=>sum+n*n,0)/samples.length;
      assert.ok(power>.0002 && power<.2,key+' has usable speech');
    }
  }
});

function washGame(dino){
  const calls=[],clean=[],stickers=[];
  const audio={speakDino:(...keys)=>calls.push(...keys),puddle(){},talking:()=>false,shine(){}};
  const progress={
    start:()=>({...dino,targets:Object.keys(dino.spots)}),
    discover:([species,word],level)=>{
      assert.equal(species,dino.species);
      clean.push(word);
      if(level!==undefined)stickers.push(level);
    }
  };
  const game=makeDinoGame({},null,null,null,audio,progress,()=>{},()=>{},false);
  game.start(0);
  const layout=stage(550,975,0);
  function point(word){
    const [x,y]=dino.spots[word];
    return {x:layout.x+x*layout.size,y:layout.base+y*layout.size};
  }
  return {game,calls,clean,stickers,point};
}

test('every dinosaur can be washed in any order, even before the previous splash ends',()=>{
  for(const dino of WASH){
    const words=Object.keys(dino.spots);
    for(const first of words)for(const second of words.filter(w=>w!==first)){
      const order=[first,second,words.find(w=>w!==first&&w!==second)];
      const {game,calls,clean,stickers,point}=washGame(dino);
      assert.deepEqual(calls,[dino.species,'washAny']);
      for(const word of order){
        game.press(point(word),550,975);
        game.press(point(word),550,975);
        game.update(.04);
        assert.equal(clean.at(-1),word);
      }
      assert.deepEqual(clean,order);
      assert.deepEqual(calls.slice(2),order.map(w=>'wash_'+w));
      assert.deepEqual(stickers,[0]);
      game.update(1.4);
      assert.equal(game.done,true);
    }
  }
});

test('a fast swipe across two muddy spots counts both in travel order',()=>{
  const {game,clean,point}=washGame(WASH[0]);
  const left=point('tail'),right=point('beak');
  game.press({x:right.x+34,y:right.y},550,975,{x:left.x-34,y:left.y});
  assert.deepEqual(clean,['tail','beak']);
  game.update(2);
  game.repeat();
  game.key(' ');
  assert.deepEqual(clean,['tail','beak','horn']);
});

test('even on first load, a sweep speaks each body part exactly once in order',async t=>{
  globalThis.document={hidden:false};
  t.after(()=>delete globalThis.document);
  const played=[];
  const node=()=>({connect:n=>n,disconnect(){}});
  const ctx={currentTime:0,createGain:()=>({...node(),gain:{setTargetAtTime(){}}}),
    createBufferSource:()=>({...node(),start(){played.push(this);},stop(){}})};
  const voice=narrator(ctx,node(),()=>{},async()=>((ctx,offset)=>offset));
  const keys=['wash_tail','wash_horn','wash_beak'];
  for(const key of keys)voice.dino(key);
  ctx.currentTime=7;
  await new Promise(resolve=>setImmediate(resolve));
  for(const i of [0,1,2])played[i].onended();
  assert.deepEqual(played.map(source=>source.buffer),keys.map(key=>DINO_LINES[key][0]));
  assert.equal(voice.talking(),false);
});
