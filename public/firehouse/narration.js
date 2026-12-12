import {DINO_LINES} from './dino-lines.js';
import {loadTrack} from './voice-clips.js';
import {LINES} from './lines.js';

// Keep a single line of speech in flight. Changing scenes cancels even a line
// that's still decoding, so a late download can't speak over the new task.
export function narrator(ctx, master, duck, read=loadTrack) {
  const tracks={pip:LINES,dino:DINO_LINES},clips={},loading=new Set();
  let active, waiting, enabled=true;
  async function load(name){
    if(loading.has(name))return;
    loading.add(name);
    try{
      clips[name]=await read(name);
      if(waiting?.name===name){
        const {words}=waiting;
        waiting=null;
        play(name,words);
      }
    }catch{
      if(waiting?.name===name)waiting=null;
    }
    finally{loading.delete(name);}
  }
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
    if((last==='one' && words[0]==='two') || (last==='two' && words[0]==='three')
       || (last?.startsWith('wash_') && words[0]?.startsWith('wash_'))){
      inFlight.push(...words);
      return;
    }
    stop();
    if(!enabled || !words.length || document.hidden)return;
    const clip=clips[name];
    if(!clip){
      waiting={name,words};
      void load(name);
      return;
    }
    duck(true);
    function next(i){
      const [offset,length]=tracks[name][words[i]];
      const source=ctx.createBufferSource(),volume=ctx.createGain();
      source.buffer=clip(ctx,offset,length);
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
      source.start(ctx.currentTime+(i ? .09 : 0));
    }
    next(0);
  }
  return {say:(...words)=>play('pip',words),dino:(...words)=>play('dino',words),stop,talking:()=>!!active,setEnabled(value){enabled=value;if(!value)stop();}};
}
