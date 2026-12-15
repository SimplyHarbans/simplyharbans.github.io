import test from 'node:test';
import assert from 'node:assert/strict';
import {score, pieces, frequency, renderVoice, sequence} from './compositions.mjs';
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

test('the same four attacks answer in B and lift the third on returning to D',()=>{
  const opening=piece=>score(piece).events.slice(0,4).map(e=>piece.notes[e.pad]);
  assert.deepEqual(opening(pieces.kurd),['D3','A3','D4','F4']);
  assert.deepEqual(opening(pieces.celtic),['B2','F♯3','B3','D4']);
  assert.deepEqual(opening(pieces.major),['D3','A3','D4','F♯4']);
  for(const p of Object.values(pieces)){
    const beats=score(p).events.slice(0,4).map(e=>Math.round(e.at*p.bpm[0]/15));
    assert.deepEqual(beats,[0,6,10,14]);
  }
});

test('the middle builds to the densest, strongest passage before the release',()=>{
  const [opening,pulse,returning]=Object.values(pieces).map(score);
  const density=run=>Math.max(...run.events.map(({at})=>
    run.events.filter(e=>e.at>=at && e.at<at+4).length));
  assert.ok(density(pulse)>density(opening)*1.5);
  assert.ok(density(pulse)>density(returning));
  const peak=run=>Math.max(...run.events.map(e=>e.velocity));
  assert.ok(peak(pulse)>Math.max(peak(opening),peak(returning)));
  assert.ok(pulse.events.filter(e=>e.at<10).length<pulse.events.filter(e=>e.at>=16 && e.at<26).length);
  assert.ok(returning.events.at(-1).velocity<returning.events[0].velocity);
});

test('chapter boundaries preserve each solo, with silence after the last low D',()=>{
  const {events,chapters,duration}=sequence();
  let cursor=0;
  for(const [i,piece] of Object.values(pieces).entries()){
    assert.deepEqual(chapters[i],{piece,at:cursor});
    const solo=sequence([piece]);
    assert.deepEqual(events.filter(e=>e.piece===piece),solo.events.map(e=>({...e,at:e.at+cursor})));
    cursor+=solo.duration;
  }
  assert.equal(duration,cursor);
  const last=events.at(-1);
  assert.equal(last.piece.notes[last.pad],'D3');
  const rate=24000, room=2.4;
  const ring=renderVoice(frequency('D3'),last.piece.decay,rate).length/rate;
  assert.ok(duration-last.at-ring-room>3);
});

test('a light touch shades the attack while preserving the low resonant tail',()=>{
  const tone=frequency('D3'), rate=24000;
  const light=renderVoice(tone,1.46,rate,.58), firm=renderVoice(tone,1.46,rate);
  const energy=pcm=>pcm.reduce((sum,x)=>sum+x*x,0);
  assert.equal(Math.abs(light[0]),0);
  assert.equal(Math.abs(firm.at(-1)),0);
  assert.ok(energy(firm.subarray(0,2400))>1.1*energy(light.subarray(0,2400)));
  const ratio=energy(firm.subarray(rate*3))/energy(light.subarray(rate*3));
  assert.ok(Math.abs(1-ratio)<.05);
});
