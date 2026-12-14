// Original studies. Pitch numbers in the scores are physical pads, 0 is the dome.
// Every bar is divided into sixteenth notes. A dash is space, not a damped note.
export const pieces = {
  kurd: {
    name: 'D Kurd', feel: '3 + 3 + 2 pulse', bpm: 94, swing: .095, decay: 1,
    notes: ['D3','A3','B♭3','C4','D4','E4','F4','G4','A4'],
    accents: [0,6,12],
    bars: [
      '0--1-46--4-31-4-', '0-41--6-8--64-3-',
      '2--4-67--6-43--1', '0--1-35-6--54---',
      '0-14-68--7-64-31', '2--4-67-8-76-43-',
      '1-35--6-5--31-3-', '0--1--4-----0---',
    ],
  },
  celtic: {
    name: 'B Celtic minor', feel: 'Rolling 6/8', bpm: 102, swing: .025, decay: 1.25,
    notes: ['B2','F♯3','A3','B3','C♯4','D4','E4','F♯4','A4'],
    accents: [0,6],
    bars: [
      '0-1-3-5--43-', '0-1-3-7-6-5-',
      '2-3-5-8--75-', '1-4-6-7---4-',
      '0-135-7-875-', '2-3-5-6--53-',
      '1-24-56-4-1-', '0-1-5-3-----',
    ],
  },
  major: {
    name: 'D major', feel: 'Offbeat 4/4', bpm: 108, swing: .14, decay: .86,
    notes: ['D3','G3','A3','B3','C♯4','D4','E4','F♯4','A4'],
    accents: [0,3,8,11],
    bars: [
      '0--7-5-20--8-75-', '1--6-5-31--5--3-',
      '0--7-5-20--8-76-', '2--4-6-82-6--4--',
      '3--5-7-83--7-56-', '1-35-6--1--8-65-',
      '2--4-6-82--6-42-', '0--7-5-20---5---',
    ],
  },
};
export function frequency(note) {
  const [,letter,accidental,octave] = /^([A-G])([♯♭]?)(\d)$/.exec(note);
  const midi=12*(Number(octave)+1)+({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[letter]
    +(accidental==='♯'?1:accidental==='♭'?-1:0);
  return 440 * 2 ** ((midi-69)/12);
}

export function score(piece) {
  const dt=15/piece.bpm, events=[];
  const count=piece.bars[0].length;
  for (const [bar,pattern] of piece.bars.entries()) {
    const ending=bar===piece.bars.length-1;
    for (let i=0;i<count;i++) {
      const at=(bar*count+i+(i%2)*piece.swing)*dt;
      const accent=piece.accents.includes(i);
      if (pattern[i]!=='-') {
        const pad=Number(pattern[i]);
        const velocity=(accent?1:i%2?.54:.75)*(bar===4?1.08:1);
        events.push({at,pad,velocity});
        // A brushed dyad at the turnaround and a resonant closing fifth.
        if ((bar===4||ending)&&i===0) events.push({at:at+.027,pad:piece===pieces.major?2:1,velocity:.59});
      }
      if (ending) continue;
      const backbeat=count===12?i===6:i===4||i===12;
      if (backbeat||((i===count-1||i===2)&&bar%2===1))
        events.push({at:at+.011,pad:-1,velocity:backbeat?.78:.32});
    }
  }
  return {events:events.sort((a,b)=>a.at-b.at),duration:piece.bars.length*count*dt+2.6};
}

// Render each voice once per tuning. A slightly beating octave, short attack
// noise and a pitch that settles after impact give each strike a metal body.
export function renderVoice(hz, decay, rate) {
  const rim=hz===0, sustain=rim?.14:3.4*decay*(165/hz)**.22;
  const samples=new Float32Array(Math.ceil(rate*sustain));
  let seed=45817;
  const tau=2*Math.PI, f=tau*(rim?395:hz);
  for(let i=0;i<samples.length;i++){
    const t=i/rate;
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const noise=seed/2147483648-1;
    if(rim){
      samples[i]=(.12*Math.sin(f*t)+.055*Math.sin(2.28*f*t)+.09*noise)*Math.exp(-t*72)*Math.min(1,t*1600);
    } else {
      const p=f*(t+.00008*(1-Math.exp(-t*43)));
      const a=Math.exp(-7*t/sustain);
      const body=.34*Math.sin(p)*a+.093*Math.sin(2*p)*a**1.3
        +.052*Math.sin(2.0028*p)*a**1.7+.063*Math.sin(3.002*p)*a**1.95;
      const attack=(.027*noise+.06*Math.sin(5.43*p)+.05*Math.sin(4.16*p))*Math.exp(-t*57);
      samples[i]=Math.min(1,t*340)*(body+attack)*Math.min(1,(samples.length-i)/(.035*rate));
    }
  }
  return samples;
}
