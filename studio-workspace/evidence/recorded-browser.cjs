const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const test = require('node:test');
const { chromium } = require('playwright');
const { startLocalSite } = require('../../workspace/evidence/local-site.cjs');

test('the recorded invoice can differ by NOK 0.01 and return to the unchanged booking', async t => {
  const site = await startLocalSite(resolve(__dirname, '../..'));
  t.after(() => site.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const url = site.origin + '/studio-workspace/';

  for (const width of [320, 390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: width < 400 ? 740 : 1000 } });
    page.setDefaultTimeout(8000);
    await page.goto(url);
    const booking = page.frameLocator('iframe[title="Booking review"]');
    const finance = page.frameLocator('iframe[title="Invoice reconciliation"]');
    const matched = finance.getByRole('heading', { name: 'Matched · NOK 540.00' });
    const add = finance.getByRole('button', { name: 'Add NOK 0.01', exact: true });
    const restore = finance.getByRole('button', { name: 'Restore original' });
    const review = finance.getByRole('link', { name: 'See why the billing check failed' });
    const cedar = booking.getByRole('button', { name: /Cedar.*10:00/ });
    await cedar.press('Enter');
    await matched.waitFor();
    assert.equal(await cedar.evaluate(el => el === document.activeElement), true);
    assert.equal(await booking.locator('code').innerText(), await finance.locator('code').innerText());
    if (width < 400) await page.getByRole('link', { name: 'Go to invoice comparison' }).click();

    await add.press('Enter');
    await finance.getByText('NOK 540.01', { exact: true }).waitFor();
    await add.press('Enter');
    const status = await finance.getByRole('status').innerText();
    assert.match(status, /Needs review · NOK 0\.00 matched/);
    assert.match(status, /NOK 0\.01 above the booking amount/);
    assert.equal(await booking.locator('dd').getByText('NOK 540.00').count(), 1);
    const recorded = finance.getByText('NOK 540.00', { exact: true });
    const changed = finance.getByText('NOK 540.01', { exact: true });
    assert.equal((await recorded.boundingBox()).y, (await changed.boundingBox()).y);
    for (const frame of page.frames()) {
      assert.equal(await frame.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, frame.url());
    }
    await review.waitFor();
    await restore.press('Space');
    await matched.waitFor();
    assert.equal(await recorded.count(), 2);
    assert.equal(await review.count(), 0);

    if (width === 390) {
      await add.click();
      await review.click();
      await page.waitForURL(site.origin + '/decision-study/?case=invoice');
      await page.locator('#penny-panel').waitFor({ state: 'visible' });
    }
    await page.close();
  }
});

test('the invoice in a desk snapshot stays read-only', async t => {
  const { encodeHandoff } = await import('../source/shared/handoff.mjs');
  const hash = encodeHandoff({
    schema: 'timbre.handoff.v2', bookingId: 'B-1A2B3C4D', invoiceId: 'I-1A2B3C4D',
    room: 'Cedar', date: '2026-12-18', start: '10:00', durationMinutes: 120,
    approvedOre: 54000, recordedOre: 54000, invoiceOre: 54001,
  });
  const staff = mkdtempSync(resolve(tmpdir(), 'timbre-staff-'));
  t.after(() => rmSync(staff, {recursive:true, force:true}));
  const sync = resolve(__dirname, '../sync-spring.mjs');
  execFileSync(process.execPath, [sync, staff]);
  execFileSync(process.execPath, [sync, staff, '--check']);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const root of [resolve(__dirname, '../..'), staff]) {
    const site = await startLocalSite(root);
    t.after(() => site.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
    await page.goto(site.origin + (root === staff ? '/' : '/studio-workspace/') + '?desk=1' + hash);
    const finance = page.frameLocator('iframe[title="Invoice reconciliation"]');
    await finance.getByRole('heading', { name: 'Hold invoice · NOK 0.00 matched' }).waitFor();
    assert.doesNotMatch(await page.locator('#summary').innerText(), /Add NOK|Restore original/);
    assert.equal(await finance.getByRole('button').count(), 0);
    assert.equal(await finance.getByRole('link').count(), 0);
    assert.equal(await finance.getByText('NOK 0.01 above quote').count(), 1);
    assert.deepEqual(errors, []);
    await page.close();
  }
});
