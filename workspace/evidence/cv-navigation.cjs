const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { chromium } = require('playwright');
const { startLocalSite } = require('./local-site.cjs');

test('CV evidence opens from a link, stays readable and returns focus on Escape', async t => {
  const site = await startLocalSite(resolve(__dirname, '../..'));
  t.after(() => site.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  const menu = page.locator('.cv-layout details');
  const summary = menu.locator('summary');
  const first = page.locator('#cv-evidence');
  const jump = page.locator('a[href="#cv-evidence"]');
  const focused = node => node === document.activeElement;

  for (const [width, height] of [[320, 740], [390, 844], [901, 850], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.goto(site.origin + '/cv/');
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await menu.evaluate(el => el.open), width > 800);
    if (width <= 800) {
      assert.ok((await summary.boundingBox()).y < (await page.locator('.cv-content').boundingBox()).y);
      await summary.press('Enter');
      await page.keyboard.press('Tab');
      assert.ok(await first.evaluate(focused));
      await page.keyboard.press('Escape');
      assert.ok(await summary.evaluate(focused));
    }
    await jump.press('Enter');
    await first.waitFor();
    assert.ok(await first.evaluate(focused));
    await page.reload();
    await first.waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const last = menu.getByRole('link', { name: 'Email Harbans' });
    await last.evaluate(el => el.scrollIntoView({ block: 'center' }));
    const box = await last.boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= height, 'Last link visible at ' + width);
    await last.press('Escape');
    assert.equal(await menu.evaluate(el => el.open), false);
    assert.ok(await summary.evaluate(focused));
    await jump.click();
    await first.click();
    await page.waitForURL(site.origin + '/ai-engineering/#fieldwork');
  }
});
