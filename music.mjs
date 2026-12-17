import {scale,renderSteel} from './steel.mjs';
import {pieces,frequency,sequence,renderVoice} from './compositions.mjs?v=13';

const byId=id=>document.getElementById(id);
const pan=byId('pan'), player=byId('toggle'), journey=byId('journey');
const pause=byId('arc-pause'), seek=byId('arc-seek');
const options=[...document.querySelectorAll('[data-tuning]')];
const chapters=[...document.querySelectorAll('[data-chapter]')];
const arc=sequence();
const solos=new Map(Object.values(pieces).map(p=>[p,sequence([p])]));
const minutes=n=>Math.floor(n/60)+':'+String(Math.floor(n)%60).padStart(2,'0');
let piece=pieces.kurd, engine, track=null, paused=false, position=0;
let start=0, frame, performanceBus, previousSession;
const lights=new Map();
const prepared=new Map();
let inView=false, warming=false;
const pads=scale.map((pitch,index)=>{
  const key=document.createElement('button');
  key.type='button';
  key.className='pad';
  key.style.left=(50+50*pitch.x)+'%';
  key.style.top=(50+50*pitch.y)+'%';
  key.style.width=key.style.height=100*pitch.radius+'%';
  key.append(document.createElement('span'));
  // Each finger gets a strike on contact. A multi-finger gesture may never
  // generate a click. Keyboard and accessibility activation still use click.
  if(window.PointerEvent){
    key.addEventListener('pointerdown',event=>{
      if(event.button===0)playPad(index,event.pointerType!=='mouse');
    });
    key.addEventListener('pointerup',unlockOnRelease);
    key.addEventListener('click',event=>{
      if(event.detail===0)playPad(index);
    });
  }else{
    key.addEventListener('touchstart',event=>{
      event.preventDefault();
      for(const touch of event.changedTouches){
        if(key.contains(touch.target))playPad(index,true);
      }
    },{passive:false});
    key.addEventListener('click',()=>playPad(index));
  }
  pan.append(key);
  return key;
});
pan.addEventListener('touchend',unlockOnRelease,{passive:true});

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
  const chord=byId('chord');
  if(chord){
    const notes=piece===pieces.kurd?[0,1,6]:piece===pieces.celtic?[0,1,5]:[0,2,7];
    const [root,fifth,third]=notes.map(i=>piece.notes[i]);
    chord.textContent='Tap '+root+', '+fifth+' and '+third+' together.';
  }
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
  warmPads();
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

