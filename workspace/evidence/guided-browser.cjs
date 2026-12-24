const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdirSync, mkdtempSync, readFileSync, writeFileSync } = require('node:fs');
const { join, relative, resolve } = require('node:path');
const test = require('node:test');
const { chromium } = require('playwright');
const { startLocalSite } = require('./local-site.cjs');

const repoRoot = resolve(__dirname, '../..');
const configurations = [
  { width: 320, height: 740, resolution: 'Recover confirmation' },
  { width: 390, height: 844, resolution: 'Retry the same booking' },
  { width: 1440, height: 1000, resolution: 'Recover confirmation' },
];
const actionTimeoutMs = 8000;
const navigationTimeoutMs = 15000;
const cleanupTimeoutMs = 5000;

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

function confirmationRecord({ booking, approval, revision, events }) {
  return { booking, approval, revision, events };
}

async function firstScreen(locator, viewport, minimumHeight = 0) {
  assert.ok(await locator.isVisible(), 'First-screen element is hidden: ' + locator);
  const bounds = await locator.boundingBox();
  assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.width > 0 && bounds.height > 0 &&
    bounds.x + bounds.width <= viewport.width && bounds.y + bounds.height <= viewport.height,
  'First-screen element is clipped: ' + locator + ' ' + JSON.stringify(bounds));
  assert.ok(bounds.height >= minimumHeight, 'Touch target is too short: ' + locator);
  return bounds;
}

async function verifyBankingExport(page, evidence, width, scenario, expected) {
  const stem = join(evidence, 'banking-' + scenario + '-' + width);
  const original = stem + '.json';
  const changed = stem + '-changed.json';
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#export').click(),
  ]);
  await download.saveAs(original);
  const verify = path => execFileSync('python3', ['banking/verify.py', path], {
    cwd: repoRoot, stdio: 'pipe', timeout: actionTimeoutMs,
  });
  verify(original);

  // Keep the downloaded packet intact and change only its decision for the negative test.
  const decisions = [];
  const packet = JSON.parse(readFileSync(original, 'utf8'), (key, value) => {
    if (key !== 'decision') return value;
    decisions.push(value);
    return expected === 'HOLD' ? 'READY' : 'HOLD';
  });
  assert.deepEqual(decisions, [expected], 'Exported banking decision for ' + scenario);
  writeFileSync(changed, JSON.stringify(packet) + '\n', { flag: 'wx' });
  assert.throws(() => verify(changed), error => error.status > 0,
    'Verifier must reject a changed decision for ' + scenario);
}

async function checkBanking(page, result, evidence) {
  const { width } = result.viewport;
  const scenario = page.locator('#scenario');
  const decision = page.locator('#decision');
  await page.evaluate(() => document.fonts.ready);
  for (const [value, expected] of [
    ['offset', 'HOLD'], ['replay', 'READY'], ['duplicate', 'HOLD'],
    ['missing', 'HOLD'], ['currency', 'HOLD'], ['clean', 'READY'],
  ]) {
    result.phase = 'banking ' + value;
    // Check the initial page before any interaction with the scenario selector.
    if (value !== 'offset') await scenario.selectOption(value);
    assert.equal(await scenario.inputValue(), value);
    await decision.waitFor();
    assert.equal((await decision.innerText()).trim(), expected, result.phase);
    if (expected === 'HOLD') assert.ok(await page.locator('#close-day').isDisabled(), result.phase);
    await noOverflow(page, width);
    if (value === 'offset') {
      await page.screenshot({ path: join(evidence, 'banking-' + width + '.jpg'), fullPage: true, quality: 88 });
    }
    if (value === 'offset' || value === 'clean') {
      await verifyBankingExport(page, evidence, width, value, expected);
    }
  }
}

