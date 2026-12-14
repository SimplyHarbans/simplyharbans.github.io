export function capacity(minutes) {
  if (!Number.isInteger(minutes) || minutes<1 || minutes>10) throw new RangeError('Use 1 to 10 minutes');
  const count=Math.min(20,Math.floor(60/minutes));
  return {count,waiting:20-count,total:20*(1+minutes)};
}
if(typeof document!=='undefined'){
  const panel=document.querySelector('.review-demo');
  const input=panel.querySelector('input');
  function update(){
    const {count,waiting,total}=capacity(input.valueAsNumber);
    panel.querySelector('output').value=input.value;
    panel.querySelector('meter[aria-label="With AI"]').value=count;
    panel.querySelector('#done').textContent=count+'/20';
    panel.querySelector('[role="status"]').textContent=total+' minutes of work across both roles. '+
      (waiting?waiting+' plans still waiting at the deadline.':'All 20 plans meet the deadline.');
  }
  input.addEventListener('input',update);
  update();panel.hidden=false;
}
