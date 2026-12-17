// Eight bars per movement. Each digit is a tone field, each dash a ringing
// sixteenth. The clock bends between bars, with extra space at phrase ends.
export const pieces = {
  kurd: {
    name:'D Kurd', title:'Returning to the body', decay:1.46,
    notes:['D3','A3','B♭3','C4','D4','E4','F4','G4','A4'],
    bars:[
      '0-----1---4---6-', '----5---4-------', // D A D F, falling back to D
      '0-----1---4-6---', '8-----7-6---5-4-',
      '2---6--4--2---1-', '3--7--5-4---3-1-',
      '0-----1---4---6-', '0---------------'
    ],
    bpm:    [44,  46,  49,  52,  55,  53,  44,  42],
    weight: [.72,.56, .77, .79, .85, .8,  .64, .53],
    breath: [0,  1.6, .25, .68, 0,   .64, 1.1, 0],
    // Secondary hand: bar, sixteenth, field, velocity. A rolled interval
    // sounds a little after the first hand. A field of -1 is a rim touch.
    brushes:[[2,0,4,.26],[3,0,1,.34],[4,0,4,.31],[5,0,7,.24],[7,0,1,.28]],
    taps:[[4,5,.28],[5,10,.23]],
    release:8.3
  },
  celtic: {
    name:'B Celtic minor', title:'A pulse under the skin', decay:1.26,
    notes:['B2','F♯3','A3','B3','C♯4','D4','E4','F♯4','A4'],
    bars:[
      '0-----1---3---5-', '0--1--3-5--4--3-', // answer down a minor third
      '0--1--3-5--7--6-', '0-31--3-5-47--5-',
      '0-31-53-7-68-76-', '0-51-73-8-75-43-',
      '0135137-8754313-', '0---------------'
    ],
    bpm:    [56,  60,  65,  70,  75,  80,  82,  58],
    weight: [.61,.65, .71, .79, .84, .9,  .96, .74],
    breath: [1.65,0,   0,  .18, 0,   0,   .67, 0],
    brushes:[[2,8,1,.3],[3,0,3,.34],[4,8,3,.39],[5,0,3,.44],
             [5,8,5,.44],[6,0,3,.47],[6,8,5,.57],[7,0,5,.48]],
    taps:[[2,5,.42],[3,13,.52]],
    release:8.4
  },
  major: {
    name:'D major', title:'The light returns', decay:1.54,
    notes:['D3','G3','A3','B3','C♯4','D4','E4','F♯4','A4'],
    bars:[
      '0-----2---5---7-', '8---7-6-5-----2-', // same gesture, now F sharp
      '1--3--5-8--7--6-', '0--2--5-7-68--7-',
      '3---5--7--6---5-', '2-----4-6---5---',
      '0-----2---5---7-', '0---------------'
    ],
    bpm:    [60,  63,  67,  66,  59,  51,  42,  36],
    weight: [.71,.82, .86, .89, .74, .64, .54, .48],
    breath: [.15, .47, 0,  .6,  .32, 1.1, 1.9, 0],
    brushes:[[1,0,5,.41],[2,0,5,.36],[3,0,5,.43],[3,11,2,.38],
             [4,0,2,.26],[5,0,6,.25]],
    taps:[[2,5,.31],[3,5,.28]],
    release:11.8
  }
};
export function frequency(note) {
  const [,letter,accidental,octave] = /^([A-G])([♯♭]?)(\d)$/.exec(note);
  const midi=12*(Number(octave)+1)+({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[letter]
    +(accidental==='♯'?1:accidental==='♭'?-1:0);
  return 440 * 2 ** ((midi-69)/12);
}

export function score(piece) {
  const events=[];
  let start=0;
  for(const [bar,pattern] of piece.bars.entries()){
    const step=15/piece.bpm[bar];
    const pulse=piece.bpm[bar]>=60 && bar>0;
    for(const [i,note] of [...pattern].entries()){
      if(note==='-')continue;
      // Lean into 3 + 3 + 2, then lay back on the last note of each phrase.
      const accent=pulse ? [1,.48,.56,.85,.53,.52,.9,.49][i%8] : (i%4===0 ? .98 : .84);
      const lag=i===0 ? 0 : .014*Math.sin(1.62*i+bar)+(pulse ? .012 : .095)*(i/16)**3;
      const velocity=piece.weight[bar]*accent*(Number(note)>=6 ? .94 : 1);
      events.push({at:start+i*step+lag,pad:Number(note),velocity});
    }
    for(const [b,i,pad,velocity] of piece.brushes)
      if(bar===b)events.push({at:start+i*step+.047,pad,velocity});
    for(const [b,i,velocity] of piece.taps)
      if(bar===b)events.push({at:start+i*step,pad:-1,velocity});
    start+=pattern.length*step+piece.breath[bar];
  }
  events.sort((a,b)=>a.at-b.at);
  return {events,duration:Math.max(start,events[events.length-1].at+piece.release)};
}

// A decaying sine needs only two previous samples. This keeps the entire
// instrument inexpensive to render on the first gesture, even on a phone.
function mode(samples,rate,hz,level,seconds){
  const angle=2*Math.PI*hz/rate;
  const r=Math.exp(-1/(seconds*rate)), a=2*r*Math.cos(angle), b=r*r;
  let previous=0, current=level*Math.sin(angle);
  const end=Math.min(samples.length,Math.ceil(seconds*rate*10));
  for(let i=1;i<end;i++){
    samples[i]+=current;
    const next=a*current-b*previous;
    previous=current;
    current=next;
  }
}

export function renderVoice(hz,decay,rate,touch=1){
  const rim=hz===0;
  const sustain=rim ? .24 : 3.65*decay*(165/hz)**.22;
  const samples=new Float32Array(Math.ceil(rate*sustain));
  const add=(frequency,level,seconds)=>mode(samples,rate,frequency,level,seconds);
  if(rim){
    add(245,.21,.024);
    add(583,.082,.016);
  }else{
    // The octave modes beat slowly against one another. A firmer strike
    // excites the twelfth and the short, slightly sharp higher modes.
    const ring=sustain/6.4;
    add(hz,.345,ring);
    add(2*hz,.119*touch,ring*.85);
    add(2*hz+.72,.069*touch,ring*.69);
    add(3.002*hz,.083*touch,ring*.58);
    add(4.16*hz,.047*touch,.048);
    add(5.32*hz,.024*touch,.028);
    add(88,.058,.115);
  }
  // Finger contact and a short, rounded attack. Fade the last 120 ms to zero.
  let seed=45817, soft=0;
  for(let i=0;i<.12*rate;i++){
    const t=i/rate, end=samples.length-1-i;
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    soft+=.32*(seed/2147483648-1-soft);
    samples[i]+=soft*(rim ? .18 : .075*touch)*Math.exp(-t*80);
    samples[i]*=1-Math.exp(-t*(rim?1100:240+160*touch));
    samples[end]*=t/.12;
  }
  return samples;
}

// Put all entrances on one clock, including the rests between movements.
export function sequence(order=Object.values(pieces)){
  const events=[], chapters=[];
  let duration=0;
  for(const piece of order){
    const run=score(piece);
    chapters.push({piece,at:duration});
    for(const event of run.events)events.push({...event,piece,at:duration+event.at});
    duration+=run.duration;
  }
  return {events,chapters,duration};
}
