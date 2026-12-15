import {scale,renderSteel} from './steel.mjs';
import {pieces,frequency,sequence,renderVoice} from './compositions.mjs?v=12';

const byId=id=>document.getElementById(id);
const pan=byId('pan'), player=byId('toggle'), journey=byId('journey');
const pause=byId('arc-pause'), seek=byId('arc-seek');
const options=[...document.querySelectorAll('[data-tuning]')];
const chapters=[...document.querySelectorAll('[data-chapter]')];
const arc=sequence();
const solos=new Map(Object.values(pieces).map(p=>[p,sequence([p])]));
const minutes=n=>Math.floor(n/60)+':'+String(Math.floor(n)%60).padStart(2,'0');
let piece=pieces.kurd, engine, track=null, paused=false, position=0;
let start=0, frame, performanceBus;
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
  key.addEventListener('click',()=>playPad(index));
  pan.append(key);
  return key;
});

function showState(){
  const playing=!!track;
  player.setAttribute('aria-pressed',String(playing));
  byId('playtext').textContent=playing?'Stop':'Play movement';
  byId('tone').textContent=piece.name+' · '+minutes(solos.get(piece).duration);
  if(journey){
    journey.setAttribute('aria-pressed',String(track===arc));
    journey.textContent=track===arc?'Stop the arc':'Play the full arc';
    byId('movement').textContent=(playing?(paused?'Paused · ':'Playing · '):'Selected · ')+piece.title;
  }
  if(pause){
    pause.disabled=!playing;
    pause.textContent=paused?'Resume':'Pause';
    pause.classList.toggle('resume',paused);
  }
  const motif=solos.get(piece).events.slice(0,4).map(e=>piece.notes[e.pad]);
  byId('phrase').textContent=seek?'Play along  ·  '+motif.join('  '):piece.title;
  pads.forEach((key,i)=>{
    key.setAttribute('aria-label','Play '+piece.notes[i]);
    key.firstChild.textContent=piece.notes[i];
  });
  options.forEach(b=>b.setAttribute('aria-pressed',String(pieces[b.dataset.tuning]===piece)));
  for(const button of chapters){
    const movement=pieces[button.dataset.chapter];
    button.setAttribute('aria-label','Play '+movement.title);
    button.setAttribute('aria-current',String(playing && movement===piece));
  }
}

// Plot the actual attacks with a short decay, letting the rests show through.
// The archive shares the instrument without the timeline.
function drawScore(){
  if(!seek)return;
  const {events,duration}=track||arc;
  let path='', envelope=0, next=0;
  for(let x=1;x<600;x+=3){
    envelope*=Math.exp(-3*duration/600);
    while(next<events.length && events[next].at<=(x+2)*duration/600){
      envelope=Math.max(envelope,events[next++].velocity);
    }
    const height=Math.round(1+24*envelope);
    path+='M'+x+' '+(26-height)+'v'+2*height;
  }
  byId('arc-trace').setAttribute('d',path);
  seek.max=duration;
  seek.disabled=!track;
  byId('arc-total').textContent=minutes(duration);
  updateClock();
}
function updateClock(){
  if(!seek)return;
  const time=minutes(position);
  seek.value=position;
  seek.parentElement.style.setProperty('--played',100*position/Number(seek.max)+'%');
  if(byId('arc-elapsed').textContent!==time || !position){
    byId('arc-elapsed').textContent=time;
    seek.setAttribute('aria-valuetext',time+' of '+minutes(Number(seek.max)));
  }
}

function createEngine(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  const audio=new Audio({latencyHint:'interactive'});
  const bus=audio.createGain(), limiter=audio.createDynamicsCompressor();
  limiter.threshold.value=-9; limiter.knee.value=6; limiter.ratio.value=12;
  limiter.attack.value=.002; limiter.release.value=.16;
  bus.gain.value=.86;
  bus.connect(limiter).connect(audio.destination);
  // Two low-level early reflections, with no feedback loop.
  for(const [delay,level,pan] of [[.043,.105,-.46],[.077,.08,.55]]){
    const tap=audio.createDelay(), gain=audio.createGain(), stereo=audio.createStereoPanner();
    tap.delayTime.value=delay; gain.gain.value=level; stereo.pan.value=pan;
    bus.connect(tap).connect(gain).connect(stereo).connect(limiter);
  }
  // Short, diffuse stereo tail. Fixed seed keeps the room consistent across visits.
  const room=audio.createConvolver(), wet=audio.createGain();
  const ir=audio.createBuffer(2,Math.floor(audio.sampleRate*2.4),audio.sampleRate);
  let seed=1727;
  for(let side=0;side<2;side++){
    const channel=ir.getChannelData(side);
    let filtered=0;
    for(let n=Math.floor(audio.sampleRate*.028);n<channel.length;n++){
      seed=(1664525*seed+1013904223)>>>0;
      filtered+=.26*(seed/2147483648-1-filtered);
      channel[n]=filtered*Math.exp(-6.4*n/channel.length);
    }
  }
  room.buffer=ir;wet.gain.value=.185;
  bus.connect(room).connect(wet).connect(limiter);
  const hands=audio.createGain();
  hands.connect(bus);
  return {audio,bus,hands,buffers:new Map(),taps:new Set()};
}