async function guidedJourney(page, site, result, errors, evidence) {
  const { viewport, resolution } = result;
  const { width } = viewport;
  const root = site.origin + '/';
  const guided = root + 'workspace/#/demo';
  await page.goto(site.origin);
  await noOverflow(page,width);
  const author='Harbans Singh Grewal';
  const headline=page.getByRole('heading',{level:1,name:author,exact:true});
  assert.equal(await headline.textContent(),author);
  assert.equal((await headline.innerText()).replace(/\s+/g,' '),author);
  const demoLink=page.getByRole('link',{name:'Logistics demo · Cargo Planner',exact:true});
  assert.equal(await demoLink.count(),1);
  const bankingLink = page.locator('header').getByRole('link', { name: 'Banking demo · Clearing Desk', exact: true });
  const studioLink=page.getByRole('link',{name:'Studio demo',exact:true});
  const arcLink = page.locator('header.site-head a.arc-link[href="#sound"]');
  const lead=page.locator('.hero-copy .hero-lead').first();
  const ownership=(await lead.innerText()).replace(/\s+/g,' ');
  assert.match(ownership,/I architected and built Software Delivery Intelligence/);
  assert.match(ownership,/AI agents found and resolved multiple integration failures/);
  assert.match(ownership,/every service health check was green/);
  assert.match(await page.locator('#stack').innerText(),/AI orchestration/);
  const overview=page.locator('#overview');
  await firstScreen(page.locator('.mission a[href="#overview"]'),viewport);
  assert.ok((await overview.innerText()).trim().split(/\s+/).length<=135);
  await overview.screenshot({path:join(evidence,'overview-'+width+'.jpg'),quality:92});
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  assert.doesNotMatch(ownership,/Wallenius|Wilhelmsen|WalWil/i);
  const cv=page.getByRole('link',{name:'Read my CV',exact:true});
  assert.equal(await cv.getAttribute('href'),'cv/');
  await page.evaluate(() => document.fonts.ready);
  await noOverflow(page, width);
  result.homeBounds = {
    ownership: await firstScreen(lead, viewport),
    studio: await firstScreen(studioLink, viewport, 44),
    demo: await firstScreen(demoLink, viewport, 44),
    banking: await firstScreen(bankingLink, viewport, 44),
    ai: await firstScreen(page.getByRole('link',{name:'AI case study',exact:true}),viewport,48),
    profile: await firstScreen(page.locator('.hero-copy a[href="https://github.com/SimplyHarbans"]'),viewport,48),
    arc: await firstScreen(arcLink, viewport),
    cv: await firstScreen(cv, viewport, 48),
    sdiHeading: await firstScreen(page.getByRole('heading', {name:'Software Delivery Intelligence',exact:true}), viewport),
  };
  await page.locator('#investigation').screenshot({path:join(evidence,'results-'+width+'.jpg'),quality:90});
  const selectedWork = page.locator('.clients');
  const clients = selectedWork.getByRole('link');
  assert.deepEqual(await clients.allTextContents(), [
    'Wallenius Wilhelmsen', 'Widerøe / Norwegian', 'Storebrand / SPP', 'JPMorgan Chase'
  ]);
  const bank = clients.last();
  assert.ok(await bank.isVisible());
  assert.equal(await bank.getAttribute('href'), 'work/jpmorgan-chase/');
  await selectedWork.screenshot({path:join(evidence,'selected-work-'+width+'.jpg'),quality:94});
  // The heading can render before the new document’s stylesheet is ready.
  await Promise.all([page.waitForURL('**/work/jpmorgan-chase/',{waitUntil:'load'}),bank.click()]);
  await page.getByRole('heading', {name:'JPMorgan Chase', level:1, exact:true}).waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const nextCase=page.locator('.next-case');
  assert.equal(await nextCase.locator('h2 a').evaluate(a=>getComputedStyle(a).textDecorationLine),'none');
  const nextTitle=await nextCase.locator('h2').boundingBox();
  const nextButton=await nextCase.locator('.button').boundingBox();
  assert.ok(nextTitle.y+nextTitle.height+16<=nextButton.y);
  await nextCase.screenshot({path:join(evidence,'next-'+width+'.jpg'),quality:94});
  await noOverflow(page,width);
  await page.goto(site.origin);
  await page.evaluate(() => document.fonts.ready);
  for(const id of ['work','stack']){
    await page.locator('#'+id).screenshot({path:join(evidence,id+'-'+width+'.jpg'),quality:88});
  }
  await page.locator('.mission a[href="#demos"]').click();
  await page.waitForURL(root+'#demos');
  assert.equal(await page.locator('.trial-links a[href*="/blob/main/"]').count(),7);
  await page.locator('#demos').screenshot({path:join(evidence,'demos-'+width+'.jpg'),quality:88});
  await page.locator('#stack a[href="#projects"]').click();
  const sourceList=page.locator('#projects[open]');
  await sourceList.waitFor();
  await sourceList.getByRole('button',{name:'Java',exact:true}).click();
  const rows=sourceList.locator('li:visible');
  assert.ok(await rows.count()>0);
  for(const tech of await rows.evaluateAll(list => list.map(row=>row.dataset.technologies))){
    assert.ok(tech.split('·').map(word=>word.trim()).includes('Java'));
  }
  await sourceList.getByRole('button',{name:'All',exact:true}).click();
  assert.equal(await rows.count(),18);
  await noOverflow(page,width);
  await page.goto(root);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  result.phase = 'musical identity';
  const portrait=page.locator('.signature .portrait'), brand=page.locator('.brand-mark').first();
  assert.equal(await portrait.evaluate(img=>img.naturalWidth),397);
  assert.ok(await brand.evaluate(img=>img.naturalWidth>0));
  const imageBox=await portrait.boundingBox(), nameBox=await page.locator('#name').boundingBox();
  assert.ok(imageBox.x>=nameBox.x+nameBox.width-.5);
  assert.equal(await page.locator('.signature button').count(),0);
  await page.screenshot({path:join(evidence,'portfolio-'+width+'.jpg'),quality:88});
  await arcLink.click();
  await page.waitForURL(root + '#sound');
  const player=page.locator('#toggle'), journey=page.locator('#journey');
  assert.equal(await player.getAttribute('aria-pressed'),'false');
  await journey.click();
  await page.locator('#toggle[aria-pressed=true]').waitFor();
  assert.equal(await journey.getAttribute('aria-pressed'),'true');
  assert.match(await page.locator('#movement').innerText(),/Returning to the body/);
  await noOverflow(page, width);
  await page.locator('#sound').screenshot({ path: join(evidence, 'sound-playing-' + width + '.jpg'), quality: 88 });
  const pause = page.locator('#arc-pause');
  const pauseButton = pause.and(page.getByRole('button', { name: /pause/i }));
  const resumeButton = pause.and(page.getByRole('button', { name: /resume/i }));
  await pauseButton.click();
  await resumeButton.waitFor();
  await noOverflow(page, width);
  await resumeButton.click();
  await pauseButton.waitFor();
  assert.equal(await journey.getAttribute('aria-pressed'), 'true');
  assert.equal(await player.getAttribute('aria-pressed'), 'true');
  assert.match(await page.locator('#movement').innerText(), /Returning to the body/);
  assert.equal(await page.locator('#audio-error').innerText(), '');
  for (const [name,root] of [['B Celtic minor','B2'],['D major','D3'],['D Kurd','D3']]){
    await page.getByRole('button',{name,exact:true}).click();
    assert.equal(await journey.getAttribute('aria-pressed'),'false');
    assert.ok((await page.locator('#tone').innerText()).includes(name));
    assert.equal(await page.locator('#pan button').count(),9);
    await page.getByRole('button',{name:'Play '+root,exact:true}).click();
    assert.equal(await player.getAttribute('aria-pressed'),'true');
  }
  await player.click();
  await page.locator('#sound').scrollIntoViewIfNeeded();
  await page.locator('#sound').screenshot({path:join(evidence,'sound-'+width+'.jpg'),quality:85});
  assert.equal(await player.getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('#audio-error').innerText(),'');
  await noOverflow(page,width);
  await page.goto(root+'engineering/');
  await page.locator('#pan button').first().waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await noOverflow(page,width);
  await page.screenshot({path:join(evidence,'archive-'+width+'.jpg'),quality:80});
  await page.goto(root+'work/wideroe-norwegian/');
  await page.locator('#matches tr').first().waitFor();
  await noOverflow(page,width);
  await page.locator('#identity-check').screenshot({path:join(evidence,'identity-'+width+'.jpg'),quality:88});
  for(const [key,expected] of [['collision','Hold batch'],['replay','Ready for sign-in tests'],['missing','Hold batch'],['split','Hold batch'],['clean','Ready for sign-in tests']]){
    await page.selectOption('#batch',key);
    assert.ok((await page.locator('#migration-result').innerText()).startsWith(expected));
    await noOverflow(page,width);
  }
  for(const slug of ['products-and-earlier-work','freelance-products','wallenius-wilhelmsen','storebrand-spp']){
    await page.goto(root+'work/'+slug+'/');
    await page.evaluate(()=>document.fonts.ready);
    await noOverflow(page,width);
  }
  await page.goto(root+'work/storebrand-spp/#migration-plan');
  await page.locator('#package-demo:not([hidden])').waitFor();
  for(const [mode,resultText] of [['failed','Release on hold'],['retry','Ready to verify'],['clean','Ready to verify'],['missing','Plan incomplete'],['cycle','Dependency cycle']]){
    await page.selectOption('#upload',mode);
    assert.equal(await page.locator('#package-result').innerText(),resultText);
    await noOverflow(page,width);
    if(mode==='failed')await page.locator('#migration-plan').screenshot({path:join(evidence,'migration-'+width+'.jpg'),quality:90});
  }
  await page.goto(root+'cv/');
  await page.screenshot({path:join(evidence,'cv-'+width+'.jpg'),quality:87});
  const download=await page.getByRole('link',{name:'Download the two-page CV'}).getAttribute('href');
  const pdf=await page.request.get(new URL(download,page.url()).href);
  assert.equal(pdf.status(),200);
  assert.equal(require('node:crypto').createHash('sha256').update(await pdf.body()).digest('hex'),'cb0041e9e7473e3ae7e63b06267255a246ce163a75949255b705ffcac1dd3f68');
  await noOverflow(page,width);
  result.phase = 'Independent review of shared routes';
  await page.goto(root);
  await page.getByRole('link',{name:'Test a route fix',exact:true}).click();
  await page.waitForURL(root+'ai-engineering/#route-review');
  const review = page.locator('#route-review');
  const score = review.locator('#route-score');
  await review.locator('#route-panel').waitFor();
  assert.equal(await score.textContent(),'2 of 6 checks passed');
  assert.deepEqual(await review.locator('td').allTextContents(),['Kept','Kept','Lost','Kept']);
  await review.screenshot({path:join(evidence,'routes-'+width+'.jpg'),quality:91});
  await review.getByRole('button',{name:'Reverse order'}).click();
  assert.deepEqual(await review.locator('td').allTextContents(),['Kept','Kept','Kept','Lost']);
  await review.locator('label').filter({hasText:'Stop only'}).click();
  assert.equal(await score.textContent(),'0 of 6 checks passed');
  await review.locator('label').filter({hasText:'Stop + route'}).click();
  assert.equal(await score.textContent(),'6 of 6 checks passed');
  const recovery=page.locator('#route-recovery');
  await recovery.waitFor();
  assert.equal(await recovery.locator('#recovery-verdict').innerText(),'West disappears');
  assert.deepEqual(await recovery.locator('#recovery-times strong').allTextContents(),['10:15','Lost']);
  await recovery.locator('label').filter({hasText:'Fix forward'}).click();
  assert.deepEqual(await recovery.locator('#recovery-times strong').allTextContents(),['10:15','11:00']);
  await noOverflow(page,width);
  const recoveryURL=await recovery.locator('#recovery-link').getAttribute('href');
  assert.equal(recoveryURL,root+'ai-engineering/?key=route&first=west&writer=forward#route-recovery');
  await page.goto(recoveryURL);
  await page.reload();
  assert.equal(await recovery.locator('#recovery-verdict').innerText(),'Both routes stay on the schedule');
  assert.ok(await recovery.locator('input[value="forward"]').isChecked());
  await recovery.screenshot({path:join(evidence,'recovery-'+width+'.jpg'),quality:90});
  await recovery.locator('label').filter({hasText:'Roll back'}).click();
  const exampleRoute = await review.locator('#route-link').getAttribute('href');
  assert.equal(exampleRoute,root+'ai-engineering/?key=route&first=west#route-review');
  await page.reload();
  assert.equal(await score.textContent(),'6 of 6 checks passed');
  assert.equal(await review.locator('#route-order').textContent(),'West arrives before North');
  await review.getByRole('link',{name:'Read the production decision'}).click();
  await page.waitForURL(root+'work/wallenius-wilhelmsen/#section-3');
  assert.match(await page.locator('#section-3').innerText(),/both links/i);
  await page.locator('.case-top').screenshot({path:join(evidence,'work-proof-'+width+'.jpg'),quality:90});
  const contents=page.locator('.case-contents');
  assert.equal(await contents.evaluate(node=>node.open),width>800);
  const summary=contents.locator('summary');
  if(width<=800){
    await summary.focus();
    await summary.press('Enter');
    await contents.locator('nav a').first().press('Escape');
    assert.equal(await contents.evaluate(node=>node.open),false);
    assert.ok(await summary.evaluate(node=>node===document.activeElement));
    await summary.press('Space');
  }
  await contents.screenshot({path:join(evidence,'contents-'+width+'.jpg'),quality:90});
  await contents.locator('a[href="#section-1"]').click();
  await page.waitForURL(root+'work/wallenius-wilhelmsen/#section-1');
  await page.locator('#section-1 a[href$="#independent-review"]').click();
  await page.waitForURL(root+'ai-engineering/#independent-review');
  assert.match(await page.locator('#independent-review').innerText(),/4,857 checks passed/);
  await page.locator('#independent-review a[href*="gate=stale"]').click();
  await page.waitForURL(root+'ai-engineering/?gate=stale#release-check');
  await page.locator('#gate-status li').first().waitFor();
  assert.equal(await page.locator('#gate-outcome').innerText(),'Outcome unverified');
  await page.goto(root+'ai-engineering/#fieldwork');
  await page.locator('#fieldwork').screenshot({path:join(evidence,'fieldwork-'+width+'.jpg'),quality:90});
  await noOverflow(page,width);
  result.phase = 'integration investigation';
  await page.goto(root);
  await page.getByRole('link',{name:'Find a missing booking',exact:true}).click();
  await page.waitForURL(root+'ai-engineering/#integration');
  const audit=page.locator('#investigate');
  await audit.waitFor();
  const stats=page.locator('#match-count');
  const retry=page.locator('#retry-booking');
  assert.match(await stats.textContent(),/5 of 6 matched · 6 receipts · 5 entries/);
  assert.equal(await page.locator('#booking-check tr').count(),6);
  await noOverflow(page,width);
  await page.locator('#integration').screenshot({path:join(evidence,'investigation-'+width+'.jpg'),quality:90});
  const reportHours = () => page.locator('#hour-total td').allTextContents();
  assert.deepEqual(await reportHours(),['6','6','5']);
  assert.equal(await page.locator('#report-verdict').innerText(),'Hold the report');
  await retry.click();
  assert.deepEqual(await reportHours(),['6','7','6']);
  assert.match(await stats.textContent(),/6 of 6 matched · 7 receipts · 6 entries/);
  await retry.click();
  assert.match(await stats.textContent(),/6 of 6 matched · 8 receipts · 6 entries/);
  assert.equal(await page.locator('#integration-verdict').textContent(),'All six bookings verified');
  assert.ok(await retry.isHidden());
  assert.deepEqual(await reportHours(),['6','8','6']);
  const example = await page.locator('#report-link').getAttribute('href');
  assert.equal(example,root+'ai-engineering/?delivery=missing&replays=2#room-hours');
  await page.goto(example);
  await page.locator('#report-live').waitFor();
  assert.equal(await page.locator('#report-verdict').innerText(),'Verified · 6 hours');
  await page.locator('#room-hours summary').click();
  await page.locator('#room-hours').screenshot({path:join(evidence,'report-'+width+'.jpg'),quality:90});
  await noOverflow(page,width);
  await page.getByRole('link',{name:'When every total matches',exact:true}).click();
  await page.waitForURL(root+'ai-engineering/?delivery=swapped#room-hours');
  await page.locator('#report-live').waitFor();
  assert.deepEqual(await reportHours(),['6','6','6']);
  assert.equal(await page.locator('#booking-check [data-state=conflict]').count(),2);
  assert.equal(await page.locator('#report-verdict').innerText(),'Hold the report');
  for(const [name,status] of [['partial','incomplete'],['late','wait'],['conflict','review'],['clean','clear']]){
    await page.selectOption('#delivery-scenario',name);
    assert.equal(await audit.getAttribute('data-status'),status);
    if (name==='partial') {
      assert.match(await stats.textContent(),/Incomplete extract/);
      assert.equal(await page.locator('#booking-check [data-state=unknown]').count(),6);
    }
    assert.ok(await retry.isHidden());
    await noOverflow(page,width);
  }
  await page.locator('#reset-check').click();
  assert.equal(await audit.getAttribute('data-status'),'hold');
  assert.ok(await page.locator('#delivery-scenario').evaluate(el => document.activeElement === el));
  assert.ok(await retry.isVisible());
  await page.goto(root+'ai-engineering/');
  await page.getByRole('heading',{level:1,name:'Software Delivery Intelligence',exact:true}).waitFor();
  await page.screenshot({path:join(evidence,'sdi-'+width+'.jpg'),quality:87});
  assert.equal(await page.locator('#lifecycle li').count(),6);
  for (const [name,param] of [['context','source=conflict'],['agents','tool=self'],['tools','tool=write'],['verification','release=patch'],['release','release=drift']]) {
    await page.locator('[data-stage="'+name+'"]').click();
    assert.ok((await page.locator('#stage-example').getAttribute('href')).includes(param));
  }
  const sequences = {before:'Schedule 13:00 · Desk 10:00', after:'Schedule 13:00 · Desk 13:00',
    rollback:'Schedule 10:00 · Desk 10:00'};
  for (const [key,expected] of Object.entries(sequences)) {
    await page.locator('[data-sequence="'+key+'"]').click();
    assert.equal(await page.locator('#sequence-steps li:last-child strong').innerText(),expected);
    assert.equal(await page.locator('[data-sequence][aria-pressed="true"]').count(),1);
  }
  await page.locator('#delivery-case').screenshot({path:join(evidence,'schedule-'+width+'.jpg'),quality:90});
  await page.locator('#architecture').screenshot({path:join(evidence,'agents-'+width+'.jpg'),quality:90});
  await noOverflow(page,width);
  const verdict=page.locator('#verdict');
  await page.locator('#checks li').first().waitFor();
  assert.equal(await verdict.innerText(),'Hold release');
  assert.equal(await page.locator('#forecast').innerText(),'2 units');
  await page.locator('#walkthrough').screenshot({path:join(evidence,'walk-'+width+'.jpg'),quality:88});
  const lesson = page.locator('#checks details[open] a');
  assert.deepEqual(await lesson.evaluateAll(links => links.map(a => a.getAttribute('href')).sort()),
    ['../blog/availability/', '../field-guide/#EV02']);
  await page.locator('#fix').click();
  assert.equal(await verdict.innerText(),'Expand canary');
  await page.selectOption('[name=release]','drift');
  assert.equal(await verdict.innerText(),'Pause rollout');
  const traceDownload=page.waitForEvent('download');
  await page.locator('#export').click();
  const tracePath=await (await traceDownload).path();
  const replay=execFileSync(process.execPath,['ai-engineering/replay.mjs',tracePath],{cwd:repoRoot});
  assert.match(replay.toString(),/Replay matched · Pause rollout/);
  const permalink=await page.locator('#permalink').getAttribute('href');
  assert.equal(new URL(page.url()).searchParams.get('release'),'drift');
  assert.equal(new URL(page.url()).searchParams.get('logic'),'version');
  await page.goto(root+'field-guide/#DP14');
  await page.locator('#DP14[open] a[href*="walkthrough"]').click();
  await page.locator('#checks li').first().waitFor();
  assert.equal(await verdict.innerText(),'Pause rollout');
  await page.goto(root+'blog/availability/');
  await noOverflow(page,width);
  await page.goto(permalink);
  await page.locator('#checks li').first().waitFor();
  assert.equal(await verdict.innerText(),'Pause rollout');
  await page.locator('#reset').click();
  assert.equal(await verdict.innerText(),'Hold release');
  await page.locator('#gate-status li').first().waitFor();
  for(const [value,outcome] of [['patch','Hold release'],['recovery','Hold release'],['runtime','Deployment unverified'],['review','Hold release'],['missing','Outcome unverified'],['stale','Outcome unverified'],['late','Outcome unverified'],['ready','Release verified'],['wrong','Pause rollout']]){
    await page.selectOption('#gate-example',value);
    assert.equal(await page.locator('#gate-outcome').innerText(),outcome);
    assert.equal(await page.locator('#gate-link').getAttribute('href'),root+'ai-engineering/?gate='+value+'#release-check');
    assert.equal(await page.locator('#gate-comparison').isVisible(),!['Hold release','Deployment unverified'].includes(outcome));
    await noOverflow(page,width);
  }
  await page.reload();
  await page.locator('#gate-status li').first().waitFor();
  assert.equal(await page.locator('#gate-unit').innerText(),'B');
  assert.equal(await page.locator('#gate-outcome').innerText(),'Pause rollout');
  await page.locator('#lifecycle').screenshot({path:join(evidence,'delivery-'+width+'.jpg'),quality:88});
  await page.locator('#release-check').screenshot({path:join(evidence,'release-'+width+'.jpg'),quality:88});
  await noOverflow(page,width);
  result.phase = 'banking navigation';
  await page.goto(root);
  await bankingLink.click();
  await page.waitForURL(root + 'banking/', { waitUntil: 'load' });
  await checkBanking(page, result, evidence);
  result.phase = 'banking corrections, review and closure';
  await page.locator('#scenario').selectOption('offset');
  const close = page.locator('#close-day');
  for (let i=0; i<2; i++) {
    await page.locator('#request-correction').click();
    assert.equal(await page.locator('#decision').innerText(), 'HOLD');
    assert.ok(await close.isDisabled());
  }
  await page.locator('#receive-snapshot').click();
  assert.equal(await page.locator('#decision').innerText(), 'READY');
  for (let i=0; i<4; i++) {
    assert.ok(await close.isDisabled());
    assert.equal(await page.locator('#count').innerText(),i+'/4 reviewed');
    await page.locator('#confirm-match').click();
  }
  await close.click();
  assert.equal(await page.locator('#count').innerText(), 'Closed');
  await page.locator('#audit').click();
  await page.locator('#audit-log').waitFor();
  await noOverflow(page,width);
  await page.locator('#reset').click();
  assert.equal(await page.locator('#decision').innerText(),'HOLD');
  assert.ok(await close.isDisabled());
  await page.goto(root);
  await page.evaluate(()=>document.fonts.ready);
  result.phase = 'planning, recovery and AI experiments';
  await press(page,'link','Logistics demo · Cargo Planner');
  await page.waitForURL(root+'port-call/');
  await page.locator('#alternative').waitFor();
  assert.equal(await page.locator('h1').innerText(),'Cargo Planner');
  await page.selectOption('#priority','D4');
  assert.match(await page.locator('#impact').innerText(),/Machinery/);
  await page.selectOption('#priority','F6');
  assert.match(await page.locator('#impact').innerText(),/Glass/);
  await noOverflow(page,width);
  await page.screenshot({path:join(evidence,'port-'+width+'.jpg'),quality:86});
  assert.match(await page.locator('#decision').innerText(), /No loading in Oslo/);
  const optimised=page.locator('#manifest .scores strong').last();
  assert.equal(await optimised.innerText(),'50');
  await page.locator('#manifest').screenshot({path:join(evidence,'manifest-'+width+'.jpg'),quality:86});
  await page.selectOption('#goal','orders');
  assert.equal(await optimised.innerText(),'48');
  await page.locator('a[href="../blog/cargo-priority/"]').click();
  await page.getByRole('link',{name:'Give machinery priority'}).click();
  await page.locator('#priority').waitFor();
  const impact = page.locator('#impact');
  assert.equal(await page.locator('#priority').inputValue(),'B2');
  assert.match(await impact.innerText(),/Machinery.*Gothenburg.*Paper moves from Gothenburg to Aarhus.*Textiles.*Aarhus.*Glass and Timber.*48 containers in 4 shipments/);
  await noOverflow(page,width);
  await page.selectOption('#priority','F6');
  await page.reload();
  await page.locator('#priority').waitFor();
  assert.equal(await page.locator('#priority').inputValue(),'F6');
  await page.locator('#reset-plan').click();
  assert.equal(new URL(page.url()).search,'');
  assert.equal(await optimised.innerText(),'50');
  await page.selectOption('#goal','orders');
  await page.selectOption('#incident','withdraw');
  assert.equal(await optimised.innerText(),'28');
  await page.locator('#manifest summary').click();
  await noOverflow(page,width);
  await page.locator('#manifest summary').click();
  for(const id of ['alternative','review','commit'])await page.locator('#'+id).click();
  await page.locator('#retry').waitFor();
  await page.reload();
  await page.locator('#retry').click();
  await page.locator('.receipt').waitFor();
  assert.equal(await page.locator('.total strong').innerText(),'92');
  await page.locator('#retry').click();
  await page.getByText(/2 retries/).waitFor();
  assert.equal(await page.locator('.total strong').innerText(),'92');
  await page.locator('#trace summary').click();
  await noOverflow(page,width);
  await page.locator('a[href="../lab/"]').click();
  await page.locator('#cacheResults .numbers').waitFor();
  assert.equal(await page.locator('#cacheResults .numbers').innerText(),'3 unsafe hits');
  await page.locator('#scoped').check();
  assert.equal(await page.locator('#cacheResults .numbers').innerText(),'0 unsafe hits');
  await page.locator('#permit').selectOption({label:'Conflicting'});
  assert.equal(await page.locator('#sources .numbers').innerText(),'Review');
  await page.locator('#model').selectOption('first');
  await page.locator('#choices button').first().click();
  assert.match(await page.locator('#verdict').innerText(),/after reversal, B/);
  await noOverflow(page,width);
  assert.ok(await page.locator('#review').isDisabled());
  await page.locator('#model').selectOption('recorded');
  await page.locator('#review').click();
  assert.match(await page.locator('#receipt').innerText(),/Trial approved/);
  await page.locator('#authority').uncheck();
  assert.ok(await page.locator('#review').isDisabled());
  assert.equal(await page.locator('#receipt').innerText(),'');
  await page.screenshot({path:join(evidence,'lab-'+width+'.jpg'),quality:84});
  await page.goto(root+'field-guide/#BE12');
  await page.locator('#BE12[open]').waitFor();
  await page.locator('#practice').click();
  await page.locator('#query').fill('idempotency');
  assert.ok(await page.locator('#BE12[open]').isVisible(),'Practice keeps the selected topic open');
  assert.ok(await page.locator('#BE12 .answer').isHidden());
  await page.locator('#BE12 button').click();
  assert.ok(await page.locator('#BE12 p').last().isVisible());
  await noOverflow(page,width);
  await page.screenshot({path:join(evidence,'guide-'+width+'.jpg'),quality:84});
  await page.goto(root+'cv/');
  await noOverflow(page,width);
  await page.goto(root);
  result.phase = 'request and approval';
  // Seed an unrelated request through the same adapter. Restart must preserve it.
  const unrelated=await page.evaluate(async()=>{
    const api=(await import('/workspace/adapter.mjs')).makeAdapter('guest');
    return api.createCase({title:'Unrelated rehearsal',musician:'Other group',message:'Two people at 13:00.',
      date:'2033-08-10',start:'13:00',durationMinutes:60,people:2,stepFree:false,reviewed:true,requestId:crypto.randomUUID()});
  });
  await press(page,'link','Studio demo');
  await page.waitForURL(guided);
  await heading(page,'One rehearsal in two minutes');
  await press(page,'button','Use these details and start');
  await heading(page,'Make a room offer');
  await noOverflow(page,width);
  const url=page.url(), id=url.split('/').at(-1);
  assert.notEqual(id,unrelated.id);
  const request = (await state(page)).cases.find(c => c.id === id);
  assert.deepEqual([request.people, request.stepFree, request.start, request.durationMinutes], [7, true, '10:00', 120]);
  await press(page,'button','Offer Cedar');
  await heading(page,'Record the exact agreement');
  assert.match(await page.locator('.quote-card').innerText(), /Cedar[\s\S]*NOK\s+540\b/);
  await press(page,'button','Record approval');
  assert.equal((await state(page)).cases.find(c=>c.id===id).status,'QUOTED');
  await press(page,'checkbox','I confirm the musician accepted this room, time and total price.','Space');
  await press(page,'button','Record approval');
  await heading(page,'Book and interrupt the reply');
  result.phase = 'lost reply and pending UI';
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
  await press(page,'link','Skip guidance, keep this case');
  await page.getByRole('heading',{name:'Did the booking go through?'}).waitFor();
  await noPrematureConfirmation(page,interrupted.booking);
  assert.equal(await page.locator('.progress [aria-current=step]').innerText(),'Booking');
  await press(page,'link','Schedule');
  await page.getByRole('heading',{name:'The rehearsal schedule'}).waitFor();
  assert.equal(await page.locator('.calendar-entry').count(),0);
  await noPrematureConfirmation(page,interrupted.booking);
  await press(page,'link',/^Requests/);
  const search=page.getByRole('searchbox');
  await search.fill(interrupted.booking.id);
  await page.getByRole('heading',{name:'No matching requests'}).waitFor();
  await noPrematureConfirmation(page,interrupted.booking);
  await page.goto(url); await heading(page,'Check the booking attempt');
  await noPrematureConfirmation(page,interrupted.booking);
  result.phase = resolution;
  await press(page,'button',resolution);
  await heading(page,'Compare both billing records');
  const recovered=(await state(page)).cases.find(c=>c.id===id);
  assert.deepEqual(confirmationRecord(recovered), confirmationRecord(interrupted));
  result.recoveredBookingId = recovered.booking.id;
  const history=await page.locator('.events-panel').innerText();
  assert.ok(history.includes(interrupted.booking.id));
  assert.match(history,/reservation is saved/);
  await page.reload(); await heading(page,'Compare both billing records');
  const reloaded = (await state(page)).cases.find(c => c.id === id);
  assert.deepEqual(confirmationRecord(reloaded), confirmationRecord(interrupted));
  assert.ok((await page.locator('.events-panel').innerText()).includes(interrupted.booking.id));
  result.phase = 'billing hold, correction and closure';
  await press(page,'button','Compare two matching but wrong amounts');
  await heading(page,'Correct the billing amounts');
  await noOverflow(page,width);
  const held=(await state(page)).cases.find(c=>c.id===id);
  assert.equal(held.status,'BILLING_HOLD');
  assert.deepEqual([held.billing.registerOre,held.billing.invoiceOre,held.billing.approvedOre],[33000,33000,54000]);
  assert.equal(await page.getByRole('button',{name:'Sign off & close'}).count(),0);
  result.heldAmountsOre = [held.billing.registerOre, held.billing.invoiceOre, held.billing.approvedOre];
  await press(page,'button','Correct both to NOK 540');
  await heading(page,'Sign off and close');
  await page.getByText('Review the entered amounts',{exact:true}).click();
  await page.locator('#billing-form input[name="invoice"]').fill('539.99');
  assert.ok(await page.locator('#billing-edits').isVisible());
  assert.ok(await page.locator('[data-action="close"]').isDisabled());
  await page.getByRole('button',{name:'Discard edits'}).click();
  assert.equal(await page.locator('#billing-form input[name="invoice"]').inputValue(),'540.00');
  await press(page,'button','Sign off & close');
  await heading(page,'Demonstration complete');
  await noOverflow(page,width);
  const completed=(await state(page)).cases.find(c=>c.id===id);
  assert.equal(completed.status,'CLOSED');
  assert.equal(completed.booking.id,interrupted.booking.id);
  assert.equal(completed.events.filter(e=>e.type==='booking_committed').length,1);
  assert.equal(completed.events.filter(e=>e.type==='reply_interrupted').length,1);
  assert.deepEqual([completed.billing.invoiceOre,completed.billing.registerOre],[54000,54000]);
  const exported=page.waitForEvent('download');
  await press(page,'button','Export case');
  await (await exported).saveAs(join(evidence,'case-'+width+'.json'));
  result.phase = 'Back, restart isolation and stale edit';
  await press(page,'link','Skip guidance, keep this case');
  await page.waitForURL(root+'workspace/#/case/'+id);
  await page.goBack();await heading(page,'Demonstration complete');
  await press(page,'link','Restart demo');await heading(page,'One rehearsal in two minutes');
  await press(page,'button','Start a new demonstration');await heading(page,'Make a room offer');
  assert.notEqual(page.url(),url);
  const next=page.url().split('/').at(-1);
  const cases=(await state(page)).cases;
  assert.deepEqual(cases.find(c=>c.id===unrelated.id),unrelated);
  assert.deepEqual(cases.find(c => c.id === id), completed);
  assert.equal(cases.find(c => c.id === next).status, 'REQUESTED');
  // Simulate another tab making an offer before the current page submits.
  const other=await page.context().newPage();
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
  result.phase = 'paired intake and engineering blog';
  await page.goto(guided);
  await page.locator('#intake-example').selectOption('9');
  assert.equal(await page.locator('[data-action=use-model]').count(),0);
  await page.locator('#intake-example').selectOption('1');
  await noOverflow(page,width);
  await page.locator('#intake').screenshot({path:join(evidence,'intake-'+width+'.jpg'),quality:88});
  await press(page,'button','Accept 1.5B draft');
  await heading(page,'Make a room offer');
  const replayed=(await state(page)).cases.find(c=>c.id===page.url().split('/').at(-1));
  assert.deepEqual([replayed.people,replayed.stepFree,replayed.start],[4,true,'10:00']);
  assert.equal(replayed.source,'spring-ai');
  assert.match(replayed.events[0].detail,/recorded Spring AI/);
  result.phase = 'signed-in service evidence and private launch';
  await page.goto(root+'studio-ai/');
  await page.locator('#trace-id').filter({hasText:'Trace '}).waitFor();
  assert.equal(await page.locator('#fixture option').count(),16);
  const comparison=page.locator('#language-results .run-comparison');
  assert.match(await comparison.innerText(),/Norwegian/);
  await noOverflow(page,width);
  await page.locator('#language-results').screenshot({path:join(evidence,'languages-'+width+'.jpg'),quality:90});
  for (const key of ['original-01','original-07','original-10','probe-03']) {
    await page.locator('[data-key="'+key+'"]').click();
    assert.equal(await page.locator('#fixture').inputValue(),key);
    assert.equal(await page.locator('#spans li').count(),4);
    await noOverflow(page,width);
  }
  await page.goto(root+'studio-ai/?case=original-07&run=timeout-run#traces');
  await page.locator('#outcome[data-status=unavailable]').waitFor();
  assert.equal(await page.locator('#outcome').innerText(),'Provider unavailable');
  await page.locator('[data-run=live-evaluation]').click();
  assert.equal(await page.locator('#outcome').innerText(),'Correctly withheld');
  await page.locator('[data-key=probe-02]').click();
  await page.locator('[data-run=first-review]').click();
  assert.equal(await page.locator('#outcome').innerText(),'Clear request missed');
  await page.locator('[data-run=live-evaluation]').click();
  assert.equal(await page.locator('#outcome').innerText(),'Ready for staff review');
  await page.locator('#fixture').selectOption('original-01');
  await page.locator('.inspector').screenshot({path:join(evidence,'traces-'+width+'.jpg'),quality:88});
  await page.locator('[href="#launch"]').click();
  await page.locator('#launch a[href^="https://codespaces.new/"]').waitFor();
  await page.goto(root+'blog/');
  await page.locator('.listen:not([hidden])').waitFor();
  await page.screenshot({path:join(evidence,'blog-'+width+'.jpg'),quality:92});
  await noOverflow(page,width);
  await page.getByRole('button',{name:'Take 6'}).click();
  assert.match(await page.locator('.cut-note').innerText(),/keeps every note/);
  await page.getByRole('button',{name:'Take 7'}).click();
  await page.getByRole('button',{name:'Hear original'}).click();
  await page.locator('.listen').getByText('Stop',{exact:true}).click();
  await page.getByRole('button',{name:'Hear edit'}).click();
  await page.locator('.listen').getByText('Stop',{exact:true}).click();
  assert.equal(await page.locator('.listen-error').innerText(),'');
  const links=await page.locator('.posts a').evaluateAll(items=>items.map(a=>a.href));
  const posts=require('node:fs').readdirSync(join(repoRoot,'content/blog'))
    .filter(name=>name.endsWith('.md')).map(name=>root+'blog/'+name.replace(/^\d+-|\.md$/g,'')+'/');
  assert.deepEqual([...links].sort(),posts.sort());
  assert.ok(links.includes(root+'blog/availability/'));
  for(const link of links){
    await page.goto(link);
    await page.locator('article h1').waitFor();
    if(link.endsWith('/counts-match/'))await page.locator('#matches tr').first().waitFor();
    if(link.endsWith('/review-time/')){
      await page.locator('#minutes').press('Home');
      assert.equal(await page.locator('#done').innerText(),'20/20');
      await page.locator('#minutes').press('End');
      assert.equal(await page.locator('#done').innerText(),'6/20');
    }
    await noOverflow(page,width);
  }
  assert.deepEqual(errors,[]);
}

