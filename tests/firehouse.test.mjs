import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newLesson, colorNames, shapeNames} from '../public/firehouse/lessons.js';
import {LINES} from '../public/firehouse/lines.js';
import {mapPlots} from '../public/firehouse/shift.js';
import {narrator} from '../public/firehouse/narration.js';

const permutations=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
for(const [call,names] of [[1,colorNames],[2,shapeNames]]){
  test('Pip shows, asks for and points to the same '+(call===1?'color':'shape')+' in every layout',()=>{
    const layouts=new Set();
    for(const a of [0,1,2])for(const b of [0,1]){
      for(const first of [0,1,2])for(const taps of permutations){
        const draws=[(a+.5)/3,(b+.5)/2,(first+.5)/3];
        const lesson=newLesson(call,()=>draws.shift());
        const layout=lesson.order;
        layouts.add(layout.join());
        assert.deepEqual([...layout].sort(),[0,1,2]);
        assert.equal(lesson.model(),first);
        const finished=new Set();
        for(const target of taps){
          const clue=lesson.prompt(),model=lesson.model(),hint=lesson.next();
          assert.ok(!finished.has(hint));
          assert.equal(lesson.order[hint],model);
          assert.equal(clue,'find'+names[model]);
          assert.match(LINES[clue][2],new RegExp(names[model],'i'));
          const result=lesson.solve(target);
          assert.equal(result.matched,target===hint);
          assert.equal(result.word,names[layout[target]]);
          assert.ok(LINES[result.word]);
          assert.equal(lesson.solve(target),null);
          if(!result.matched)assert.equal(lesson.prompt(),clue);
          finished.add(target);
        }
        assert.equal(lesson.next(),-1);
        assert.equal(lesson.model(),-1);
        assert.equal(lesson.prompt(),null);
      }
    }
    assert.equal(layouts.size,6);
  });
}

test('count once per object, in the order the child picks',()=>{
  for(const taps of permutations){
    const lesson=newLesson(0);
    assert.deepEqual(taps.map(i=>lesson.solve(i).word),['one','two','three']);
    assert.equal(lesson.solve(taps[2]),null);
  }
});

test('map targets fit above the wash bay and do not overlap',()=>{
  for(const [width,height] of [[320,568],[390,844],[844,390],[768,1024],[1024,768],[1024,1024]]){
    const s=Math.min(width/550,height/690),w=width/s,h=height/s;
    const plots=mapPlots(w,h);
    assert.equal(plots.length,6);
    for(const a of plots){
      assert.ok(a.x-a.half>=0 && a.x+a.half<=w);
      assert.ok(a.top>0 && a.bottom<h*.76-290);
      assert.ok(2*a.half*s>=44 && (a.bottom-a.top)*s>=44);
      for(const b of plots)if(a!==b){
        assert.ok(Math.abs(a.x-b.x)>=a.half+b.half || a.bottom<=b.top+.01 || b.bottom<=a.top+.01);
      }
    }
  }
});

test('a late voice download, a cancelled line or mute cannot speak over a newer prompt',async t=>{
  globalThis.document={hidden:false};
  t.after(()=>delete globalThis.document);
  let deliver;
  const decoded=new Promise(resolve=>{deliver=resolve;});
  t.mock.method(globalThis,'fetch',async()=>({ok:true,arrayBuffer:async()=>null}));
  const played=[];
  function node(){return {connect(dest){return dest;},disconnect(){}};}
  const ctx={
    currentTime:0,decodeAudioData:()=>decoded,
    createGain:()=>({...node(),gain:{setTargetAtTime(){}}}),
    createBufferSource:()=>({...node(),start(time,offset){played.push({offset,source:this});},stop(){this.stopped=true;}})
  };
  const voice=narrator(ctx,node(),()=>{});
  voice.say('farm');
  voice.say('one','two');
  deliver({});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(played.length,1);
  assert.equal(played[0].offset,LINES.one[0]);
  voice.say('findStar');
  assert.ok(played[0].source.stopped);
  played[0].source.onended();
  assert.deepEqual(played.map(p=>p.offset),[LINES.one[0],LINES.findStar[0]]);
  voice.setEnabled(false);
  assert.ok(played[1].source.stopped);
  assert.equal(voice.talking(),false);
  voice.say('farm');
  assert.equal(played.length,2);
  voice.setEnabled(true);
  voice.say('one');
  voice.say('two');
  voice.say('three','grew');
  assert.equal(played.length,3);
  for(let i=2;i<6;i++)played[i].source.onended();
  assert.deepEqual(played.slice(2).map(p=>p.offset),['one','two','three','grew'].map(k=>LINES[k][0]));
  assert.equal(voice.talking(),false);
});
