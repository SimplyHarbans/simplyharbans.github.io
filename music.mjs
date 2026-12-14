import {scale,renderSteel} from './steel.mjs';

const pan=document.getElementById('pan');
const player=document.getElementById('toggle');
const allKeys=scale.map((pitch,index)=>{
  const key=document.createElement('button');
  key.type='button';
  key.className='pad';
  key.style.left=(50+50*pitch.x)+'%';
  key.style.top=(50+50*pitch.y)+'%';
  key.style.width=100*pitch.radius+'%';
  key.setAttribute('aria-label','Play '+pitch.note);
  const caption=document.createElement('span');
  caption.textContent=pitch.note;
  key.append(caption);
  key.addEventListener('click',()=>sound(index));
  pan.append(key);
  return key;
});

let context,active,playing=false;
const timers=new Set();
function later(fn,delay) {
  const id=setTimeout(()=>{timers.delete(id);fn()},delay);
  timers.add(id);
}

function strike(voice,when) {
  const key=allKeys[voice], pitch=scale[voice];
  const start=active.currentTime+when;
  // The fundamental and two sustained partials share a short strike transient.
  for(const [ratio,volume,length] of [[1,.113,3.6],[2,.046,2.3],[3.004,.018,1.85],[4.033,.008,.57],[5.45,.014,.111],[7.2,.018,.048]]){
    const osc=active.createOscillator(),gain=active.createGain();
    osc.frequency.value=pitch.hz*ratio;
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(volume,start+.008);
    gain.gain.exponentialRampToValueAtTime(.00001,start+length);
    osc.connect(gain);gain.connect(active.destination);
    osc.start(start);osc.stop(start+length+.01);
  }
  later(()=>{
    key.classList.add('ringing');
    later(()=>key.classList.remove('ringing'),820);
  },when*1000);
}
function stop(){
  for(const id of timers)clearTimeout(id);
  timers.clear();
  allKeys.forEach(k=>k.classList.remove('ringing'));
  if(context)context.close().catch(()=>{});
  context=active=null;
  player.setAttribute('aria-pressed','false');
  playing=false;
  document.getElementById('playtext').textContent='Play study';
}
async function sound(single){
  if(single===undefined&&playing){stop();return}
  try{
    const Engine=window.AudioContext||window.webkitAudioContext;
    const audio=context??=new Engine();
    await audio.resume();
    if(context!==audio)return;
    active=audio;
    if(single!==undefined){strike(single,.01);return}
    if (playing)return;
    playing=true;
    for(const [at,note] of [[.015,0],[.63,1],[1.51,4],[2.13,6],[2.48,5],[3.39,4],[4.28,8],[4.67,7],[5.12,6],[5.81,4],[6.14,3],[7.4,1],[8.25,0]]){
      strike(note,at);
    }
    player.setAttribute('aria-pressed','true');
    document.getElementById('playtext').textContent='Stop study';
    later(stop,12000);
  }catch{
    stop();
    document.getElementById('tone').textContent='Audio unavailable';
  }
}
player.addEventListener('click',()=>sound());
window.addEventListener('pagehide',stop);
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

