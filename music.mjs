import {scale,renderSteel} from './steel.mjs';
import {pieces,frequency,score,renderVoice} from './compositions.mjs';

const byId=id=>document.getElementById(id);
const pan=byId('pan'), player=byId('toggle'), listen=byId('listen');
const transports=[listen,player].filter(Boolean);
const options=[...document.querySelectorAll('[data-tuning]')];
let piece=pieces.kurd, engine, playing=false, generation=0;
const lights=new Map();
const pads=scale.map((pitch,index)=>{
  const key=document.createElement('button');
  key.type='button';
  key.className='pad';
  key.style.left=(50+50*pitch.x)+'%';
  key.style.top=(50+50*pitch.y)+'%';
  key.style.width=100*pitch.radius+'%';
  key.append(document.createElement('span'));
  // Native click distinguishes an intentional tap from the start of a scroll.
  key.addEventListener('click',()=>play(index));
  pan.append(key);
  return key;
});
function showState(){
  const caption=(playing?'Stop ':'Play ')+piece.name;
  for(const button of transports)button.setAttribute('aria-pressed',String(playing));
  if(listen){
    listen.setAttribute('aria-label',caption);
    byId('now').textContent=caption;
  }
  byId('playtext').textContent=playing?'Stop piece':'Play piece';
  byId('tone').textContent=piece.name+' · '+Math.round(score(piece).duration)+' sec';
  byId('phrase').textContent=piece.name+' · '+piece.feel+' · '+piece.bpm+' BPM';
  pads.forEach((key,i)=>{
    key.setAttribute('aria-label','Play '+piece.notes[i]);
    key.firstChild.textContent=piece.notes[i];
  });
  options.forEach(b=>b.setAttribute('aria-pressed',String(pieces[b.dataset.tuning]===piece)));
}
function createEngine(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  const audio=new Audio({latencyHint:'interactive'});
  const bus=audio.createGain(), limiter=audio.createDynamicsCompressor();
  limiter.threshold.value=-13; limiter.knee.value=9; limiter.ratio.value=5;
  limiter.attack.value=.004; limiter.release.value=.21;
  bus.gain.value=.82;
  bus.connect(limiter).connect(audio.destination);
  // Two low-level early reflections, with no feedback loop.
  for(const [delay,level,pan] of [[.071,.115,-.48],[.122,.076,.53]]){
    const tap=audio.createDelay(), gain=audio.createGain(), stereo=audio.createStereoPanner();
    tap.delayTime.value=delay; gain.gain.value=level; stereo.pan.value=pan;
    bus.connect(tap).connect(gain).connect(stereo).connect(limiter);
  }
  return {audio,bus,buffers:new Map(),sources:new Set()};
}
function voice(key){
  const {audio,buffers}=engine;
  if(!buffers.has(key)){
    // The highest partial is below 2.5 kHz. Cap synthesis work even on
    // high-rate devices; the AudioBufferSource resamples at playback.
    const rate=Math.min(audio.sampleRate,24000);
    const data=renderVoice(key<0?0:frequency(piece.notes[key]),piece.decay,rate);
    const buffer=audio.createBuffer(1,data.length,rate);
    buffer.copyToChannel(data,0); buffers.set(key,buffer);
  }
  return buffers.get(key);
}
function light(index){
  if(index<0)return;
  const key=pads[index];
  clearTimeout(lights.get(key));
  key.classList.add('ringing');
  lights.set(key,setTimeout(()=>key.classList.remove('ringing'),360));
}
function hit({pad,velocity},at){
  const {audio,bus,sources}=engine;
  const sound=audio.createBufferSource(),gain=audio.createGain(),stereo=audio.createStereoPanner();
  sound.buffer=voice(pad); gain.gain.value=velocity;
  stereo.pan.value=pad<0?.12:scale[pad].x*.49;
  sound.connect(gain).connect(stereo).connect(bus);
  sources.add(sound);
  sound.onended=()=>{sources.delete(sound);sound.disconnect();gain.disconnect();stereo.disconnect()};
  sound.start(at);
}
function stop(){
  generation++;
  playing=false;
  for(const [key,id] of lights){clearTimeout(id);key.classList.remove('ringing')}
  lights.clear();
  if(engine){
    const {audio,bus,sources}=engine;
    const now=audio.currentTime;
    bus.gain.setTargetAtTime(.0001,now,.007);
    for(const source of sources)source.stop(now+.04);
    setTimeout(()=>audio.close().catch(()=>{}),70);
    engine=null;
  }
  showState();
}
async function play(single){
  if(single===undefined&&playing){stop();return}
  const token=generation;
  try {
    const {audio}=engine??=createEngine();
    byId('audio-error').textContent='';
    if(single===undefined){playing=true;showState()}
    await audio.resume();
    if(token!==generation)return;
    if(single!==undefined){
      voice(single);
      hit({pad:single,velocity:.92},audio.currentTime+.003);light(single);return;
    }
    const {events,duration}=score(piece);
    // Feed the audio clock ahead of time. Frame jitter must not set the beat.
    voice(events[0].pad);
    const start=audio.currentTime+.045;
    let next=0,visible=0;
    function tick(){
      if(token!==generation)return;
      const elapsed=audio.currentTime-start;
      while(next<events.length && events[next].at<elapsed+.32){
        const e=events[next++];
        if(e.at>elapsed-.045)hit(e,start+e.at);
      }
      while(visible<events.length&&events[visible].at<=elapsed)light(events[visible++].pad);
      if(elapsed>=duration){stop();return}
      requestAnimationFrame(tick);
    }
    tick();
  }catch{
    if(token!==generation)return;
    stop();byId('tone').textContent=byId('audio-error').textContent='Audio unavailable';
  }
}
for(const button of transports)button.addEventListener('click',()=>play());
for(const option of options)option.addEventListener('click',()=>{
  const target=pieces[option.dataset.tuning];
  if(target===piece)return;
  const resume=playing;
  stop();piece=target;showState();
  if(resume)play();
});
showState();
window.addEventListener('pagehide',stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
// A single, finite render keeps the instrument quiet between notes.
const canvas=document.getElementById('steel');
const size=Math.min(860, Math.max(360, Math.round(canvas.clientWidth*Math.min(devicePixelRatio,2))));
function paint(pixels) {
  canvas.width=canvas.height=size;
  canvas.getContext('2d')?.putImageData(new ImageData(pixels,size,size),0,0);
  const mini=document.getElementById('mini-steel');
  if(mini)mini.getContext('2d')?.drawImage(canvas,0,0,mini.width,mini.height);
}
try {
  const worker=new Worker(new URL('./steel.mjs',import.meta.url), {type:'module'});
  worker.onmessage=event=>paint(event.data);
  worker.onerror=()=>{worker.terminate();paint(renderSteel(size))};
  worker.postMessage(size);
} catch {
  paint(renderSteel(size));
}

