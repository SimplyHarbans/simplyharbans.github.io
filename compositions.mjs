// Three movements. Digits refer to physical tone fields, with 0 at the centre.
// A dash leaves the instrument ringing. Each phrase has its own breath and weight.
export const pieces = {
  kurd: {
    name:'D Kurd', title:'I · Returning to the body', feel:'Grounding → feeling', bpm:53, decay:1.36,
    notes:['D3','A3','B♭3','C4','D4','E4','F4','G4','A4'],
    bars:[
      '0-------1---4---','6-----5-4-------',
      '0-----1---4-6---','8-----6-5---4---',
      '0--1--4---6-8---','7--6--4---3-1---',
      '2-----1---3-4---','0---------------'
    ],
    weight:[.69,.58,.76,.72,.89,.81,.57,.56],
    breath:[0,1.55,0,.8,0,.35,1.3,0],
    brushes:[[2,0,1,.34],[4,6,1,.27],[6,0,6,.31],[7,0,4,.33]],
    taps:[[4,5,.25],[5,8,.19]]
  },
  celtic: {
    name:'B Celtic minor', title:'II · One breath', feel:'Stillness → integration', bpm:54, decay:1.62,
    notes:['B2','F♯3','A3','B3','C♯4','D4','E4','F♯4','A4'],
    bars:[
      '0---1---3-------','0---1---3---5---',
      '0---1---3-4-5---','0---1---6---7---',
      '0---1---8---7---','0---6---5---3---',
      '0---1---3-------','0---------------'
    ],
    weight:[.52,.61,.65,.7,.74,.61,.52,.4],
    breath:[.15,.9,.12,.55,0,1.8,.5,0],
    brushes:[[1,0,3,.21],[3,8,2,.22],[5,8,1,.21],[7,0,1,.27]],
    taps:[[2,6,.14],[4,6,.18]]
  },
  major: {
    name:'D major', title:'III · The light returns', feel:'Celebration → silence', bpm:63, decay:1.46,
    notes:['D3','G3','A3','B3','C♯4','D4','E4','F♯4','A4'],
    bars:[
      '2-------8---7---','6---5-------2---',
      '0---2---5---7-8-','1---3-5---6-5---',
      '0--2--5---7-8---','3--5--6---4-5---',
      '2-----7---6-5---','0---------------'
    ],
    weight:[.52,.56,.74,.7,.83,.75,.58,.48],
    breath:[.2,1.2,0,.38,0,.55,1.3,0],
    brushes:[[1,4,0,.38],[2,0,5,.32],[3,0,5,.33],[4,10,2,.28],[6,0,6,.27],[7,0,5,.36]],
    taps:[[4,5,.2],[5,8,.16]]
  }
};
export function frequency(note) {
  const [,letter,accidental,octave] = /^([A-G])([♯♭]?)(\d)$/.exec(note);
  const midi=12*(Number(octave)+1)+({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[letter]
    +(accidental==='♯'?1:accidental==='♭'?-1:0);
  return 440 * 2 ** ((midi-69)/12);
}

export function score(piece) {
  const events=[], dt=15/piece.bpm;
  let start=0;
  for(const [bar,pattern] of piece.bars.entries()){
    const weight=piece.weight[bar];
    for(let i=0;i<pattern.length;i++){
      if(pattern[i]==='-')continue;
      const pad=Number(pattern[i]);
      // Allow the answer to lag and soften the return to the centre.
      const lag=i===0?0:.022*Math.sin(1.62*i+bar)+.06*(i/16)**3;
      const velocity=weight*(i===0?1:i%4===0?.86:.69)*(pad>=6?.86:1);
      events.push({at:start+i*dt+lag,velocity,pad});
    }
    for(const [b,i,pad,v] of piece.brushes)
      if(bar===b) events.push({at:start+i*dt+.062,pad,velocity:v});
    for(const [b,i,v] of piece.taps)
      if(bar===b) events.push({at:start+i*dt,pad:-1,velocity:v});
    start+=pattern.length*dt+piece.breath[bar];
  }
  events.sort((a,b)=>a.at-b.at);
  return {events,duration:Math.max(start,events.at(-1).at+8.2)};
}

// A rounded finger transient, a pair of beating octave modes, a twelfth
// and a very quiet shell resonance. A longer fundamental carries the spaces.
export function renderVoice(hz,decay,rate){
  const rim=hz===0, sustain=rim?.21:3.65*decay*(165/hz)**.22;
  const samples=new Float32Array(Math.ceil(rate*sustain));
  let seed=45817,soft=0;
  const tau=2*Math.PI, f=tau*(rim?270:hz);
  for(let i=0;i<samples.length;i++){
    const t=i/rate;
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    soft+=.34*(seed/2147483648-1-soft);
    if(rim){
      samples[i]=(.17*Math.sin(f*t)+.047*Math.sin(2.28*f*t)+.08*soft)*Math.exp(-t*51)*Math.min(1,t*850);
    }else{
      const p=f*(t+.000125*(1-Math.exp(-t*38)));
      const env=Math.exp(-6.15*t/sustain);
      const body=.365*Math.sin(p)*env+.088*Math.sin(2*p)*env**1.18
        +.049*Math.sin(2*p+tau*.81*t)*env**1.38+.053*Math.sin(3.001*p)*env**1.82;
      const strike=(.033*soft+.034*Math.sin(4.16*p)+.025*Math.sin(5.3*p))*Math.exp(-t*68);
      const shell=.041*Math.sin(tau*88*t)*Math.exp(-t*8);
      samples[i]=(1-Math.exp(-t*275))*(body+strike+shell)*Math.min(1,(samples.length-i)/(.12*rate));
    }
  }
  return samples;
}
