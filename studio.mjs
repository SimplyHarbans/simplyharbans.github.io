import {desk} from './desk.mjs';
import {nok} from './studio-workspace/source/shared/money.mjs';
import {readReport,inspect,history} from './report.mjs';

const get=id=>document.getElementById(id);
const put=(id,value)=>{get(id).textContent=value};
const showReport=()=> {
  const tab=document.querySelector('[data-section="report"]');
  tab.click();
  tab.focus();
  tab.scrollIntoView({block:'start'});
};
get('inspect').onclick=showReport;
let state, pending=false;

function paint(s, notice='') {
  const terms=s.room+' · NOK '+s.priceNok;
  const messages={
    offer:['Initial quote',terms,'A quote does not reserve the room. Pick the conflict path or accept this price.'],
    taken:['Availability changed','Birch was taken','The original quote is still on screen. Try approving it and see which decision the desk needs next.'],
    replacement:['Fresh approval required',terms,'Birch was unavailable. This offer costs NOK 210 more. Decline it or approve the new price.'],
    lost:['Reply interrupted','Did it go through?','The receipt was withheld after a local write. Reload the page if you like, then look up the original command.'],
    recovered:['Receipt recovered',terms,'Retry the same command and compare the booking and invoice IDs.'],
    replayed:['Retry matched',terms,'The same receipt came back. Reservations for this group · '+s.total+'.'],
    declined:['Offer declined','No charge','No reservation or invoice was created for the group.']
  };
  const [phase,title,description]=messages[s.phase];
  put('phase',phase);put('offer',title);put('decision',notice||description);
  put('refs',s.bookingId?'Booking '+s.bookingId+' · Invoice '+s.invoiceId:s.commandId?'Command '+s.commandId:'');
  const status=room=>s.phase==='lost'&&s.room===room?'Unconfirmed':s.bookingId&&s.room===room?'Booked':
    room==='Birch'&&s.rivalTaken?'Taken':'Available';
  put('birch',status('Birch')+' · NOK 330');put('cedar',status('Cedar')+' · NOK 540');
  const controls=get('desk-controls');
  controls.replaceChildren();
  function button(label,action,kind='primary'){
    const b=document.createElement('button');
    b.textContent=label;b.className=kind;
    b.onclick=typeof action==='function'?action:()=>update(action);
    controls.append(b);
  }
  if(s.phase==='offer')button('Another band takes Birch','rival');
  if(['offer','taken','replacement'].includes(s.phase)){
    button(s.phase==='taken'?'Try original approval':'Approve '+s.room+' · NOK '+s.priceNok,'approve',s.phase==='offer'?'secondary':'primary');
    button('Decline','decline','quiet');
  }else if(s.phase==='lost')button('Recover receipt','recover');
  else if(s.phase==='recovered')button('Retry confirmation','retry');
  else button('Open separate sample',showReport);
  get('reset').disabled=false;
}
async function update(action){
  if(pending)return;
  pending=true;
  try{
    state=await desk(action,state);
    paint(state);
  }catch(error){
    if(error.code==='STALE'||error.code==='INVALID'){
      await desk('read').then(next=>{
        state=next;paint(next,'The calendar changed. Review the latest offer before deciding.');
      }).catch(storageError);
    }else storageError();
  }finally{
    pending=false;
    if(action!=='read')get('desk-controls').firstElementChild?.focus({preventScroll:true});
  }
}
function storageError(){
  put('phase','Local storage unavailable');put('offer','Try the pilot report');
  put('decision','This desk uses IndexedDB. Open the recorded run to try the billing checks without saving local data.');
  put('refs','');get('desk-controls').replaceChildren();get('reset').disabled=true;
}
get('reset').onclick=()=>update('reset');
update('read');