// Older WebKit can play the same graph without stereo positioning.
function route(audio,from,to,position){
  if(!audio.createStereoPanner){from.connect(to);return}
  const stereo=audio.createStereoPanner();
  stereo.pan.value=position;
  from.connect(stereo);
  stereo.connect(to);
}
function createEngine(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  // Ask for media playback only on an explicit interaction with the instrument.
  try{
    const session=navigator.audioSession;
    if(session && session.type!=='playback'){
      previousSession=session.type;
      session.type='playback';
    }
  }catch{}
  const audio=new Audio();
  audio.onstatechange=()=>{
    if(engine?.audio!==audio || !audio.currentTime)return;
    if(audio.state!=='interrupted' && audio.state!=='suspended')return;
    clearTimeout(engine.check);
    engine.check=null;
    if(track && !paused){
      if(pause)pauseTrack();
      else stop();
    }else if(engine.taps.size)silence();
  };
  const bus=audio.createGain(), limiter=audio.createDynamicsCompressor();
  limiter.threshold.value=-9; limiter.knee.value=6; limiter.ratio.value=12;
  limiter.attack.value=.002; limiter.release.value=.16;
  bus.gain.value=.86;
  bus.connect(limiter);
  limiter.connect(audio.destination);
  // Two low-level early reflections, with no feedback loop.
  for(const [delay,level,pan] of [[.043,.105,-.46],[.077,.08,.55]]){
    const tap=audio.createDelay(), gain=audio.createGain();
    tap.delayTime.value=delay; gain.gain.value=level;
    bus.connect(tap);
    tap.connect(gain);
    route(audio,gain,limiter,pan);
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
  bus.connect(room);
  room.connect(wet);
  wet.connect(limiter);
  const hands=audio.createGain();
  hands.connect(bus);
  return {audio,bus,hands,buffers:new Map(),taps:new Set()};
}

const voiceKey=(tuning,pad,touch)=>tuning.name+':'+pad+':'+touch;

// Shape one note per idle turn near the instrument. No audio session, device
// access or sound until the first gesture. A quick first tap still works cold.
function warmPads(){
  if(!inView || warming || document.hidden)return;
  warming=true;
  function prepare(){
    warming=false;
    if(!inView || document.hidden)return;
    const pad=piece.notes.findIndex((_,i)=>{
      const key=voiceKey(piece,i,1);
      return !prepared.has(key) && !engine?.buffers.has(key);
    });
    if(pad<0)return;
    if(engine)voice({piece,pad,velocity:.84});
    else prepared.set(voiceKey(piece,pad,1),renderVoice(frequency(piece.notes[pad]),piece.decay,24000));
    warmPads();
  }
  if(window.requestIdleCallback)window.requestIdleCallback(prepare,{timeout:120});
  else setTimeout(prepare,18);
}

function voice({piece,pad,velocity}){
  const {audio,buffers}=engine;
  const touch=velocity<.5 ? .58 : 1;
  const key=voiceKey(piece,pad,touch);
  if(!buffers.has(key)){
    const rate=Math.min(audio.sampleRate,24000);
    const pcm=(rate===24000 && prepared.get(key)) ||
      renderVoice(pad<0?0:frequency(piece.notes[pad]),piece.decay,rate,touch);
    prepared.delete(key);
    const buffer=audio.createBuffer(1,pcm.length,rate);
    buffer.getChannelData(0).set(pcm);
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
  const source=audio.createBufferSource(), gain=audio.createGain();
  source.buffer=buffer;
  gain.gain.value=event.velocity;
  source.connect(gain);
  route(audio,gain,bus,event.pad<0 ? .24 : scale[event.pad].x*.68);
  source.start(when,offset);
  return source;
}
function wake(current,contact=false){
  const {audio}=current;
  // A blocked resume can stay pending until touchend. Keep the strikes queued
  // on the frozen audio clock, and never play a second note on release.
  if(audio.state!=='running'){
    Promise.resolve(audio.resume()).catch(()=>{});
    // A held first touch isn't a failed start. Check after the release gesture.
    if(contact)return;
  }
  if(current.check)return;
  const before=audio.currentTime;
  current.check=setTimeout(()=>{
    current.check=null;
    if(engine===current && audio.currentTime<=before)unavailable();
  },2000);
}
function unlockOnRelease(){
  if(engine && engine.audio.state!=='running'){
    try{wake(engine)}catch{unavailable()}
  }
}
function enableAudio(contact=false){
  if(!engine || engine.audio.state==='closed')engine=createEngine();
  byId('audio-error').textContent='';
  wake(engine,contact);
}
function unavailable(){
  leave();
  byId('audio-error').textContent='Sound didn’t start. Check media volume, then tap a note or Play to retry.';
}
function playPad(pad,contact){
  try{
    enableAudio(contact);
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
  for(const chapter of track.chapters){
    if(chapter.at>position)break;
    piece=chapter.piece;
  }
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
function pauseTrack(){
  position=Math.max(position,engine.audio.currentTime-start);
  silence();
  paused=true;
  locate();
}
pause?.addEventListener('click',()=>{
  if(!paused)return pauseTrack();
  paused=false;
  locate();
  schedule();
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
if(window.IntersectionObserver){
  const observer=new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    if(inView)warmPads();
    else prepared.clear();
  },{rootMargin:'240px'});
  observer.observe(pan);
}
function leave(){
  stop();
  prepared.clear();
  if(engine){
    clearTimeout(engine.check);
    engine.audio.onstatechange=null;
    if(engine.audio.state!=='closed')engine.audio.close().catch(()=>{});
    engine=null;
  }
  if(previousSession!==undefined){
    try{navigator.audioSession.type=previousSession}catch{}
    previousSession=undefined;
  }
}
window.addEventListener('pagehide',leave);
document.addEventListener('visibilitychange',()=>document.hidden?leave():warmPads());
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
