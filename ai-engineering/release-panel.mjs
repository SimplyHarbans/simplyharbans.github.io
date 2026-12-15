import {reference, changes, assessRelease} from './release.mjs?v=3';

const get=id=>document.getElementById(id);
const menu=get('gate-example');
const selected=new URL(location.href).searchParams.get('gate');
if (selected && Object.hasOwn(changes,selected)) menu.value=selected;

function render(updateAddress=false) {
  const key=menu.value;
  const state={...reference,...changes[key]};
  const decision=assessRelease(state);
  get('gate-outcome').textContent=decision.outcome;
  get('gate-reason').textContent=decision.reason;
  get('gate-id').textContent='Reviewed '+state.reviewed+' · Proposed '+state.proposed;
  get('gate-status').replaceChildren(...decision.checks.map(check=>{
    const li=document.createElement('li'), flag=document.createElement('strong');
    li.append(check.name);
    flag.textContent=check.status;
    flag.dataset.state=check.status;
    li.append(flag);
    return li;
  }));
  const observed=decision.checks.find(row=>row.name==='Runtime read-back');
  get('gate-target').textContent=observed.status==='Pending'?'Target check pending':'Runtime reports '+state.observed;
  get('gate-comparison').hidden=observed.status!=='Passed';
  const read=state.read;
  get('gate-unit').textContent=read ? read.units.join(', ') : 'Unknown';
  get('gate-read').textContent=read ? read.page+' · '+read.elapsedMs+' ms' : 'No response';
  const link=new URL(location.href);
  link.search=new URLSearchParams({gate:key});
  link.hash='release-check';
  get('gate-link').href=link.href;
  if(updateAddress){
    const current=new URL(location.href);
    current.searchParams.set('gate',key);
    current.hash=link.hash;
    history.replaceState(history.state,'',current);
  }
}
menu.addEventListener('change',()=>render(true));
render();
