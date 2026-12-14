import test from 'node:test';
import assert from 'node:assert/strict';
import {score, pieces, frequency, renderVoice} from './compositions.mjs';
import {scale} from './steel.mjs';

test('three tunings cover all nine positions, including the original handpan',()=>{
  assert.deepEqual(pieces.kurd.notes,scale.map(n=>n.note));
  assert.equal(frequency('A4'),440);
  assert.ok(Math.abs(frequency('F♯3')-184.997)<.001);
  assert.ok(Math.abs(frequency('B♭3')-233.082)<.001);
  for(const piece of Object.values(pieces)){
    assert.equal(piece.notes.length,9);
    const hz=piece.notes.map(frequency);
    assert.ok(hz.every((f,i)=>Number.isFinite(f)&&(!i||f>hz[i-1])));
  }
});
test('every piece has its own rhythm with a turnaround, taps, and an ending',()=>{
  const rhythms=new Set();
  for(const p of Object.values(pieces)){
    const {duration,events}=score(p);
    assert.equal(p.bars.length,8);
    assert.ok(p.bars.every(b=>b.length===p.bars[0].length&&/^[0-8-]+$/.test(b)));
    assert.notDeepEqual(p.bars.slice(0,4),p.bars.slice(4));
    assert.ok(events.some(e=>e.pad===-1));
    assert.ok(events.every((e,i)=>e.at>=0&&(!i||e.at>=events[i-1].at)&&e.velocity>0&&e.pad>=-1&&e.pad<9));
    assert.ok(duration-events.at(-1).at>=2.6);
    rhythms.add(events.map(e=>e.at).join(','));
  }
  assert.equal(rhythms.size,3);
});
test('rendered voices sound, settle and stay within headroom',()=>{
  for(const p of Object.values(pieces)){
    for(const hz of [0,...p.notes.map(frequency)]){
      const pcm=renderVoice(hz,p.decay,24000);
      assert.ok(pcm.some(x=>Math.abs(x)>.05));
      assert.ok(pcm.every(x=>Math.abs(x)<.75));
      assert.ok(pcm.subarray(-100).every(x=>Math.abs(x)<.001));
    }
  }
});

test('the arc leaves silence after each final resonance and varies the pulse',()=>{
  let duration=0;
  for(const piece of Object.values(pieces)){
    const run=score(piece);
    duration+=run.duration;
    assert.ok(run.duration-run.events.at(-1).at>=8);
    assert.equal(run.events[0].at,0);
    assert.ok(run.events.filter(e=>e.pad===-1).length<=2);
    assert.ok(run.events.some((e,i)=>i>0&&e.at-run.events[i-1].at>2));
    assert.ok(run.events.every(e=>e.velocity<1));
  }
  assert.ok(duration>=110 && duration<150);
});
