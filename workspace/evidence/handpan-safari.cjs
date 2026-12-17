const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const test = require('node:test');
const { setTimeout: sleep } = require('node:timers/promises');
const { startLocalSite } = require('./local-site.cjs');

// Start safaridriver -p 4444 separately on a Mac with Remote Automation enabled.
async function driver(path, body = {}, method = 'POST') {
  const response = await fetch('http://127.0.0.1:4444' + path, {
    method, headers: { 'Content-Type': 'application/json' },
    body: method === 'POST' ? JSON.stringify(body) : undefined,
    // Give SafariDriver time to report its own session-start failure.
    signal: AbortSignal.timeout(path === '/session' ? 60000 : 30000),
  }).catch(error => {
    throw new Error(method + ' ' + path + ' failed: ' + error.message, { cause: error });
  });
  const { value } = await response.json();
  if (!response.ok) throw Error(path + ' ' + JSON.stringify(value));
  return value;
}

function observe() {
  const events = [];
  for (const type of ['pointerdown', 'pointerup', 'click']) {
    document.addEventListener(type, e => events.push([type, e.isTrusted, e.detail]), true);
  }
  let audio, starts = 0;
  const active = new Set();
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    const result = start.apply(this, args);
    audio = this.context;
    starts++;
    active.add(this);
    this.addEventListener('ended', () => active.delete(this), { once: true });
    return result;
  };
  const byId = id => document.getElementById(id);
  window.readHandpan = () => ({
    starts, events, state: audio?.state, time: audio?.currentTime, rate: audio?.sampleRate,
    voices: new Set(Array.from(active, source => source.buffer)).size,
    visibility: document.visibilityState, error: byId('audio-error').textContent,
    position: byId('arc-seek').valueAsNumber, pause: byId('arc-pause').textContent,
    playing: byId('journey').getAttribute('aria-pressed') === 'true',
  });
  return navigator.userAgent;
}

test('Safari plays a note, a simulated chord and the arc with pause and resume', async t => {
  const site = await startLocalSite(resolve(__dirname, '../..'));
  t.after(() => site.close());
  const session = await driver('/session', { capabilities: {
    alwaysMatch: { browserName: 'Safari', platformName: 'macOS' }, firstMatch: [{}],
  } });
  t.diagnostic('Safari ' + session.capabilities.browserVersion + ' on ' + session.capabilities.platformName);
  const base = '/session/' + session.sessionId;
  t.after(() => driver(base, undefined, 'DELETE'));
  const run = (script, ...args) => driver(base + '/execute/sync', { script, args });
  const read = () => run('return window.readHandpan()');
  async function click(selector) {
    const element = await driver(base + '/element', { using: 'css selector', value: selector });
    await run("arguments[0].scrollIntoView({block:'center',behavior:'instant'})", element);
    await driver(base + '/element/' + element['element-6066-11e4-a52e-4f735466cecf'] + '/click');
  }
  async function until(label, ready) {
    const end = Date.now() + 8000;
    let state;
    do {
      await sleep(100);
      state = await read();
      if (state.error) break;
      if (ready(state)) return state;
    } while (Date.now() < end);
    assert.fail(label + ' ' + JSON.stringify(state));
  }

  await driver(base + '/url', { url: site.origin + '/#sound' });
  // A loaded document can precede the module-created buttons in Safari.
  const readyBy = Date.now() + 10000;
  let view;
  do {
    view = await run(`return {
      url: location.href, title: document.title, ready: document.readyState,
      instrument: !!document.querySelector('#pan'),
      notes: Array.from(document.querySelectorAll('#pan button'), e => e.getAttribute('aria-label'))
    }`);
    if (view.notes.length === 9 && view.notes.includes('Play D3')) break;
    await sleep(150);
  } while (Date.now() < readyBy);
  t.diagnostic(JSON.stringify(view));
  if (view.notes.length !== 9 || !view.notes.includes('Play D3')) {
    t.diagnostic(await run(`return JSON.stringify({
      body: document.body.innerText.slice(0, 300),
      modules: performance.getEntriesByType('resource').filter(r => r.name.includes('.mjs')).map(r => r.name)
    })`));
    assert.fail('The handpan did not initialise in Safari');
  }
  t.diagnostic(await run('return (' + observe + ')()'));
  await click('#pan button[aria-label="Play D3"]');
  const note = await until('D3', s => s.starts && s.state === 'running' && s.time > .2);
  t.diagnostic(JSON.stringify(note));
  assert.ok(note.events.some(([type, trusted]) => trusted && type === 'click'));
  assert.equal(note.starts, 1);

  // SafariDriver controls a desktop mouse. After a trusted first click,
  // exercise simultaneous pointer handling against the real Web Audio graph.
  await run(`
    const pads = ['A3','F4'].map(name => document.querySelector('#pan button[aria-label="Play '+name+'"]'));
    for (const type of ['pointerdown','pointerup']) {
      pads.forEach((el,i) => el.dispatchEvent(new PointerEvent(type, {
        bubbles: true, pointerId: i+2, pointerType: 'touch', isPrimary: !i,
        button: 0, buttons: type === 'pointerdown' ? 1 : 0
      })));
    }
  `);
  const chord = await until('D3, A3 and F4 overlapping', s => s.starts === 3 && s.voices === 3 && s.time > note.time);
  t.diagnostic('Distinct active voices with simulated touch input: ' + chord.voices);

  await click('#journey');
  const playing = await until('Play', s => s.playing && s.starts > chord.starts && s.time > chord.time && s.position >= 1);
  await click('#arc-pause');
  const paused = await until('Pause', s => s.pause === 'Resume');
  await sleep(500);
  assert.equal((await read()).position, paused.position);
  await click('#arc-pause');
  await until('Resume', s => s.pause === 'Pause' && s.starts > playing.starts && s.position > paused.position + .3);
  await click('#journey');
  await until('Stop', s => !s.playing && s.position === 0);
});
