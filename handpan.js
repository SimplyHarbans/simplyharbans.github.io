// The engineering archive shares the portfolio's instrument and scores.
const pan=document.getElementById('pan');
const art=pan.closest('figure');
const phone=matchMedia('(max-width:720px)');
function placeInstrument(){
  const container=document.querySelector(phone.matches?'#sound':'.hero');
  if(art.parentElement!==container)container.append(art);
}
placeInstrument();
phone.addEventListener('change',placeInstrument);
import('./music.mjs?v=11');
