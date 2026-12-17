const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const { resolve, join } = require('node:path');
const { chromium, webkit } = require('playwright');
const { startLocalSite } = require('./local-site.cjs');

const root = resolve(__dirname, '../..');
const example = file => readFileSync(join(root, 'port-call/examples', file), 'utf8');

async function download(page, control, filename) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#' + control).click()
  ]);
  assert.equal(file.suggestedFilename(), filename);
  return file.path();
}

function verify(path, priority, code = 0) {
  const result = spawnSync('python3', ['-I', '-B', join(root, 'port-call/verify_manifest.py'),
    path, '--expect-priority', priority], { encoding: 'utf8' });
  assert.equal(result.status, code, result.stderr || result.stdout);
  return JSON.parse(result.stdout);
}

test('Cargo Planner downloads, blocked proposals and shared links preserve the requested shipment', async t => {
  const site = await startLocalSite(root);
  t.after(() => site.close());
  const engine = process.env.CARGO_WEBKIT === '1' ? webkit : chromium;
  const browser = await engine.launch();
  t.after(() => browser.close());
  for (const width of [320, 390, 768, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 850 },
      acceptDownloads: true, reducedMotion: 'reduce' });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto(site.origin);
    await page.getByRole('link', {name: 'Review five changes', exact: true}).click();
    const review = page.locator('#priority-review');
    await review.waitFor();
    const priority = page.locator('#priority');
    assert.equal(await priority.inputValue(), 'B2');
    assert.equal(await page.locator('#handoff tbody tr').count(), 5);
    assert.match(await page.locator('#handoff .units').innerText(), /26 added · 26 deferred · 12 rerouted/);
    assert.match(await page.locator('#same-plan').innerText(), /F6.*same plan/);
    assert.ok(await review.evaluate(el => el.getBoundingClientRect().top < innerHeight / 2));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.ok(await review.evaluate(el => [el, ...el.querySelectorAll('div,table')].every(
      node => node.scrollWidth <= node.clientWidth + 1)));
    const base = 'NS-204-clear-orders-B2';
    const json = await download(page, 'export-plan', base + '.json');
    const doc = JSON.parse(readFileSync(json, 'utf8'));
    assert.deepEqual(doc, JSON.parse(example(base + '.json')));
    assert.equal(verify(json, 'B2').assignmentsChecked, 729);
    const csv = await download(page, 'export-changes', base + '-changes.csv');
    assert.equal(readFileSync(csv, 'utf8').replaceAll('\r\n', '\n'),
      example(base + '-changes.csv').replaceAll('\r\n', '\n'));

    await priority.selectOption('F6');
    const link = new URL(await page.locator('#review-link').getAttribute('href'), page.url());
    assert.equal(link.hash, '#priority-review');
    assert.equal(link.searchParams.get('priority'), 'F6');
    await page.goto(link.href);
    await review.waitFor();
    assert.equal(await priority.inputValue(), 'F6');
    const textiles = await download(page, 'export-plan', 'NS-204-clear-orders-F6.json');
    assert.deepEqual(verify(textiles, 'F6').review, doc.review);
    assert.deepEqual(verify(textiles, 'B2', 1), {verdict:'hold', mismatches:['priority']});

    await page.selectOption('#incident', 'withdraw');
    assert.match(await page.locator('#selection-note').innerText(), /F6 already sails.*B2/);
    assert.equal(await priority.inputValue(), 'B2');
    assert.equal(await page.locator('#export-changes').isVisible(), false);
    assert.equal(await page.locator('#handoff table').count(), 0);
    const blocked = await download(page, 'export-plan', 'NS-204-withdraw-orders-B2.json');
    assert.deepEqual(verify(blocked, 'B2').review, {status:'blocked', changes:[]});
    await page.locator('#reset-plan').click();
    assert.equal(new URL(page.url()).search, '');
    assert.equal(await page.locator('#export-changes').isVisible(), true);
    assert.equal(await priority.inputValue(), 'D4');
    assert.deepEqual(errors, []);
    await page.close();
  }
});