async function limitCleanup(label, action) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(action),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(label + ' exceeded ' + cleanupTimeoutMs + ' ms')), cleanupTimeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function closeOnce(label, resource) {
  let closing;
  return () => closing ??= limitCleanup(label, () => resource.close());
}

async function retainDiagnostic(result, label, action) {
  try {
    await limitCleanup(label, action);
  } catch (error) {
    (result.diagnosticErrors ??= []).push(String(error));
  }
}

async function checkViewport(browser, site, result, evidence, signal) {
  const externalRequests = [];
  const pageErrors = [];
  const context = await browser.newContext({
    viewport: result.viewport,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  let page;
  let tracing = false;
  try {
    context.setDefaultTimeout(actionTimeoutMs);
    context.setDefaultNavigationTimeout(navigationTimeoutMs);
    await context.route('**/*', route => {
      const url = route.request().url();
      if (new URL(url).origin === site.origin) return route.continue();
      externalRequests.push(url);
      return route.abort();
    });
    await context.routeWebSocket('**/*', socket => {
      externalRequests.push(socket.url());
      return socket.close();
    });
    await context.tracing.start({ screenshots: true, snapshots: true });
    tracing = true;
    context.on('weberror', error => pageErrors.push(error.error().message));
    page = await context.newPage();
    await guidedJourney(page, site, result, pageErrors, evidence);
    signal.throwIfAborted();
    assert.deepEqual(externalRequests, [], 'The demo attempted a non-local request');
    await limitCleanup('Stop viewport trace', () => context.tracing.stop());
  } catch (error) {
    const label = result.viewport.width + 'x' + result.viewport.height;
    result.pageUrl = page?.url();
    result.pageErrors = pageErrors;
    result.blockedRequests = externalRequests;
    if (page && !signal.aborted) await retainDiagnostic(result, 'Capture failure screenshot', () => page.screenshot({
      path: join(evidence, label + '-failure.png'),
      fullPage: true,
      animations: 'disabled',
      timeout: 5000,
    }));
    if (tracing && !signal.aborted) await retainDiagnostic(result, 'Save failure trace', () =>
      context.tracing.stop({ path: join(evidence, label + '-trace.zip') }));
    throw error;
  } finally {
    await limitCleanup('Close viewport context', () => context.close());
  }
}

function git(...args) {
  return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trim();
}

test('Recruiter, planner, lab, field guide and studio journeys', async t => {
  const artifacts = join(repoRoot, 'test-results', 'guided-demo');
  mkdirSync(artifacts, { recursive: true });
  const evidence = mkdtempSync(join(artifacts, 'run-'));
  const summary = {
    revision: git('rev-parse', 'HEAD'),
    workingTreeDirty: Boolean(git('status', '--porcelain')),
    node: process.version,
    platform: process.platform + '-' + process.arch,
    playwright: require('playwright/package.json').version,
    browser: { engine: 'chromium', headless: true },
    configuration: {
      reducedMotion: 'reduce', serviceWorkers: 'block', network: 'loopback only',
      actionTimeoutMs, navigationTimeoutMs, cleanupTimeoutMs,
    },
    phase: 'setup',
    results: [],
  };

  let closeSite;
  let closeBrowser;
  async function closeResources() {
    const outcomes = await Promise.allSettled([closeSite?.(), closeBrowser?.()]);
    const failures = outcomes.filter(outcome => outcome.status === 'rejected').map(outcome => outcome.reason);
    if (failures.length) {
      throw new AggregateError(failures, failures.map(error => error.message ?? String(error)).join(', '));
    }
  }

  let evidenceWritten = false;
  function finishEvidence() {
    if (evidenceWritten) return;
    if (t.signal.aborted) {
      summary.status = 'cancelled';
      summary.cancellation = String(t.signal.reason);
    } else {
      summary.status = !summary.error && summary.results.length === configurations.length &&
        summary.results.every(result => result.status === 'passed') ? 'passed' : 'failed';
    }
    writeFileSync(join(evidence, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
    evidenceWritten = true;
  }

  t.diagnostic('Guided demo evidence: ' + relative(repoRoot, evidence));
  t.signal.addEventListener('abort', () => {
    // The test body can still be awaiting Playwright when node:test cancels it.
    try {
      finishEvidence();
    } catch (error) {
      t.diagnostic('Could not save cancellation evidence: ' + error);
    }
  }, { once: true });
  t.after(async () => {
    if (summary.status !== 'cancelled') return;
    try {
      await closeResources();
    } catch (error) {
      t.diagnostic('Cleanup after cancellation: ' + error);
    }
  }, { timeout: cleanupTimeoutMs + 1000 });

  try {
    try {
      const site = await startLocalSite(repoRoot);
      closeSite = closeOnce('Close loopback server', site);
      t.signal.throwIfAborted();
      const browser = await chromium.launch({ headless: true, timeout: navigationTimeoutMs });
      closeBrowser = closeOnce('Close Chromium', browser);
      t.signal.throwIfAborted();
      summary.browser.version = browser.version();
      summary.phase = 'viewports';
      for (const { width, height, resolution } of configurations) {
        t.signal.throwIfAborted();
        const result = { viewport: { width, height }, resolution, phase: 'homepage', status: 'running' };
        summary.results.push(result);
        await t.test(width + 'x' + height, async () => {
          try {
            await checkViewport(browser, site, result, evidence, t.signal);
            t.signal.throwIfAborted();
            result.status = 'passed';
          } catch (error) {
            result.status = t.signal.aborted ? 'cancelled' : 'failed';
            result.error = String(error.stack ?? error);
            throw error;
          }
        });
      }
    } finally {
      summary.phase = 'cleanup';
      await closeResources();
    }
  } catch (error) {
    summary.error = String(error.stack ?? error);
    throw error;
  } finally {
    finishEvidence();
  }
});
