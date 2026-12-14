const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const root=new URL(process.env.TIMBRE_TEST_URL||'http://127.0.0.1:8897/').href;
const screenshots=process.env.TIMBRE_SCREENSHOTS;
const capture=(page,filename)=>screenshots&&page.screenshot({path:path.join(screenshots,filename)});
const guided=root+'workspace/#/demo';
const state=page=>page.evaluate(async()=> (await import('/workspace/adapter.mjs')).makeAdapter('guest').workspace());
async function press(page,role,name,key='Enter'){
 const control=page.getByRole(role,{name,exact:true});
 await control.waitFor();
 for(let tabs=0; !(await control.evaluate(element=>element===document.activeElement));tabs++){
  assert.ok(tabs<40,'Could not reach '+name+' by Tab');
  await page.keyboard.press('Tab');
 }
 await page.keyboard.press(key);
}
async function heading(page,name){
 const title=page.locator('#demo-title');
 await title.getByText(name,{exact:true}).waitFor();
 assert.equal(await title.evaluate(e=>e===document.activeElement),true,'focus at '+name);
 assert.equal(await title.evaluate(e=>e.matches(':focus-visible')),true,'visible focus at '+name);
}
async function noOverflow(page,width){
 const geometry=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
 if (geometry[1]>width) console.log(await page.evaluate(()=>[...document.querySelectorAll('body *')].map(e=>[e.tagName,e.className,Math.round(e.getBoundingClientRect().right),e.textContent.trim().slice(0,45)]).filter(e=>e[2]>innerWidth+1).slice(0,30)));
 assert.deepEqual(geometry,[width,width],page.url());
}
async function noPrematureConfirmation(page,booking){
 const visible=await page.locator('body').innerText();
 const text=await page.locator('body').textContent();
 for(const content of [visible,text]){
  assert.ok(!content.includes(booking.id),'Booking ID leaked while pending on '+page.url());
  assert.doesNotMatch(content,/reserved at the approved price|reservation is saved|booking was saved|reply lost after commit|room is confirmed|booking confirmed|original booking is saved/i,page.url());
 }
}
(async()=>{
const browser=await chromium.launch({executablePath:process.env.TIMBRE_CHROMIUM,args:['--no-sandbox']});
try{
 for(const width of [1440,390,320]){
  const context=await browser.newContext({viewport:{width,height:width===1440?1000:844},reducedMotion:'reduce',acceptDownloads:true});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(root);
  await noOverflow(page,width);
  const demoLink=page.getByRole('link',{name:'Try the two-minute Timbre demo',exact:true});
  assert.equal(await demoLink.count(),1);
  const lead=page.locator('.hero-copy .hero-lead').first();
  const ownership=(await lead.innerText()).replace(/\s+/g,' ');
  assert.match(ownership,/I built Software Delivery Intelligence/);
  assert.match(ownership,/AI orchestration/);
  assert.match(ownership,/Wallenius Wilhelmsen/);
  const geometry=await page.evaluate(()=>{
    const bottom=selector=>Math.round(document.querySelector(selector).getBoundingClientRect().bottom);
    return {viewport:innerHeight,lead:bottom('.hero-copy .hero-lead'),
      demo:bottom('.hero-copy .actions .button'),sdiHeading:bottom('#system-title')};
  });
  assert.ok([geometry.lead,geometry.demo,geometry.sdiHeading].every(bottom=>bottom<=geometry.viewport),JSON.stringify(geometry));
  const cv=page.getByRole('link',{name:'Read my CV',exact:true});
  assert.equal(await cv.getAttribute('href'),'cv/');
  if(width===1440||width===320)await capture(page,width===1440?'home-desktop.png':'home-phone.png');
  // Seed an unrelated request through the same adapter. Restart must preserve it.
  const unrelated=await page.evaluate(async()=>{
    const api=(await import('/workspace/adapter.mjs')).makeAdapter('guest');
    return api.createCase({title:'Unrelated rehearsal',musician:'Other group',message:'Two people at 13:00.',
      date:'2033-08-10',start:'13:00',durationMinutes:60,people:2,stepFree:false,reviewed:true,requestId:crypto.randomUUID()});
  });
  await press(page,'link','Try the two-minute Timbre demo');
  await page.waitForURL(guided);
  await heading(page,'One rehearsal in two minutes');
  await press(page,'button','Use these details and start');
  await heading(page,'Make a room offer');
  await noOverflow(page,width);
  const url=page.url(), id=url.split('/').at(-1);
  assert.notEqual(id,unrelated.id);
  assert.equal((await state(page)).cases.find(c=>c.id===id).people,7);
  await press(page,'button','Offer Cedar');
  await heading(page,'Record the exact agreement');
  await press(page,'button','Record approval');
  assert.equal((await state(page)).cases.find(c=>c.id===id).status,'QUOTED');
  await press(page,'checkbox','I confirm the musician accepted this room, time and total price.','Space'); await press(page,'button','Record approval');
  await heading(page,'Book and interrupt the reply');
  await press(page,'button','Book & interrupt the reply');
  await heading(page,'Check the booking attempt');
  assert.equal(page.url(),url);
  const interrupted=(await state(page)).cases.find(c=>c.id===id);
  assert.equal(interrupted.booking.amountOre,54000);
  assert.equal(interrupted.approval.quoteId,interrupted.booking.quoteId);
  await noPrematureConfirmation(page,interrupted.booking);
  await page.reload(); await heading(page,'Check the booking attempt');
  await noOverflow(page,width);
  await noPrematureConfirmation(page,interrupted.booking);
  await page.getByText('Booking events will appear once the outcome is confirmed.').waitFor();
  if(width===390)await capture(page,'pending-phone.png');
  await press(page,'link','Skip guidance, keep this case');
  await page.getByRole('heading',{name:'Did the booking go through?'}).waitFor();
  await noPrematureConfirmation(page,interrupted.booking);
  assert.equal(await page.locator('.progress [aria-current=step]').innerText(),'Booking');
  await press(page,'link','Schedule');
  await page.getByRole('heading',{name:'The rehearsal schedule'}).waitFor();
  assert.equal(await page.locator('.calendar-entry').count(),0);
  await press(page,'link',/^Requests/);
  const search=page.getByRole('searchbox');
  await search.fill(interrupted.booking.id);
  await page.getByRole('heading',{name:'No matching requests'}).waitFor();
  await page.goto(url); await heading(page,'Check the booking attempt');
  await noPrematureConfirmation(page,interrupted.booking);
  await press(page,'button',width===390?'Retry the same booking':'Recover confirmation');
  await heading(page,'Compare both billing records');
  const recovered=(await state(page)).cases.find(c=>c.id===id);
  assert.equal(recovered.booking.id,interrupted.booking.id);
  assert.deepEqual(recovered.events,interrupted.events);
  const history=await page.locator('.events-panel').innerText();
  assert.ok(history.includes(interrupted.booking.id));
  assert.match(history,/reservation is saved/);
  if(width===390)await capture(page,'recovered-phone.png');
  await page.reload(); await heading(page,'Compare both billing records');
  assert.ok((await page.locator('.events-panel').innerText()).includes(interrupted.booking.id));
  await press(page,'button','Compare two matching but wrong amounts');
  await heading(page,'Correct the billing amounts');
  await noOverflow(page,width);
  const held=(await state(page)).cases.find(c=>c.id===id);
  assert.equal(held.status,'BILLING_HOLD');
  assert.deepEqual([held.billing.registerOre,held.billing.invoiceOre,held.billing.approvedOre],[33000,33000,54000]);
  assert.equal(await page.getByRole('button',{name:'Sign off & close'}).count(),0);
  if(width===390)await capture(page,'billing-hold-phone.png');
  await press(page,'button','Correct both to NOK 540');
  await heading(page,'Sign off and close');
  await press(page,'button','Sign off & close');
  await heading(page,'Demonstration complete');
  await noOverflow(page,width);
  const completed=(await state(page)).cases.find(c=>c.id===id);
  assert.equal(completed.status,'CLOSED');
  assert.equal(completed.booking.id,interrupted.booking.id);
  assert.equal(completed.events.filter(e=>e.type==='booking_committed').length,1);
  assert.equal(completed.events.filter(e=>e.type==='reply_interrupted').length,1);
  assert.deepEqual([completed.billing.invoiceOre,completed.billing.registerOre],[54000,54000]);
  if(width===1440)await capture(page,'completed-desktop.png');
  await press(page,'link','Skip guidance, keep this case');
  await page.waitForURL(root+'workspace/#/case/'+id);
  await page.goBack();await heading(page,'Demonstration complete');
  await press(page,'link','Restart demo');await heading(page,'One rehearsal in two minutes');
  await press(page,'button','Start a new demonstration');await heading(page,'Make a room offer');
  assert.notEqual(page.url(),url);
  const next=page.url().split('/').at(-1);
  const cases=(await state(page)).cases;
  assert.deepEqual(cases.find(c=>c.id===unrelated.id),unrelated);
  assert.equal(cases.find(c=>c.id===id).status,'CLOSED');
  // Simulate another tab making an offer before the current page submits.
  const other=await context.newPage();
  await other.goto(root+'workspace/#/requests');
  await other.evaluate(async next=>{
    const api=(await import('/workspace/adapter.mjs')).makeAdapter('guest');
    const B=await api.getCase(next);
    await api.action(next,{type:'quote',roomId:'cedar',revision:B.revision});
  },next);
  await other.close();
  await press(page,'button','Offer Cedar');
  await heading(page,'Record the exact agreement');
  await page.getByRole('alert').getByText('This request changed in another tab.',{exact:false}).waitFor();
  assert.equal((await state(page)).cases.find(c=>c.id===next).events.filter(e=>e.type==='quote_created').length,1);
  assert.deepEqual(errors,[]);
  await context.close();
  console.log(width+'px PASS: hero and CTA within viewport '+JSON.stringify(geometry)+', pending hides outcome across reload and routes, '+(width===390?'same-operation retry':'recovery')+' restores unchanged history, hold/correct/close, restart isolation, stale state, keyboard');
 }
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