function voice({piece,pad,velocity}){
  const {audio,buffers}=engine;
  const touch=velocity<.5 ? .58 : 1;
  const key=piece.name+':'+pad+':'+touch;
  if(!buffers.has(key)){
    const rate=Math.min(audio.sampleRate,24000);
    const pcm=renderVoice(pad<0?0:frequency(piece.notes[pad]),piece.decay,rate,touch);
    const buffer=audio.createBuffer(1,pcm.length,rate);
    buffer.copyToChannel(pcm,0);
    buffers.set(key,buffer);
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

function hit(event,bus,when,offset=0,buffer=voice(event)){
  const {audio}=engine;
  const source=audio.createBufferSource(), gain=audio.createGain(), stereo=audio.createStereoPanner();
  source.buffer=buffer;
  gain.gain.value=event.velocity;
  stereo.pan.value=event.pad<0 ? .24 : scale[event.pad].x*.68;
  source.connect(gain).connect(stereo).connect(bus);
  source.start(when,offset);
  return source;
}
function enableAudio(){
  engine??=createEngine();
  const {audio}=engine;
  byId('audio-error').textContent='';
  audio.resume().catch(()=>{if(engine?.audio===audio)unavailable()});
}
function unavailable(){
  stop();
  byId('audio-error').textContent='Audio unavailable. Check your browser’s sound settings.';
}
function playPad(pad){
  try{
    enableAudio();
    const {hands,audio,taps}=engine;
    const source=hit({piece,pad,velocity:.84},hands,audio.currentTime);
    taps.add(source);
    source.onended=()=>taps.delete(source);
    light(pad);
  }catch{unavailable()}
}

function silence(){
  cancelAnimationFrame(frame);
  for(const [key,id] of lights){clearTimeout(id);key.classList.remove('ringing')}
  lights.clear();
  if(engine?.taps.size){
    const {audio,hands,taps}=engine;
    hands.gain.setTargetAtTime(0,audio.currentTime,.006);
    for(const source of taps)source.stop(audio.currentTime+.04);
    taps.clear();
    engine.hands=audio.createGain();
    engine.hands.connect(engine.bus);
  }
  if(!performanceBus)return;
  const {bus,sources}=performanceBus;
  const now=engine.audio.currentTime;
  bus.gain.cancelScheduledValues(now);
  bus.gain.setTargetAtTime(0,now,.006);
  for(const source of sources)source.stop(now+.04);
  performanceBus=null;
}
function stop(){
  silence();
  track=null;
  paused=false;
  position=0;
  showState();
  drawScore();
}

function locate(){
  piece=track.chapters.findLast(chapter=>chapter.at<=position).piece;
  showState();
  updateClock();
}
function schedule(){
  try{
    enableAudio();
    const {audio}=engine;
    const {events,duration}=track;
    const bus=audio.createGain();
    bus.connect(engine.bus);
    const sources=[];
    performanceBus={bus,sources};
    // Prepare each distinct strike once. Schedule the whole finite score on
    // the audio clock so slow paints cannot shift a beat or a chapter change.
    const buffers=events.map(voice);
    const now=audio.currentTime+.035;
    start=now-position;
    bus.gain.setValueAtTime(0,now);
    bus.gain.linearRampToValueAtTime(1,now+.008);
    for(const [i,event] of events.entries()){
      const offset=Math.max(0,position-event.at);
      // On resume restore still-ringing notes at their exact sample offset.
      if(offset<buffers[i].duration)
        sources.push(hit(event,bus,Math.max(now,start+event.at),offset,buffers[i]));
    }
    let visible=events.findIndex(e=>e.at>=position);
    function tick(){
      position=Math.max(position,audio.currentTime-start);
      if(position>=duration){stop();return}
      while(visible>=0 && visible<events.length && events[visible].at<=position){
        const event=events[visible++];
        if(piece!==event.piece){piece=event.piece;showState()}
        if(position-event.at<.25)light(event.pad);
      }
      updateClock();
      frame=requestAnimationFrame(tick);
    }
    tick();
  }catch{unavailable()}
}
function begin(run){
  silence();
  track=run;
  paused=false;
  position=0;
  locate();
  drawScore();
  schedule();
}

player.addEventListener('click',()=>track?stop():begin(solos.get(piece)));
journey?.addEventListener('click',()=>track===arc?stop():begin(arc));
pause?.addEventListener('click',()=>{
  if(!paused){
    position=Math.max(position,engine.audio.currentTime-start);
    silence();
  }
  paused=!paused;
  locate();
  if(!paused)schedule();
});
seek?.addEventListener('input',()=>{
  silence();
  position=Number(seek.value);
  locate();
});
seek?.addEventListener('change',()=>{
  if(!track)return;
  if(position>=track.duration)stop();
  else if(!paused)schedule();
});
for(const button of chapters)button.addEventListener('click',()=>{
  begin(solos.get(pieces[button.dataset.chapter]));
});
for(const option of options)option.addEventListener('click',()=>{
  const target=pieces[option.dataset.tuning];
  if(target===piece && track!==arc)return;
  piece=target;
  if(track && !paused)begin(solos.get(piece));
  else stop();
});
showState();
drawScore();
function leave(){
  stop();
  engine?.audio.close().catch(()=>{});
  engine=null;
}
window.addEventListener('pagehide',leave);
document.addEventListener('visibilitychange',()=>{if(document.hidden)leave()});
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
