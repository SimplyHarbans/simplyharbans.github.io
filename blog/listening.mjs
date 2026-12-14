// Both the waveform and the two previews use the same generated samples.
// Zoom to 1.5–3.5 s of the session to compare the two-second cut.
export const rate=24000, cut=rate/2;
export function renderTake(take) {
  if(take!==6 && take!==7) throw new RangeError('Choose take 6 or 7');
  const samples=new Float32Array(rate*2);
  function pluck(at,hz,level) {
    for(let i=at;i<samples.length;i++){
      const t=(i-at)/rate, phase=t*hz*2*Math.PI;
      const envelope=Math.min(1,t/.004)*Math.exp(-5.8*t);
      samples[i]+=level*envelope*(Math.sin(phase)+.43*Math.sin(2.002*phase)*Math.exp(-5*t)+.16*Math.sin(3.007*phase));
    }
  }
  if(take===7)pluck(cut-rate/4,220,.21);
  pluck(cut,293.665,.25);
  pluck(cut+rate*.375,369.994,.19);
  pluck(cut+rate*.75,440,.19);
  return samples;
}

function mount(panel) {
  const canvas=panel.querySelector('canvas'), pen=canvas.getContext('2d');
  const select=panel.querySelectorAll('[data-take]'), play=panel.querySelectorAll('[data-clip]');
  const error=panel.querySelector('.listen-error');
  let samples,ctx,active,operation=0;
  function stop() {
    operation++;
    if(active){ active.onended=null; active.stop(); active.disconnect(); active=null }
    for(const button of play)button.textContent=button.dataset.clip==='cut'?'Hear edit':'Hear original';
  }
  function draw(take){
    stop();
    samples=renderTake(take);
    for(const b of select)b.setAttribute('aria-pressed',String(Number(b.dataset.take)===take));
    const {width:w,height:h}=canvas;
    pen.clearRect(0,0,w,h);
    const columns=150, span=samples.length/columns;
    for(let j=0;j<columns;j++){
      let peak=0;
      for(const v of samples.subarray(j*span,(j+1)*span))peak=Math.max(peak,Math.abs(v));
      const half=Math.max(1,peak*h*1.38);
      pen.fillStyle=j*span<cut?'#a64522':'#204da6';
      pen.fillRect(j*w/columns,h/2-half,4,2*half);
    }
    panel.querySelector('.cut-note').textContent=take===6
      ?'The music starts at 2 seconds. The edit keeps every note.'
      :'The first note starts at 1.75 seconds. The same edit loses it.';
  }
  for(const b of select)b.addEventListener('click',()=>draw(Number(b.dataset.take)));
  for(const b of play)b.addEventListener('click',async()=>{
    const wasPlaying=b.textContent==='Stop';
    stop();
    if(wasPlaying)return;
    const id=operation;
    try {
      ctx??=new AudioContext();
      await ctx.resume();
      if(id!==operation)return;
      const buffer=ctx.createBuffer(1,samples.length,rate);
      buffer.copyToChannel(samples,0);
      const node=ctx.createBufferSource();
      node.buffer=buffer;
      node.connect(ctx.destination);
      node.onended=()=>{node.disconnect();if(active===node){active=null;stop()}};
      node.start(0,b.dataset.clip==='cut'?cut/rate:0);
      active=node;
      b.textContent='Stop';
      error.textContent='';
    }catch{
      stop();
      error.textContent='Audio is unavailable here. The line marks the start of the edit.';
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  window.addEventListener('pagehide',stop);
  draw(7);
  panel.hidden=false;
}
if(typeof document!=='undefined'){
  const panel=document.querySelector('.listen');
  if(panel)mount(panel);
}
