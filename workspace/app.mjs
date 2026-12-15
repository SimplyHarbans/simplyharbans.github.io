import {makeAdapter,WorkspaceError,catalog} from './adapter.mjs?v=9';
import {readBilling, needsComparison, differences} from './billing.mjs?v=2';
const mode=document.querySelector('meta[name=runtime]')?.content==='guest'?'guest':'server';
const {demoCue,demoDate,demoRequest,guestEdits}=mode==='guest'?await import('./demo.mjs?v=2'):{};
const brandMark=mode==='guest'
  ? '<img class="brand-mark" src="../assets/branding/mandala.png?v=royal1" width="128" height="128" alt="">'
  : '<img src="./mark.svg" width="36" height="36" alt="">';
const api=makeAdapter(mode),app=document.getElementById('app');
const root=mode==='guest'?'../':'https://simplyharbans.github.io/';
const source='https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake';
const repository='https://github.com/SimplyHarbans/simplyharbans.github.io';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>v===null||v===undefined?'Not reviewed':new Intl.NumberFormat('en-GB',{style:'currency',currency:'NOK',minimumFractionDigits:v%100?2:0,maximumFractionDigits:2}).format(v/100);
const dateLabel=(d,short=false)=>new Date(d+'T12:00:00').toLocaleDateString('en-GB',{weekday:short?undefined:'short',day:'numeric',month:short?'short':'long'});
const clock=d=>new Date(d).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const duration=n=>n%60?n/60+' hours':n/60+' '+(n===60?'hour':'hours');
const initial=s=>(s||'').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const svg=(name,extra='')=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${{queue:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h2m4 0h2m-8 3h2"/>',guide:'<path d="M12 7c-3-3-7-2-9-1v14c3-2 6-2 9 0 3-2 6-2 9 0V6c-3-1-6-2-9 1Zm0 0v13"/>',plus:'<path d="M12 5v14M5 12h14"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',check:'<path d="m5 12 4 4 10-10"/>',back:'<path d="m14 6-6 6 6 6"/>',export:'<path d="M12 3v12m-4-4 4 4 4-4M4 17v4h16v-4"/>',room:'<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M11 21V7h6v14M14 14h.01"/>'}[name]||''}</svg>`;
const statusNames={REQUESTED:'Needs an offer',QUOTED:'Awaiting approval',APPROVED:'Ready to book',BOOKED:'Invoice to review',BILLING_HOLD:'Invoice on hold',READY:'Ready for sign-off',CLOSED:'Closed',CANCELLED:'Cancelled'};
const statusClasses={REQUESTED:'requested',QUOTED:'quoted',APPROVED:'approved',BOOKED:'booked',BILLING_HOLD:'hold',READY:'booked',CLOSED:'closed',CANCELLED:'cancelled'};
const status=c=>`<span class="status ${pendingFor(c.id)?'unknown':statusClasses[c.status]}">${pendingFor(c.id)?'Check confirmation':statusNames[c.status]||esc(c.status)}</span>`;
const button=(action,text,style='',extra='')=>`<button type="button" class="button ${style}" data-action="${action}" ${extra}>${text}</button>`;
const link=(url,label,style='secondary')=>`<a class="button ${style}" href="${esc(url)}">${label}</a>`;
let session,workspace={cases:[],rooms:catalog,metrics:{}},active=null,route='requests',filter='open',search='',busy=false,alert=null,draft=null,requestId=crypto.randomUUID(),newValues={},navigation=0,guided=false;
const demoKey='timbre.workspace.guided-case.v1';
function pendingKey(){return 'timbre.workspace.pending.'+mode+'.'+(session?.staff||'guest');}
function pendingMap(){try{return JSON.parse(localStorage.getItem(pendingKey())||'{}');}catch{return {};}}
function pendingFor(id){return pendingMap()[id];}
function rememberPending(id,value,completedId){
  try{
    const all=pendingMap();
    if(value)all[id]=value;
    else if(all[id]?.operationId===completedId)delete all[id];
    else return;
    localStorage.setItem(pendingKey(),JSON.stringify(all));
  }
  catch{throw new WorkspaceError('Enable browser storage before booking so the recovery reference survives a reload.',503,'storage');}
}
function path(){const parts=location.hash.replace(/^#\/?/,'').split('/');return {page:(['requests','calendar','guide','new','case'].includes(parts[0])||mode==='guest'&&parts[0]==='demo')?parts[0]:'requests',id:parts[1]};}
function announce(text){document.getElementById('announcer').textContent=text;}
function setBusy(value){busy=value;document.querySelectorAll('button[data-action],form button[type=submit]').forEach(b=>{if(b.dataset.keepDisabled!=='true')b.disabled=value;});document.getElementById('main')?.setAttribute('aria-busy',String(value));}
function banner(){return alert?`<div class="alert ${alert.good?'success':''}" role="${alert.good?'status':'alert'}"><div>${esc(alert.message)}${alert.signin?' <a href="/login">Sign in again</a>':''}</div><button type="button" data-action="dismiss" aria-label="Dismiss message">${svg('close')}</button></div>`:'';}
function flash(message,good=false,signin=false){alert={message,good,signin};const n=document.getElementById('banner');if(n)n.innerHTML=banner();announce(message);}
function nav(){return `<aside class="sidebar"><div class="sidebar-top"><a class="brand" href="#/requests">${brandMark}Timbre</a><p class="studio-label">Studio workspace</p></div><nav class="nav" aria-label="Workspace">${[['requests','queue','Requests'],['calendar','calendar','Schedule'],['guide','guide','Studio guide'],...(mode==='guest'?[['demo','guide','Two-minute demo']]:[])].map(([id,icon,name])=>`<a href="#/${id}" ${id==='demo'&&guided||route===id||id==='requests'&&!guided&&['new','case'].includes(route)?'aria-current="page"':''}>${svg(icon)}${name}${id==='requests'?`<span class="count">${workspace.cases.filter(c=>!['CLOSED','CANCELLED'].includes(c.status)).length}</span>`:''}</a>`).join('')}</nav><div class="side-bottom"><strong>Built around the rehearsal</strong>One agreement, one booking and a price the studio can account for.<a href="${root}">Harbans Grewal · Portfolio</a></div></aside>`;}
function shell(content){
  const context=mode==='guest'
    ? '<nav class="top-context portfolio-links" aria-label="Portfolio"><a href="../">Portfolio</a><a href="../#demos">Demos</a></nav>'
    : `<p class="top-context"><b>Oslo studio</b> <span aria-hidden="true">/</span> ${new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short'})}</p>`;
  const more=mode==='guest'?`
    <a href="../port-call/">Logistics</a><a href="../banking/">Clearing Desk</a>
    <a href="${repository}/blob/main/workspace/adapter.mjs">Guest implementation</a>
    <a href="${repository}/blob/main/workspace/evidence/guided-browser.cjs">Browser test</a>
    <a href="${repository}/tree/main/workspace/evidence/acceptance">Verified example</a>`:'';
  app.innerHTML=`<div class="layout">${nav()}<div class="workspace"><header class="topbar">${context}<div class="account"><span class="mode-tag">${mode==='guest'?'Guest demonstration':'Signed-in workspace'}</span><span class="avatar" aria-hidden="true">${initial(session?.staff||'Guest')}</span><span class="identity">${esc(session?.staff)}</span>${mode==='server'?'<button type="button" class="plain" data-action="logout">Sign out</button>':''}</div></header><main id="main" class="content" tabindex="-1"><div id="banner">${banner()}</div>${content}<footer class="view-foot"><span>${mode==='guest'?'Saved in this browser on this device':'Saved to your staff workspace'} · Fictional studio, no real charges</span><nav aria-label="Related work">${more}<a href="${source}">Spring service</a></nav></footer></main></div></div>`;
}
function head(title,sub,action=true){return `<div class="view-head"><div><p class="eyebrow">Studio operations</p><h1>${title}</h1>${sub?`<p class="lede">${sub}</p>`:''}</div>${action?`<a class="button" href="#/new">${svg('plus')}New request</a>`:''}</div>`;}
function welcome(){return `<section class="welcome-card" aria-labelledby="welcome-title"><div><p class="eyebrow welcome-eyebrow">Welcome to the desk</p><h2 id="welcome-title">Make room for the music</h2><p>Start with two fictional enquiries, or bring your own example. You’ll choose a room, record the group’s decision and check the final invoice.</p><div class="actions">${button('start-samples','Open a demo workspace')}${button('start-blank','Start with a blank desk','secondary')}</div><small>This guest version saves on your device. Enter fictional details only.</small></div><ol class="welcome-steps"><li><div><strong>Understand the request</strong><span>People, access, date and duration.</span></div></li><li><div><strong>Agree the right room</strong><span>A changed offer needs fresh approval.</span></div></li><li><div><strong>Close with confidence</strong><span>Recover a lost reply and check the price.</span></div></li></ol></section>`;}
function metrics(){const c=workspace.cases;return `<section class="metric-strip" aria-label="Workspace summary">${[
  ['Open requests',c.filter(c=>!['CLOSED','CANCELLED'].includes(c.status)).length,'From enquiry to sign-off'],
  ['Awaiting approval',c.filter(c=>c.status==='QUOTED'&&!pendingFor(c.id)).length,'An offer is ready to discuss'],
  ['Invoice exceptions',c.filter(c=>c.status==='BILLING_HOLD'&&!pendingFor(c.id)).length,'Needs a coordinator’s review']
].map(([label,value,detail])=>`<div class="metric"><label>${label}</label><span class="value">${value}</span><small>${detail}</small></div>`).join('')}</section>`;}
function queueRows(){
  const cases=workspace.cases.filter(c=>(filter==='all'||filter==='open'&&!['CLOSED','CANCELLED'].includes(c.status)||filter==='closed'&&['CLOSED','CANCELLED'].includes(c.status))&&(!search||[c.title,c.musician,pendingFor(c.id)?null:c.booking?.id].join(' ').toLowerCase().includes(search.toLowerCase()))).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  if(!cases.length)return `<div class="empty">${svg('queue')}<h3>${search?'No matching requests':filter==='closed'?'Nothing closed yet':'The desk is clear'}</h3><p>${search?'Try a group name or booking reference.':filter==='closed'?'Signed-off and cancelled requests will remain here for reference.':'Create a request when a musician gets in touch.'}</p>${!search&&filter!=='closed'?link('#/new','Add a rehearsal request',''):''}</div>`;
  return `<ul class="queue-list">${cases.map(c=>`<li><a class="queue-row" href="#/case/${esc(c.id)}"><span class="initials" aria-hidden="true">${esc(initial(c.musician))}</span><div><h3>${esc(c.title)}</h3><p class="details">${esc(c.musician)} · ${dateLabel(c.date,true)}, ${esc(c.start)}</p></div><div class="row-end">${status(c)}<small>${c.people} people · ${duration(c.durationMinutes)}</small></div></a></li>`).join('')}</ul>`;
}
function bookings(){return workspace.cases.filter(c=>c.booking&&!pendingFor(c.id)&&c.status!=='CANCELLED').sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));}
function upcoming(){const list=bookings().slice(0,4);return `<section class="panel"><div class="panel-head"><h2>On the calendar</h2><a href="#/calendar" class="quiet">View all</a></div>${list.length?`<ul class="schedule-list">${list.map(c=>{const d=new Date(c.date+'T12:00:00');return `<li class="schedule-row"><div class="day"><span>${d.toLocaleDateString('en-GB',{month:'short'})}</span><strong>${d.getDate()}</strong></div><div><h3><a href="#/case/${esc(c.id)}">${esc(c.musician)}</a></h3><p>${esc(c.start)} · ${esc(c.booking.roomName)}</p><p>${duration(c.durationMinutes)} · ${money(c.booking.amountOre)}</p></div></li>`;}).join('')}</ul>`:`<p class="quiet">A room appears here once its approved offer is booked.</p>`}</section><section class="helper-note"><h3>Every changed offer needs a decision</h3><p>If the room or price changes, check with the musician again. The desk keeps the agreed price through booking and billing.</p><a href="#/guide">How the studio desk works</a></section>`;}
function renderRequests(){shell(`${head('Your rehearsal desk','Keep requests moving, from the first message to the final invoice.')}${mode==='guest'&&!workspace.started?welcome():''}${metrics()}<div class="columns"><section class="queue" aria-label="Rehearsal requests"><div class="filterline"><div class="filters" aria-label="Request filter">${[['open','Open'],['closed','Closed'],['all','All requests']].map(([k,n])=>`<button type="button" data-filter="${k}" aria-pressed="${filter===k}">${n}</button>`).join('')}</div><label class="search"><span class="sr">Search by group or booking reference</span>${svg('search')}<input type="search" id="search" placeholder="Search requests" value="${esc(search)}"></label></div><div id="queue-body">${queueRows()}</div></section><aside class="aside-grid">${upcoming()}</aside></div>`);}
function renderCalendar(){const list=bookings(),days=[...new Set(list.map(c=>c.date))];shell(`${head('The rehearsal schedule','Confirmed rooms, with the agreement behind each booking.')}${days.length?days.map(day=>`<section class="calendar-group"><h2>${dateLabel(day)}</h2><ul class="calendar-entries">${list.filter(c=>c.date===day).map(c=>`<li><a href="#/case/${c.id}" class="calendar-entry"><strong>${esc(c.start)}</strong><div><h3>${esc(c.musician)}</h3><p>${esc(c.booking.roomName)} · ${duration(c.durationMinutes)} · ${money(c.booking.amountOre)}</p></div>${status(c)}</a></li>`).join('')}</ul></section>`).join(''):`<section class="panel empty">${svg('calendar')}<h3>There’s space to make music</h3><p>Your confirmed rehearsal bookings will appear here. Start with a request and an approved offer.</p>${link('#/requests','Go to requests','')}</section>`}`);}
function formValues(){const f=document.getElementById('request-form');if(!f)return newValues;const d=Object.fromEntries(new FormData(f));return {...d,reviewed:d.reviewed==='on'};}
function tomorrow(){const d=new Date();d.setDate(d.getDate()+1);return d.toLocaleDateString('en-CA');}
function times(selected){return Array.from({length:30},(_,i)=>`${String(8+Math.floor(i/2)).padStart(2,'0')}:${i%2?'30':'00'}`).map(v=>`<option value="${v}" ${v===selected?'selected':''}>${v}</option>`).join('');}
function renderNew(){
  const v={title:'',musician:'',message:'',date:tomorrow(),start:'10:00',durationMinutes:'120',people:'4',stepFree:'',reviewed:false,...newValues};
  const suggest=draft?.candidate;
  shell(`${head('A new rehearsal','Capture the request, then make an offer that fits.',false)}<div class="case-main"><section class="panel task-panel"><form id="request-form" class="form-stack"><div class="form-grid"><label class="field">Rehearsal title<input name="title" maxlength="120" minlength="2" required autocomplete="off" placeholder="e.g. Northbound rehearsal" value="${esc(v.title)}"></label><label class="field">Musician or group<input name="musician" maxlength="100" minlength="2" required autocomplete="off" placeholder="Who is the room for?" value="${esc(v.musician)}"></label><div class="field full"><label for="musician-message">Their message</label><textarea id="musician-message" aria-describedby="message-note" name="message" maxlength="500" required placeholder="Add the musician’s request. English or Norwegian is fine.">${esc(v.message)}</textarea><small id="message-note">Use fictional messages in this demonstration.</small></div></div>${mode==='server'&&session.modelEnabled?`<div class="actions">${button('draft','Suggest details from this message','secondary')}<span class="quiet">You review every suggestion.</span></div>`:''}${draft?`<div class="notice ${suggest?'':'warning'} suggestion" role="status"><strong>${suggest?'Review the suggested details':'The message needs your review'}</strong>${suggest?`The draft below follows these phrases in the request.<q>${esc(suggest.groupQuote)}</q><q>${esc(suggest.timeQuote)}</q><q>${esc(suggest.accessQuote)}</q>`:draft.status==='unavailable'?'The model did not return a usable draft. You can enter the confirmed details yourself.':'Check the missing or ambiguous details with the musician before continuing.'}</div>`:''}<div class="form-grid"><label class="field">Rehearsal date<input type="date" name="date" required value="${esc(v.date)}"></label><label class="field">Start time<select name="start" required>${times(v.start)}</select></label><label class="field">Length<select name="durationMinutes">${[60,90,120,180].map(n=>`<option value="${n}" ${String(n)===String(v.durationMinutes)?'selected':''}>${duration(n)}</option>`).join('')}</select></label><label class="field">People<input type="number" name="people" min="1" max="8" step="1" required value="${esc(v.people)}"></label><label class="field full">Step-free access<select name="stepFree" required><option value="">Confirm with the musician</option><option value="true" ${v.stepFree==='true'?'selected':''}>Required</option><option value="false" ${v.stepFree==='false'?'selected':''}>Stairs are fine</option></select></label></div><label class="checkbox"><input type="checkbox" name="reviewed" required ${v.reviewed?'checked':''}>I checked the date, time, group size and access needs against the request.</label><div class="form-actions"><button type="submit" class="button">Save &amp; find a room</button><a class="button secondary" href="#/requests">Back to requests</a>${mode==='guest'?button('clear-request','Discard draft','secondary'):''}</div></form></section><aside><section class="panel"><div class="panel-head"><h2>The studio rooms</h2></div>${catalog.map(r=>`<div class="schedule-row"><span class="day" aria-hidden="true"><strong>${r.capacity}</strong><span>places</span></span><div><h3>${r.name}</h3><p>${r.stepFree?'Step-free access':'Stairs to room'}</p><p>${money(r.hourlyOre)} per hour</p></div></div>`).join('')}</section><section class="helper-note"><h3>A useful brief comes first</h3><p>The desk checks capacity, access needs and overlapping bookings. Selecting a room creates an offer. A reservation follows the musician’s approval.</p></section></aside></div>`);
}
function progress(c){const stage={REQUESTED:0,QUOTED:1,APPROVED:2,BOOKED:3,BILLING_HOLD:3,READY:3,CLOSED:4,CANCELLED:4}[pendingFor(c.id)?'APPROVED':c.status]??0;return `<ol class="progress" aria-label="Rehearsal progress">${['Request','Agreement','Booking','Invoice','Complete'].map((label,i)=>`<li class="${i<stage?'complete':''}" ${i===stage?'aria-current="step"':''}>${label}</li>`).join('')}</ol>`;}
function facts(c){return `<dl class="facts"><div><dt>Date</dt><dd>${dateLabel(c.date,true)}</dd></div><div><dt>Start &amp; length</dt><dd>${esc(c.start)} · ${duration(c.durationMinutes)}</dd></div><div><dt>Group</dt><dd>${c.people} people</dd></div><div><dt>Access</dt><dd>${c.stepFree?'Step-free required':'Stairs are fine'}</dd></div><div><dt>Reviewed by</dt><dd>${esc(session.staff)}</dd></div></dl>`;}
function history(c){
  const pending=Boolean(pendingFor(c.id));
  const events=pending?c.events.slice(0,c.events.findLastIndex(e=>e.type==='approval_recorded')+1):c.events;
  const note=pending?'<p class="quiet">Booking events will appear once the outcome is confirmed.</p>':'';
  return `<section class="panel events-panel"><h3>Decision history</h3>${note}<ol class="timeline">${[...events].reverse().map(e=>`<li><time datetime="${esc(e.at)}">${new Date(e.at).toLocaleDateString('en-GB',{day:'numeric',month:'short'})} · ${clock(e.at)}</time>${esc(e.detail)}<span class="actor">${esc(e.actor)}</span></li>`).join('')}</ol></section>`;
}
function requestAside(c){return `<aside class="case-aside"><section class="panel"><div class="panel-head"><h2>The request</h2></div><p class="request-note">${esc(c.message)}</p>${facts(c)}</section>${history(c)}</aside>`;}
function roomOptions(c,eligibleOnly=false){return `<div class="room-options">${c.rooms.filter(r=>!eligibleOnly||r.eligible).map(r=>`<article class="room-option ${r.eligible&&r.available?'suggested':''}"><div class="room-plan" aria-hidden="true"><span></span><span></span><span class="instrument"></span></div><h3 class="room-name">${esc(r.name)}</h3><div class="room-rate">${money(r.amountOre)}</div><p class="room-info">Up to ${r.capacity} people<br>${r.stepFree?'Step-free access':'Stairs to room'}</p>${r.eligible&&r.available?button('quote','Offer '+esc(r.name),'secondary',`data-room="${esc(r.id)}"`):`<span class="quiet">${!r.eligible?'Doesn’t meet the request':'Already reserved at this time'}</span>`}</article>`).join('')}</div>`;}
function cancelControl(c){return !c.booking?`<details class="edit-inline"><summary>Close this request without booking</summary><form id="cancel-form"><label class="field">Reason<input name="reason" required minlength="3" maxlength="300" placeholder="e.g. The group no longer needs a room"></label><div class="form-actions"><button type="submit" class="button danger">Close request</button></div></form></details>`:'';}
function testControl(c){let actions='';if(c.quote&&!c.booking)actions+=button('conflict','Let another band take this room','secondary');if(c.status==='APPROVED')actions+=button('lost','Book & interrupt the reply','secondary');if(c.booking&&c.status!=='CLOSED')actions+=button('wrong-price','Use a different price in both records','secondary');return actions?`<details class="test-controls"><summary>Try an interruption or pricing mistake</summary><p>These controls deliberately change synthetic records so you can inspect recovery. No external reservation or payment takes place.</p><div class="actions">${actions}</div></details>`:'';}
function quoteCard(c){const q=c.quote;return `<section class="quote-card"><div class="quote-top"><div><h3>${esc(q.roomName)}</h3><p>${dateLabel(c.date,true)} · ${esc(c.start)}</p><p>${duration(c.durationMinutes)} · ${c.people} people</p></div><div class="quote-total"><strong>${money(q.amountOre)}</strong><small>Total for this rehearsal</small></div></div></section>`;}
function quoted(c){return `<h2>An offer to agree on</h2><p class="intro">Discuss the room and price with ${esc(c.musician)}. Record their decision when they accept this offer.</p>${quoteCard(c)}<form id="approve-form"><label class="field">Who accepted the offer?<input name="acceptedBy" minlength="2" maxlength="100" required autocomplete="off" value="${esc(c.musician)}"></label><label class="checkbox approval-check"><input type="checkbox" name="accepted" required>I confirm the musician accepted this room, time and total price.</label><div class="form-actions"><button type="submit" class="button">Record approval</button></div><p class="help-text">You are recording their decision as coordinator. The musician is not signed in here.</p></form><details class="edit-inline"><summary>Offer a different room</summary><p class="help-text room-change-note">A new offer needs a new approval.</p>${roomOptions(c)}</details>${guided?'':testControl(c)}${cancelControl(c)}`;}
function approved(c){const available=c.rooms.some(r=>r.id===c.quote.roomId&&r.available&&r.eligible);return `<h2>${available?'Ready to reserve the room':'Choose a replacement room'}</h2><p class="intro">${available?esc(c.approval.acceptedBy)+' accepted this offer. Check availability once more and confirm the rehearsal.':'The offered room is no longer available at this time. Choose another room, then record fresh approval.'}</p>${quoteCard(c)}<p class="notice">Approval recorded by ${esc(c.approval.recordedBy)} at ${clock(c.approval.at)}. The accepted price is ${money(c.quote.amountOre)}.</p>${available?`<div class="actions grow">${guided?button('lost','Book & interrupt the reply'):button('book','Confirm booking')}</div><details class="edit-inline"><summary>Offer a different room</summary><p class="help-text room-change-note">A new offer needs a new approval.</p>${roomOptions(c)}</details>`:roomOptions(c)}${guided?'':testControl(c)}${cancelControl(c)}`;}
function uncertain(c){const operation=pendingFor(c.id);return `<h2>Did the booking go through?</h2><p class="intro">The confirmation reply was interrupted. Check the saved result before making another reservation.</p><div class="notice warning"><strong>The original booking attempt is retained.</strong>Recovery and retry both refer to that same attempt.</div>${c.quote?quoteCard(c):''}<div class="actions grow">${button('recover','Recover confirmation')}${button('retry','Retry the same booking','secondary')}</div><p class="help-text">Reloading this page keeps the recovery reference. Use it to check whether this attempt produced a booking.</p><details class="test-controls"><summary>Recovery reference</summary><p class="code">${esc(operation.operationId)}</p></details>`;}
function billingForm(c){const b=c.billing;return `<form id="billing-form"><div class="form-grid"><label class="field">Amount in the studio register<input type="number" name="register" min="0" max="999999.99" step=".01" required inputmode="decimal" value="${b.registerOre==null?'':(b.registerOre/100).toFixed(2)}" placeholder="NOK"></label><label class="field">Amount on the invoice<input type="number" name="invoice" min="0" max="999999.99" step=".01" required inputmode="decimal" value="${b.invoiceOre==null?'':(b.invoiceOre/100).toFixed(2)}" placeholder="NOK"></label></div><div class="form-actions"><button type="submit" class="button">Compare with the agreement</button>${button('fill-agreed','Fill with the agreed amount','secondary')}</div><p class="help-text">These are synthetic finance records. Neither action issues an invoice or charges a musician.</p></form>`;}
function handoff(c){const b=c.booking,f=c.billing;if(!b||!f)return '';const payload={schema:'timbre.handoff.v2',bookingId:b.id,room:b.roomName,start:b.start,approvedOre:b.amountOre,recordedOre:f.registerOre,invoiceOre:f.invoiceOre,invoiceId:f.invoiceId,date:b.date,durationMinutes:b.durationMinutes};const viewer=mode==='guest'?'../studio-workspace/index.html':'../comparison/index.html';return viewer+'?desk=1#handoff='+btoa(JSON.stringify(payload)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
function compareLink(c){const url=handoff(c);return url?`<a href="${esc(url)}" class="button secondary" target="_blank" rel="noopener noreferrer">Compare in React &amp; Angular</a>`:'';}
function invoiceLines(c){
  const b=c.billing;
  const deltas=differences(b).map(({label,deltaOre})=>
    `<div class="invoice-line diff"><span>${label}</span><strong>${money(Math.abs(deltaOre))} ${deltaOre<0?'too low':'too high'}</strong></div>`
  ).join('');
  return `<div class="invoice-lines"><div class="invoice-line first"><div>Accepted agreement<small>${esc(c.booking.roomName)} · ${esc(c.start)} · ${duration(c.durationMinutes)}</small></div><strong>${money(c.booking.amountOre)}</strong></div><div class="invoice-line"><span>Studio register</span><strong>${money(b.registerOre)}</strong></div><div class="invoice-line"><span>Invoice</span><strong>${money(b.invoiceOre)}</strong></div>${deltas}</div>`;}
const incorrectAmount=booking=>booking.amountOre===33000?54000:33000;
function finance(c){if(c.status==='BOOKED')return `<h2>The room is confirmed</h2><p class="intro">Match both finance records to the musician’s accepted agreement before signing off.</p><div class="completed-reference"><strong>${esc(c.booking.id)}</strong><span>${esc(c.booking.roomName)} · ${money(c.booking.amountOre)}</span></div>${guided?`<p class="notice">The studio register and invoice each show <strong>${money(incorrectAmount(c.booking))}</strong></p><div class="actions grow">${button('wrong-price','Compare two matching but wrong amounts')}</div>`:`<div class="finance-entry">${billingForm(c)}</div><div class="actions grow comparison-link">${compareLink(c)}</div>${testControl(c)}`}`;const hold=c.status==='BILLING_HOLD';return `<h2>${hold?'Hold this invoice':'Ready for final sign-off'}</h2><p class="intro">${hold?'Check both finance records against the last accepted price. Agreement between two records alone is insufficient.':'The accepted booking, studio register and invoice agree. Close the request when your review is complete.'}</p>${invoiceLines(c)}${hold?`<div class="notice warning">${c.billing.registerOre===c.billing.invoiceOre?'Both finance records agree with each other, but use a different price from the accepted offer.':'The finance records do not both match the accepted offer.'}</div><div class="actions grow">${button('correct','Correct both to '+money(c.booking.amountOre))}${compareLink(c)}</div>`:`<div class="actions grow">${button('close','Sign off & close')}${compareLink(c)}</div>`}<div class="notice warning" id="billing-edits" role="status" hidden>These edits haven’t been compared. Compare both amounts or discard your edits before continuing.<div>${button('discard-billing','Discard edits','secondary')}</div></div><details class="edit-inline"><summary>Review the entered amounts</summary>${billingForm(c)}</details>${guided?'':testControl(c)}`;}
// A saved READY decision covers only the values last compared. Keep that
// decision intact while editing, and never close over unreviewed changes.
function updateBillingReview(){
  const warning=document.getElementById('billing-edits');
  const form=document.getElementById('billing-form');
  if(!form)return false;
  const fields=Object.fromEntries(new FormData(form));
  const edited=needsComparison(active.billing,fields);
  guestEdits?.(active.id,edited?{revision:active.revision,fields}:null);
  if(!warning)return false;
  warning.hidden=!edited;
  for(const control of app.querySelectorAll('[data-action="close"], [data-action="correct"], [data-action="wrong-price"]')){
    control.dataset.keepDisabled=String(edited);
    control.disabled=edited||busy;
  }
  return edited;
}
function complete(c){if(c.status==='CANCELLED')return `<h2>Request closed</h2><p class="intro">This rehearsal ended without a booking. The reason and decisions remain in the history.</p><div class="actions grow">${button('export',svg('export')+'Export case','secondary')}${link('#/requests','Back to requests')}</div>`;return `<div class="completed-icon" aria-hidden="true">${svg('check')}</div><h2>A rehearsal, fully accounted for</h2><p class="intro">The room is booked and both finance records match the agreement. Your decisions remain available for the next shift.</p><div class="completed-reference"><strong>${esc(c.booking.id)}</strong><span>Signed off</span></div>${invoiceLines(c)}<div class="actions grow">${button('export',svg('export')+'Export case')}${compareLink(c)}${link('#/requests','Back to requests')}</div><p class="help-text">The export includes the booking, recorded approval, financial comparison and decision history. <a href="https://github.com/SimplyHarbans/timbre-acceptance/tree/master/workspace-review">Check an exported case independently</a>.</p>`;}
function latestDemo(){
  try{return localStorage.getItem(demoKey);}catch{return null;}
}
function rememberDemo(id){
  try{localStorage.setItem(demoKey,id);}catch{/* The case URL still identifies this rehearsal. */}
}
let intakeIndex=1;
const replay = mode==='guest' ? await import('./intake-replay.mjs?v=2') : null;
function modelCards(index,date){
  const pair = replay.compare(index);
  const cards = pair.map(({model, draft, duration, phrases},i)=>{
    const terms=draft ? esc(draft.people)+' musicians · '+esc(draft.start)+' · '+(draft.stepFree?'Step-free':'Stairs OK') : 'No draft for review';
    return `<article><small>Qwen2.5 ${esc(model)} · ${duration.toFixed(2)} s</small>
      <h3>${terms}</h3>${draft ? '<p>'+phrases.map(s=>'“'+esc(s)+'”').join(' &nbsp; ')+'</p>'+
      button('use-model','Accept '+model+' draft','',`data-date="${esc(date)}" data-model="${i}"`) :
      '<p>Keep the case with staff. No booking can start from this result.</p>'}</article>`;
  }).join('');
  return `<blockquote class="demo-message">${esc(pair[0].text)}</blockquote>
    <div class="model-grid">${cards}</div>
    <p class="help-text">${index===9?'Both models missed this clear request for five people. A coordinator needs to enter it manually.':pair.every(r=>!r.draft)?'No usable draft. Check intent and missing details with the group.':'Check the quoted words against the request. Accepting a draft opens a request for review. The room and price still need separate approval.'}</p>`;
}
app.addEventListener('change',event=>{
  if(event.target.id!=='intake-example') return;
  const results=document.querySelector('#intake-cards');
  intakeIndex=Number(event.target.value);
  results.innerHTML=modelCards(intakeIndex,results.dataset.date);
});
function renderDemo(){
  const previous=latestDemo(),recent=workspace.cases.find(c=>c.id===previous),date=demoDate(workspace.cases);
  shell(`<section class="panel demo-start" aria-labelledby="demo-title">
    <p class="eyebrow">Timbre Studio · Step 1 of 8</p>
    <h1 id="demo-title" tabindex="-1">One rehearsal in two minutes</h1>
    <p class="lede">You’re the studio coordinator. Book a room for a fictional band, recover a lost confirmation and catch an invoice that’s NOK 210 short.</p>
    <blockquote class="demo-message">${esc(demoRequest.message)}</blockquote>
    <p>Northbound ensemble · 7 musicians · ${esc(dateLabel(date))} at 10:00 · 2 hours · Step-free</p>
    <div class="actions">${button('start-demo',recent?'Start a new demonstration':'Use these details and start','',`data-date="${esc(date)}"`)}${recent?link('#/demo/'+recent.id,['CLOSED','CANCELLED'].includes(recent.status)?'Review last demonstration':'Resume last demonstration'):''}<button type="button" class="button secondary" data-action="focus-intake">Compare AI drafts ↓</button></div>
    <p class="help-text">Saved in this browser. No real booking or payment.${recent?' Earlier rehearsals stay in Requests.':''}</p>
    <div class="intake" id="intake">
      <p class="eyebrow">Spring AI · Recorded results · 11 requests</p>
      <h2>Would you accept this draft?</h2>
      <p>Choose an English or Norwegian request and inspect the two model runs. The coordinator supplies the date (${esc(dateLabel(date))}) and a two-hour session. No live inference.</p>
      <label for="intake-example">Sample enquiry</label>
      <select id="intake-example">${replay.messages.map((m,i)=>`<option value="${i}" ${i===intakeIndex?'selected':''}>${i+1}. ${esc(m)}</option>`).join('')}</select>
      <div aria-live="polite" id="intake-cards" data-date="${esc(date)}">${modelCards(intakeIndex,date)}</div>
    </div>
    <div class="demo-links"><a href="../studio-ai/">Inspect the Spring AI traces</a><a href="../timbre/">Studio architecture</a><a href="#/requests">Explore the desk</a></div>
    <details class="demo-resources"><summary>More engineering work</summary>
      <div class="demo-links"><a href="../ai-engineering/#evaluation">Evaluation</a><a href="../#projects">Projects</a><a href="../ai-engineering/#walkthrough">Delivery simulation</a><a href="../blog/">Blog</a></div>
    </details>
  </section>`);
}
function demoBanner(c){
  const [step,title,detail]=demoCue(c,pendingFor(c.id));
  return `<section class="demo-cue" aria-labelledby="demo-title">
    <p class="eyebrow">${step===null?'Guided rehearsal':`Step ${step} of 8`}</p>
    <h2 id="demo-title" tabindex="-1">${title}</h2><p>${detail}</p>
  </section>`;
}
function renderCase(){
  const c=active;if(!c)return;
  const body=pendingFor(c.id)?uncertain(c):c.status==='REQUESTED'?`<h2>Find the right room</h2><p class="intro">These totals cover ${duration(c.durationMinutes)} on ${dateLabel(c.date)} at ${esc(c.start)}. Capacity, access and current bookings determine which rooms you can offer.</p>${roomOptions(c,guided)}${cancelControl(c)}`:c.status==='QUOTED'?quoted(c):c.status==='APPROVED'?approved(c):['CLOSED','CANCELLED'].includes(c.status)?complete(c):finance(c);
  shell(`<a class="back" href="#/requests">${svg('back')}All requests</a><div class="case-head"><p class="eyebrow">${esc(c.musician)} ${status(c)}</p><h1>${esc(c.title)}</h1><p class="lede">${dateLabel(c.date)} · ${esc(c.start)} · ${c.people} people</p></div>${guided?demoBanner(c):progress(c)}<div class="case-main"><section class="panel task-panel">${body}${guided?`<div class="demo-links"><a href="#/case/${esc(c.id)}">Skip guidance, keep this case</a><a href="#/demo">Restart demo</a>${['CLOSED','CANCELLED'].includes(c.status)?'<a href="../#demos">All demos</a>':''}<a href="../blog/delivery/">Why verify independently?</a></div>`:''}</section>${requestAside(c)}</div>`);
  const edits=guestEdits?.(c.id);
  const form=document.getElementById('billing-form');
  if(edits&&edits.revision!==c.revision)guestEdits(c.id,null);
  else if(form&&edits?.fields){
    form.elements.register.value=edits.fields.register;
    form.elements.invoice.value=edits.fields.invoice;
    const details=form.closest('details');
    if(details)details.open=true;
    updateBillingReview();
  }
}
function focusDemo(){
  const title=guided&&document.getElementById('demo-title');
  if(!title)return;
  title.focus({preventScroll:true});
  if(route==='demo')window.scrollTo(0,0);
  else title.closest('section').scrollIntoView({block:'start'});
}
async function startDemo(date, request=demoRequest){
  const version=navigation;
  setBusy(true);
  try{
    await refresh();
    if(version!==navigation)return;
    if(date!==demoDate(workspace.cases)){
      renderDemo();flash('A request now uses that day. Review the new date before starting.');focusDemo();return;
    }
    const item=await api.createCase({...request,date,reviewed:true,requestId:crypto.randomUUID()});
    rememberDemo(item.id);
    await refresh();
    if(version===navigation)location.hash='/demo/'+item.id;
  }catch(e){if(version===navigation)flash(e.message);}
  finally{setBusy(false);}
}
function renderGuide(){shell(`${head('A calmer day at the studio','The agreement stays visible all the way through the work.',false)}<article class="panel guide"><h2 class="guide-first">From message to rehearsal</h2><ol><li><strong>Read the request.</strong><span>Confirm the day, time, group size and access needs. When connected, AI can suggest details from English or Norwegian messages. A coordinator reviews them.</span></li><li><strong>Make a clear offer.</strong><span>Room rates come from the studio catalog. Capacity, accessibility and overlapping bookings narrow the options. Record who accepted the current room and total.</span></li><li><strong>Reserve and confirm.</strong><span>Each booking attempt has a recovery reference. If the reply disappears, recover or retry that same attempt to find the original reservation.</span></li><li><strong>Reconcile the price.</strong><span>Check the studio register and invoice against the accepted agreement. Two financial records can agree with each other and still use an outdated price.</span></li><li><strong>Leave a complete handover.</strong><span>Sign off only after the amounts agree. Export a case with its recorded decisions, or reopen it from the closed request list.</span></li></ol><h2>Try the difficult day</h2><p>Create a two-hour request for four musicians at 10:00 with step-free access. Offer Birch, record approval and open the interruption controls. Let another band take Birch, then offer Cedar and record fresh approval.</p><p>Book Cedar with an interrupted reply. Reload and recover. Enter NOK 330 in both finance records and compare. The desk should hold the invoice against the new NOK 540 agreement.</p><h2>What is connected?</h2><p>${mode==='server'?'This signed-in edition keeps requests, decisions, reservations and finance records on the server. Your staff account owns an isolated studio workspace.':'This guest edition runs in your browser and saves on this device. It demonstrates the workflow without a server account.'} The studio, musicians and finance records are fictional. Approval is recorded by the coordinator, and no real payment or external calendar action occurs.</p><p><a href="${source}">The Spring application</a> provides staff authentication, durable storage and optional local inference. The <a href="${root}desk/#ai">recorded model evaluation</a> shows the tested strengths and missed cases.</p><h2>Check a downloaded case</h2><p>Export a completed request to keep its recorded decisions. The <a href="https://github.com/SimplyHarbans/timbre-acceptance/tree/master/workspace-review">independent case checker</a> checks the agreement, booking and final finance amounts on your own computer.</p><h2>Read-only comparisons</h2><p>Every confirmed booking can open in the React booking and Angular finance panels, with its actual rehearsal date, start, duration and prices. An invoice awaiting review remains unreviewed there. The panels receive a read-only snapshot; reopen them after a change. Return to this desk to change the saved case.</p><div class="actions">${link('#/new','Create a rehearsal request','')}${link(root+'desk/#field','Read the engineering field brief')}</div></article>`);}
function render(){if(route==='requests')renderRequests();else if(route==='calendar')renderCalendar();else if(route==='new')renderNew();else if(route==='guide')renderGuide();else if(route==='demo')renderDemo();else renderCase();}
async function routeChanged(){
  const version=++navigation,next=path();
  guided=next.page==='demo';
  route=guided&&next.id?'case':next.page;
  alert=null;announce('');
  if(route==='case'){
    try{
      const c=await api.getCase(next.id);
      if(version!==navigation)return;
      active=c;renderCase();
    }catch(e){
      if(version!==navigation)return;
      route=guided?'demo':'requests';render();flash(e.message,false,e.status===401);
    }
  }else{
    if(route==='new'){
      const edits=guestEdits?.('new');
      newValues={...edits?.fields,reviewed:false};
      draft=null;
      requestId=edits?.requestId||crypto.randomUUID();
    }
    render();
  }
  if(guided)focusDemo();
  else{document.getElementById('main')?.focus({preventScroll:true});window.scrollTo(0,0);}
}
async function refresh(){workspace=await api.workspace();}
async function operate(type,fields={}){
  if(busy||!active)return;
  const c=active,version=navigation;
  const stillHere=()=>version===navigation&&route==='case'&&active?.id===c.id;
  const showResult=(updated,message,good=false,signin=false)=>{
    if(!stillHere())return;
    if(updated)active=updated;
    render();flash(message,good,signin);focusDemo();
  };
  setBusy(true);alert=null;
  try{
    const updated=await api.action(c.id,{revision:c.revision,type,...fields});
    if(type==='book')rememberPending(c.id,null,fields.operationId);
    await refresh();
    showResult(updated,{quote:'Offer prepared. Record the musician’s decision when they accept.',approve:'Approval recorded for this offer.',book:'Booking confirmed. Review the invoice when it arrives.',reconcile:updated.status==='BILLING_HOLD'?'Invoice held for review.':'The finance records match the agreement.',correct:'Both finance records now match the approved price.',close:'Rehearsal signed off and saved.',cancel:'Request closed without a booking.','simulate-conflict':'The room was taken. Choose a replacement and record a new approval.'}[type]||'Saved.',true);
  }catch(e){
    if(type==='book'&&e.status>=400&&e.status<500)rememberPending(c.id,null,fields.operationId);
    if(type==='book'&&(e.status>=500||e instanceof TypeError)){
      let latest;
      try{latest=await api.getCase(c.id);await refresh();}catch{}
      showResult(latest,'The confirmation reply was interrupted. Recover the saved result or retry this same booking.');
    }else if(e.status===409){
      let latest;
      try{latest=await api.getCase(c.id);await refresh();}catch{}
      showResult(latest,e.message);
    }else if(type==='book')showResult(null,e.message,false,e.status===401||e.status===403);
    else if(stillHere()){
      flash(e.message,false,e.status===401||e.status===403);
      focusDemo();
    }
  }finally{setBusy(false);}
}
async function reserve(lost=false,retry=false){
  if(!active||busy)return;
  const existing=pendingFor(active.id);
  // A stale tab may still be showing the approval after another tab booked.
  // Never replace that tab's recovery reference with a new attempt.
  if(existing&&!retry){
    renderCase();
    flash('Another tab started a booking for this request. Check the original attempt before continuing.');
    focusDemo();
    return;
  }
  if(retry&&!existing)return routeChanged();
  const operation=existing??{operationId:crypto.randomUUID(),quoteId:active.quote.id,revision:active.revision};
  if(!existing){
    try{rememberPending(active.id,operation);}catch(e){flash(e.message);return;}
  }
  await operate('book',{quoteId:operation.quoteId,operationId:operation.operationId,loseReply:lost});
}
async function recover(){
  if(busy||!active)return;
  const id=active.id,version=navigation,operation=pendingFor(id);
  if(!operation)return routeChanged();
  setBusy(true);
  try{
    const saved=await api.getCase(id);
    const found=saved.booking?.operationId===operation.operationId;
    if(found){rememberPending(id,null,operation.operationId);await refresh();}
    if(version!==navigation)return;
    active=saved;render();
    flash(found?'Recovered '+saved.booking.id+'. The original reservation is saved.':
      'No confirmed result was found for this attempt. Retry the same booking.',Boolean(found));
    focusDemo();
  }catch(e){if(version===navigation)flash(e.message,false,e.status===401);}
  finally{setBusy(false);}
}
function download(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
app.addEventListener('click',async event=>{
  const f=event.target.closest('[data-filter]');if(f){filter=f.dataset.filter;
    app.querySelectorAll('[data-filter]').forEach(item=>item.setAttribute('aria-pressed',String(item===f)));
    document.getElementById('queue-body').innerHTML=queueRows();return;}
  const target=event.target.closest('[data-action]');if(!target||busy)return;const action=target.dataset.action;
  if(action==='focus-intake'){event.preventDefault();document.getElementById('intake-example').focus();document.getElementById('intake').scrollIntoView();return;}
  if(action==='use-model'&&mode==='guest'&&route==='demo'){
    const index=Number(document.querySelector('#intake-example').value);
    return startDemo(target.dataset.date,replay.rehearsal(index,Number(target.dataset.model)));
  }
  if(action==='clear-request'&&route==='new'){
    guestEdits?.('new',null);
    return routeChanged();
  }
  if(action==='start-demo'&&mode==='guest'&&route==='demo')return startDemo(target.dataset.date);
  if(action==='dismiss'){alert=null;document.getElementById('banner').innerHTML='';return;}
  if(action==='start-samples'||action==='start-blank'){setBusy(true);try{await api.startGuest(action==='start-samples');await refresh();render();flash(action==='start-samples'?'Two fictional requests are ready to work through.':'Your blank guest desk is ready.',true);}catch(e){flash(e.message);}finally{setBusy(false);}return;}
  if(action==='logout'){setBusy(true);try{await api.signOut();}catch(e){flash(e.message);setBusy(false);}return;}
  if(action==='quote')return operate('quote',{roomId:target.dataset.room});
  if(action==='conflict')return operate('simulate-conflict');
  if(action==='book')return reserve();
  if(action==='lost')return reserve(true);
  if(action==='retry')return reserve(false,true);
  if(action==='recover')return recover();
  if(action==='fill-agreed'){const form=document.getElementById('billing-form');if(!form||!active?.booking)return;const amount=(active.booking.amountOre/100).toFixed(2);form.elements.register.value=amount;form.elements.invoice.value=amount;updateBillingReview();flash('Both fields are filled with the accepted price. Compare with the agreement to record your review.',true);form.elements.register.focus();return;}
  if(action==='discard-billing'){
    document.getElementById('billing-form').reset();
    updateBillingReview();
    app.querySelector('[data-action="close"], [data-action="correct"]').focus();
    announce('Restored the last compared amounts.');
    return;
  }
  if(['correct','close','wrong-price'].includes(action)&&updateBillingReview())return;
  if(action==='correct')return operate('correct');
  if(action==='close')return operate('close');
  if(action==='wrong-price'){const amount=incorrectAmount(active.booking);return operate('reconcile',{registerOre:amount,invoiceOre:amount});}
  if(action==='export'){setBusy(true);try{download(await api.exportCase(active.id),'timbre-'+active.id+'.json');flash('Case exported with its recorded decisions.',true);}catch(e){flash(e.message,false,e.status===401);}finally{setBusy(false);}return;}
  if(action==='draft'){
    newValues=formValues();if(!newValues.message?.trim()){flash('Add the musician’s message first.');return;}setBusy(true);announce('Reading the message.');
    try{draft=await api.draft(newValues.message);const c=draft.candidate;if(c){newValues.people=String(c.people);newValues.start=c.start;newValues.stepFree=String(c.stepFree);}newValues.reviewed=false;renderNew();document.querySelector('.suggestion')?.scrollIntoView({block:'nearest'});announce('Draft ready for your review.');}
    catch(e){flash(e.message,false,e.status===401);}finally{setBusy(false);}
  }
});
app.addEventListener('input',event=>{
  if(event.target.closest('#billing-form')){updateBillingReview();return;}
  if(event.target.id==='search'){search=event.target.value;document.getElementById('queue-body').innerHTML=queueRows();return;}
  const form=event.target.closest('#request-form');
  if(form&&event.target.name!=='reviewed'){
    form.elements.reviewed.checked=false;
    if(event.target.name==='message')draft=null;
    guestEdits?.('new',{requestId,fields:formValues()});
  }
});
app.addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;const form=event.target,d=Object.fromEntries(new FormData(form));
  if(form.id==='request-form'){
    newValues=formValues();setBusy(true);
    try{const data={title:d.title.trim(),musician:d.musician.trim(),message:d.message.trim(),date:d.date,start:d.start,durationMinutes:Number(d.durationMinutes),people:Number(d.people),stepFree:d.stepFree==='true',reviewed:d.reviewed==='on',requestId};if(draft?.id)data.draftId=draft.id;const created=await api.createCase(data);guestEdits?.('new',null);await refresh();active=created;newValues={};draft=null;location.hash='/case/'+created.id;}
    catch(e){flash(e.message,false,e.status===401);}finally{setBusy(false);}return;
  }
  if(form.id==='approve-form')return operate('approve',{quoteId:active.quote.id,acceptedBy:d.acceptedBy.trim()});
  if(form.id==='cancel-form')return operate('cancel',{reason:d.reason.trim()});
  if(form.id==='billing-form'){
    const amounts=readBilling(d);
    if(amounts.registerOre===null||amounts.invoiceOre===null){flash('Enter both amounts between NOK 0 and 999,999.99, with up to two decimal places.');return;}
    return operate('reconcile',amounts);
  }
});
document.querySelector('.skip')?.addEventListener('click',event=>{event.preventDefault();document.getElementById('main')?.focus();document.getElementById('main')?.scrollIntoView();});
window.addEventListener('hashchange',routeChanged);
window.addEventListener('storage',async e=>{if(mode==='guest'&&(e.key==='timbre.workspace.guest.v2'||e.key===pendingKey())&&!busy){try{await refresh();if(route!=='case'&&route!=='new')render();}catch{}}});
try{session=await api.session();await refresh();await routeChanged();}
catch(e){app.innerHTML=`<main class="loading"><span class="wordmark">Timbre</span><h1>Let’s reopen your desk</h1><p role="alert">${esc(e.message)}</p><div class="actions">${e.status===401?link('/login','Sign in to continue',''):link('./','Try again','')}${link(root,'Back to the portfolio')}</div></main>`;}
