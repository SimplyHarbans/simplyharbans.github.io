const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const test = require('node:test');
const { chromium, webkit } = require('playwright');
const { startLocalSite } = require('./local-site.cjs');

// Observe real starts without replacing the audio graph.
function observeAudio() {
  const start = AudioBufferSourceNode.prototype.start;
  window.strikes = [];
  AudioBufferSourceNode.prototype.start = function (...args) {
    const result = start.apply(this, args);
    window.strikes.push(this);
    return result;
  };
}

const starts = page => page.evaluate(() => window.strikes.length);
const pad = (page, note) => page.getByRole('button', { name: 'Play ' + note, exact: true });

async function center(button, id = 0) {
  const { x, y, width, height } = await button.boundingBox();
  return { id, x: x + width / 2, y: y + height / 2 };
}

async function chord(page, session, notes) {
  await page.locator('#pan').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const points = await Promise.all(notes.map((note, id) => center(pad(page, note), id)));
  const before = await starts(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
  // A chord must light each pad before any finger lifts, even on a cold start.
  const lit = await page.locator('#pan .pad.ringing').allTextContents();
  const during = await starts(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  for (const note of notes) assert.ok(lit.includes(note), note + ' should light on contact');
  if (before > 0) assert.equal(during, before + notes.length, 'a running instrument should sound on contact');
}

async function play(page, session, notes) {
  const root = pad(page, 'D3');
  await root.waitFor();
  await page.evaluate(() => document.fonts.ready);
  if (session) await chord(page, session, notes);
  else await root.tap();
  await page.waitForFunction(() => {
    const audio = window.strikes[0]?.context;
    return audio?.state === 'running' && audio.currentTime > 0;
  });
  assert.equal(await starts(page), notes.length, 'one sound per finger on first contact');
  assert.equal(await page.evaluate(() => new Set(window.strikes.map(s => s.buffer)).size), notes.length);

  // Distinct taps must survive even if the previous pad is still ringing.
  await page.locator('#pan').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const d = await center(root);
  const a = await center(pad(page, 'A3'));
  const taps = [d, d, d, a, d, a, d];
  for (const { x, y } of taps) await page.touchscreen.tap(x, y);
  assert.ok(await root.evaluate(el => el.classList.contains('ringing')), 'D3 lights up on a tap');
  await page.waitForFunction(() => !document.querySelector('#pan .pad.ringing'));
  const touchCount = notes.length + taps.length;
  assert.equal(await starts(page), touchCount, 'no lost taps or compatibility click echoes');
  await root.click();
  assert.equal(await starts(page), touchCount + 1, 'one mouse click');
  await root.press('Enter');
  assert.equal(await starts(page), touchCount + 2, 'one Enter');
  await root.press('Space');
  assert.equal(await starts(page), touchCount + 3, 'one Space');

  // The finite score is scheduled in one batch. Playing along must add just
  // the live strikes without stopping or rescheduling the movement.
  const toggle = page.locator('#toggle');
  await toggle.tap();
  const audioTime = await page.evaluate(() => window.strikes.at(-1).context.currentTime);
  await page.waitForFunction(from => window.strikes.at(-1).context.currentTime > from + .2, audioTime);
  if (new URL(page.url()).hash === '#sound') {
    await page.waitForFunction(() => document.querySelector('#arc-seek').valueAsNumber > .2);
  }
  const scheduled = await starts(page);
  assert.ok(scheduled > touchCount + 3);
  if (session) await chord(page, session, ['F4', 'G4']);
  else await pad(page, 'F4').tap();
  assert.equal(await starts(page), scheduled + (session ? 2 : 1));
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('#audio-error').textContent(), '');
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  if (notes.length === 2 && new URL(page.url()).hash === '#sound') {
    for (const tuning of ['kurd','celtic','major']) {
      await page.locator('[data-tuning="'+tuning+'"]').tap();
      const fields = await page.locator('#pan .pad').allTextContents();
      assert.equal(fields.length, 9);
      const before = await starts(page);
      await chord(page, session, fields);
      assert.equal(await starts(page), before + 9);
      assert.equal(await page.evaluate(i => new Set(window.strikes.slice(i).map(s => s.buffer)).size, before), 9);
    }
  }
}

const browsers = process.env.HANDPAN_WEBKIT === '1' ? [chromium, webkit] : [chromium];
for (const engine of browsers) {
  test('handpan input in ' + engine.name(), async t => {
    const site = await startLocalSite(resolve(__dirname, '../..'));
    t.after(() => site.close());
    const browser = await engine.launch();
    t.after(() => browser.close());
    const openings = engine === chromium ? [['D3', 'A3'], ['D3', 'A3', 'F4']] : [['D3']];
    for (const path of ['/#sound', '/engineering/']) {
      for (const notes of openings) await t.test(path + ' starting on ' + notes.join(' + '), async check => {
        const page = await browser.newPage({
          viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
        });
        check.after(() => page.close());
        page.setDefaultTimeout(6000);
        await page.addInitScript(observeAudio);
        await page.goto(site.origin + path);
        const session = engine === chromium ? await page.context().newCDPSession(page) : null;
        await play(page, session, notes);
      });
    }
  });
}

// Simulate a browser that denies audio until the first touch ends. The
// running context, audio nodes and interruption below are real Web Audio.
function restrictFirstPlay() {
  Object.defineProperty(navigator,'audioSession',{value:{type:'auto'}});
  let released = false;
  window.addEventListener('touchend', () => { released=true; }, {capture:true});
  const NativeAudio = window.AudioContext;
  window.AudioContext = class extends NativeAudio {
    constructor() {
      super();
      this.createStereoPanner = undefined;
      this.suspend();
      window.contexts.push(this);
    }
    resume() {
      if (!released || window.locked) return new Promise(()=>{});
      return super.resume();
    }
  };
  window.contexts = [];
  Array.prototype.at = undefined;
  Array.prototype.findLast = undefined;
}

for (const engine of browsers) {
  test('handpan startup, interruption and retry in ' + engine.name(), async t => {
    const site = await startLocalSite(resolve(__dirname, '../..'));
    t.after(() => site.close());
    const browser = await engine.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844},reducedMotion:'reduce'});
    page.setDefaultTimeout(6000);
    await page.addInitScript(observeAudio);
    await page.addInitScript(restrictFirstPlay);
    await page.goto(site.origin + '/#sound');
    const state = () => page.evaluate(()=>[window.contexts.length,navigator.audioSession.type]);
    assert.deepEqual(await state(), [0,'auto']);
    await pad(page,'D3').tap();
    await page.waitForFunction(()=>window.contexts[0]?.currentTime > .1);
    assert.deepEqual(await state(), [1,'playback']);
    assert.equal(await starts(page), 1);
    await page.locator('#journey').tap();
    await page.waitForFunction(()=>document.querySelector('#arc-seek').valueAsNumber > .3);
    await page.evaluate(()=>window.contexts[0].suspend());
    const resume = page.getByRole('button',{name:'Resume',exact:true});
    await resume.waitFor();
    const position = Number(await page.locator('#arc-seek').inputValue());
    await resume.tap();
    await page.waitForFunction(from=>document.querySelector('#arc-seek').valueAsNumber > from+.2,position);
    await page.locator('#journey').tap();
    await page.evaluate(async()=>{
      window.locked=true;
      await window.contexts[0].suspend();
    });
    await pad(page,'D3').tap();
    await page.waitForFunction(()=>document.querySelector('#audio-error').textContent.includes('retry'));
    assert.deepEqual(await state(), [1,'auto']);
    await page.evaluate(()=>{window.locked=false;});
    await pad(page,'A3').tap();
    await page.waitForFunction(()=>window.contexts[1]?.currentTime > .1);
    assert.equal(await page.locator('#audio-error').textContent(),'');
    assert.deepEqual(await state(), [2,'playback']);
  });
}
