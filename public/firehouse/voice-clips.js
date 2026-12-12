// Mono IMA ADPCM WAV. Each block starts with its own predictor, so a tap
// only needs the blocks covering that phrase, even at the end of the book.
const steps=[
  7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,
  50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,
  230,253,279,307,337,371,408,449,494,544,598,658,724,796,
  876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,
  2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,
  7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,
  20350,22385,24623,27086,29794,32767
];
const change=[-1,-1,-1,-1,2,4,6,8];

export function voiceTrack(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
  if(u16(20)!==17 || u16(22)!==1 || u16(34)!==4)throw Error('Expected mono IMA WAV');
  const rate=u32(24),blockSize=u16(32),samples=u16(38);
  let data=12;
  while(u32(data)!==0x61746164){ // 'data'
    const length=u32(data+4);
    data+=8+length+(length%2);
  }
  const end=data+8+u32(data+4);
  data+=8;

  return (ctx,offset,duration)=>{
    const start=Math.round(offset*rate),count=Math.round(duration*rate);
    const buffer=ctx.createBuffer(1,count,rate),out=buffer.getChannelData(0);
    let i=-(start%samples);
    for(let pos=data+Math.floor(start/samples)*blockSize;i<count;pos+=blockSize){
      if(pos+blockSize>end)throw Error('Voice clip outside recording');
      let value=view.getInt16(pos,true),index=bytes[pos+2];
      if(i>=0)out[i]=value/32768;
      i++;
      for(let n=0;n<samples-1 && i<count;n++,i++){
        const code=(bytes[pos+4+(n>>1)]>>((n%2)*4))&15;
        const step=steps[index];
        const delta=(step>>3)+(code&4?step:0)+(code&2?step>>1:0)+(code&1?step>>2:0);
        value=Math.max(-32768,Math.min(32767,value+((code&8)?-delta:delta)));
        index=Math.max(0,Math.min(88,index+change[code&7]));
        if(i>=0)out[i]=value/32768;
      }
    }
    return buffer;
  };
}

export async function loadTrack(name){
  if(typeof __FIREHOUSE_VOICES__!=='undefined'){
    const raw=atob(__FIREHOUSE_VOICES__[name]);
    const bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    return voiceTrack(bytes);
  }
  // The unbundled development page serves the same recordings directly.
  const response=await fetch('./audio/'+name+'-v2.wav');
  if(!response.ok)throw Error('Missing voice track');
  return voiceTrack(new Uint8Array(await response.arrayBuffer()));
}
