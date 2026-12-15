import { dispatch, lots } from './dispatch.mjs?v=2';
import { calls, voyage } from './planner.mjs?v=2';
import { saveJSON } from './download.mjs';
const byId=id=>document.getElementById(id);
const place=p=>p<0?'Waitlist':calls[p].name;
function paint(){
  const r=dispatch(byId('incident').value,byId('goal').value);
  const {first,plan,checks,loadable}=r;
  const spaces=loadable.reduce((sum,n)=>sum+n,0);
  const expanded=byId('manifest').querySelector('details')?.open;
  const summary=result=>`<strong>${result.volume}</strong> containers · ${result.orders} of 6 shipments`;
  const rows=lots.map(({id,name,units},i)=>{
    const a=first.assignment[i],b=plan.assignment[i];
    return `<tr><th scope="row">${id} · ${name}<small>${units} containers</small></th><td>${place(a)}</td><td class="${b<0?'blocked':'allowed'}">${place(b)}${a===b?'':' *'}</td></tr>`;
  }).join('');
  const lanes=calls.map(({name},p)=>{
    const booked=lots.filter((_,i)=>plan.assignment[i]===p);
    const count=booked.reduce((n,l)=>n+l.units,0);
    const note=loadable[p]?(loadable[p]-count)+' free':p===2?'Conflicting notices':'Discharge only';
    return `<div><b>${name}</b><div class="bays" aria-hidden="true">${booked.map(l=>`<i style="width:${l.units*100/loadable[p]}%">${l.id}</i>`).join('')}</div><small>${count} loaded · ${note}</small></div>`;
  }).join('');
  const change=plan.assignment.filter((p,i)=>first.assignment[i]!==p).length;
  byId('manifest').innerHTML=`<div class="scores"><div>First come, first served<br>${summary(first)}</div><div>Optimised<br>${summary(plan)}</div></div>
    <p class="small">Optimised plan uses ${plan.volume} of ${spaces} permitted loading spaces. ${change?'':'Both plans assign the same shipments.'}</p>
    <div class="lanes">${lanes}</div>
    <p class="explain">${r.incident==='withdraw'?'Gothenburg has lost loading permission. Machinery and timber have no other agreed pickup.':r.incident==='conflict'?'Two Aarhus notices disagree. All Aarhus loads are on hold until the terminal resolves the conflict.':r.incident==='late'?'An earlier booking took 12 spaces at Aarhus, leaving 18 for this batch.':r.objective==='volume'?'Move paper to Aarhus and leave all 20 Gothenburg spaces for machinery. More containers sail, but fewer customers get a shipment.':'Count whole shipments first. A smaller lot can displace machinery even when that leaves space unused.'}</p>
    <table><thead><tr><th>Shipment</th><th>First come</th><th>Optimised</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="small">${change?'* '+change+' changed assignments · ':''}${r.states} distinct planning states evaluated.</p>
    <details ${expanded?'open':''}><summary>Inspect the rules and the algorithm</summary><p>Each shipment travels intact. First come takes the first eligible port in schedule order. The optimiser also tries waiting. It remembers the best remaining plan for each combination of shipment and free spaces. Ties use the other objective, then earlier shipments and ports.</p>
    ${lots.map((l,i)=>`<p><b>${l.id}</b> · ${checks[i].map((reason,p)=>place(p)+': '+reason).join(' · ')}</p>`).join('')}
    <p>Eligibility is checked before competing requests take space. The optimiser uses the same permission rules as the single booking below. This batch is a separate what-if scenario and never writes to the booking ledger.</p>
    <a href="https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/port-call/dispatch.mjs">Planning code</a> · <a href="https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/dispatch.test.mjs">Independent enumeration test</a></details>`;
  byId('export-plan').onclick=()=>{
    const doc={schema:'port-call.what-if.v1',voyage,ports:calls.map(c=>c.name),lots,...r,legend:'Synthetic scenario only. Port indices are zero-based. -1 means waitlist. Capacity includes unavailable stops. Loadable counts only spaces permitted for loading.'};
    saveJSON(doc,voyage+'-'+r.incident+'-'+r.objective+'.json');
  };
}
byId('reset-plan').onclick=()=>{
  byId('goal').value='volume';
  byId('incident').value='clear';
  paint();
  byId('goal').focus();
};
byId('incident').onchange=byId('goal').onchange=paint;
paint();
