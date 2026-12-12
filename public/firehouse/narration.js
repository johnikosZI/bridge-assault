import {DINO_LINES} from './dino-lines.js';
import {LINES} from './lines.js';

// Keep a single line of speech in flight. Changing scenes cancels even a line
// that's still decoding, so a late download can't speak over the new task.
export function narrator(ctx, master, duck) {
  const tracks={pip:LINES,dino:DINO_LINES},buffers={},loading=new Set();
  let active, waiting, enabled=true;
  async function load(name){
    if(loading.has(name))return;
    loading.add(name);
    try{
      const response=await fetch('./audio/'+name+'-v1.mp3');
      if(!response.ok)return;
      buffers[name]=await ctx.decodeAudioData(await response.arrayBuffer());
      if(waiting?.name!==name)return;
      const pending=waiting;
      waiting=null;
      if(pending.until>ctx.currentTime)play(name,pending.words);
    }catch{ /* The matching pictures and water cues work without sound. */ }
    finally{loading.delete(name);}
  }
  void load('pip');
  function stop(){
    waiting=null;
    if(!active)return;
    const {source,volume}=active;
    volume.gain.setTargetAtTime(0,ctx.currentTime,.006);
    source.stop(ctx.currentTime+.035);
    active=null;
    duck(false);
  }
  function play(name,words){
    // A sweep can reach three objects in one frame. Count each once, in
    // order, but let a new scene or a new instruction interrupt immediately.
    const inFlight=active?.words || waiting?.words;
    const last=inFlight?.at(-1);
    if((last==='one' && words[0]==='two') || (last==='two' && words[0]==='three')){
      inFlight.push(...words);
      return;
    }
    stop();
    if(!enabled || !words.length || document.hidden)return;
    const buffer=buffers[name];
    if(!buffer){
      waiting={name,words,until:ctx.currentTime+3.5};
      void load(name);
      return;
    }
    duck(true);
    function next(i){
      const [offset,length]=tracks[name][words[i]];
      const source=ctx.createBufferSource(),volume=ctx.createGain();
      source.buffer=buffer;
      volume.gain.value=1.65;
      source.connect(volume).connect(master);
      active={source,volume,words};
      source.onended=()=>{
        source.disconnect();volume.disconnect();
        if(active?.source!==source)return;
        active=null;
        if(i+1<words.length)next(i+1);
        else duck(false);
      };
      source.start(ctx.currentTime+(i ? .09 : 0),offset,length);
    }
    next(0);
  }
  return {say:(...words)=>play('pip',words),dino:(...words)=>play('dino',words),stop,talking:()=>!!active,setEnabled(value){enabled=value;if(!value)stop();}};
}