let active, generation=0;
const choose=get('request'), fault=get('fault');
function renderTrail(){
  if(!active)return;
  const id=choose.value, queue=active.suggestions?.find(r=>r.request_id===id)?.queue;
  put('queue',queue?'Model suggestion after processing · '+queue:'No model suggestion recorded');
  const rows=history(active,id).map(([title,note,tone])=>{
    const li=document.createElement('li'), body=document.createElement('div');
    const heading=document.createElement('strong'), detail=document.createElement('span');
    li.dataset.tone=tone||'';
    heading.textContent=title;detail.textContent=note;
    body.append(heading,detail);li.append(body);return li;
  });
  get('trail').replaceChildren(...rows);
}
function reconcileCopy(){
  if(!active)return;
  try{
    const r=inspect(active,fault.value);
    get('billbox').dataset.status=r.status;
    const scope=active.scope==='recovered_confirmation'?'recovered booking':'batch check';
    put('billphase',(fault.value?'Modified copy':'Original export')+' · '+scope);
    put('verdict',r.status==='matched'?'Invoices match':r.status==='empty'?'Nothing to bill':'Hold for review');
    put('totals',[r.bookings+' booking'+(r.bookings===1?'':'s'),r.invoices+' invoice'+(r.invoices===1?'':'s'),
      'NOK '+(r.matched_minor/100).toFixed(2)+' matched'].join(' · '));
    const issues=new Set(r.exceptions.flatMap(row=>row.issues.map(issue=>issue.replaceAll('_',' '))));
    const original = active.invoices[0];
    const change = fault.value==='amount' && original.currency==='NOK'
      ? 'Invoice copy changed from '+nok(original.amount_minor)+' to '+nok(original.amount_minor+1)+'. ' : '';
    put('issues',change+(issues.size?'Check for '+[...issues].join(', ')+'.':
      r.matched?'Each booking has one invoice for the same customer, currency and amount.':'No bookings or invoices appear in this export.'));
  }catch{
    get('billbox').dataset.status='review';put('verdict','Invalid amount');
    put('totals','Restore the original invoices.');put('issues','');
  }
}
function display(raw,source){
  active=readReport(raw);
  const recovered=active.scope==='recovered_confirmation';
  get('request-menu').hidden=recovered;
  get('trail').hidden=recovered;
  if(recovered){
    const booking=active.bookings[0];
    const labels={
      registered:'The register contains the original invoice.',
      proposed:'The invoice was proposed but has not been registered.',
      unavailable:'The invoice register was unavailable. Check with the coordinator.',
      conflict:'The register reported a conflict. The coordinator must review it.'
    };
    put('run-title','Recovered confirmation');
    put('report-origin','One booking from a restarted desk. '+labels[active.invoice_status]+
      ' This export contains no shift history.');
    put('queue',booking.room+' · '+booking.slot+' · '+booking.currency+' '+
      (booking.amount_minor/100).toFixed(2)+' · Booking '+booking.booking_id);
    choose.replaceChildren();
    choose.disabled=true;
    get('trail').replaceChildren();
  }else{
    const requests=[...new Set(active.events.map(row=>row.request_id))];
    put('run-title',requests.length+' request'+(requests.length===1?'':'s')+' · '+active.events.length+' events');
    put('report-origin',source+' Select a request to trace it. Billing checks cover the whole batch.');
    choose.replaceChildren(...requests.map(id=>new Option(id,id)));
    choose.disabled=false;
    renderTrail();
  }
  fault.value='';fault.disabled=!active.invoices.length;
  get('undo').disabled=fault.disabled;
  reconcileCopy();put('load-error','');
}
// Invalidate every visible result synchronously, even if reading the file is slow.
function clearReport(message=''){
  active=undefined;
  choose.replaceChildren();
  choose.disabled=true;
  get('request-menu').hidden=true;
  get('trail').replaceChildren();
  get('trail').hidden=true;
  fault.value='';
  fault.disabled=true;
  get('undo').disabled=true;
  for(const id of ['queue','totals','issues'])put(id,'');
  get('billbox').dataset.status=message?'review':'loading';
  put('billphase','Invoice reconciliation');
  put('run-title',message?'No report loaded':'Reading report…');
  put('report-origin',message?'Choose another file or reload the recorded example.':'');
  put('verdict',message?'Report unavailable':'Checking records…');
  put('load-error',message);
}
async function load(file){
  const run=++generation;
  clearReport();
  if(file && file.size>1024*1024){
    clearReport('This file exceeds 1 MB. Choose a smaller synthetic report.');
    return;
  }
  try{
    let raw;
    if(file){
      raw=await file.text();
    }else{
      const response=await fetch('./pilot-report.json');
      if(!response.ok)throw Error();
      raw=await response.text();
    }
    if(run===generation)display(raw,file?'Local file.':'Recorded Python run with fixture approvals.');
  }catch(error){
    if(run!==generation)return;
    if(!file)clearReport('The recorded example could not be loaded. Retry or open a local report.');
    else if(error.message==='Inconsistent recovered confirmation.'){
      clearReport('The recovered booking and invoice status disagree. Obtain a fresh coordinator export.');
    }else clearReport('Could not read this report. Choose a valid timbre.pilot.v1 JSON export.');
  }
}
choose.onchange=renderTrail;
fault.onchange=reconcileCopy;
get('undo').onclick=()=>{fault.value='';if(active)reconcileCopy()};
get('load').onchange=event=>{
  const file=event.target.files[0];event.target.value='';
  if(file)return load(file);
};
get('restore').onclick=()=>load();
load();
