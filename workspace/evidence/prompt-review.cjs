const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { chromium, webkit } = require('playwright');
const { startLocalSite } = require('./local-site.cjs');
const fixtures = require('../../studio-ai/fixtures.json');
const first = require('../../studio-ai/first-review.json');
const revised = require('../../studio-ai/live-evaluation.json');

test('Follow the homepage to a rollback, compare both directions and inspect the original Norwegian trace', async t => {
  const site = await startLocalSite(resolve(__dirname, '../..'));
  t.after(() => site.close());
  const engine = process.env.PROMPT_WEBKIT === '1' ? webkit : chromium;
  const browser = await engine.launch();
  t.after(() => browser.close());
  for (const [width, javaScriptEnabled] of [[320, true], [390, false], [768, true], [1280, true]]) {
    const page = await browser.newPage({
      javaScriptEnabled, viewport: { width, height: 850 }, reducedMotion: 'reduce'
    });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto(site.origin + '/');
    await page.locator('#intelligence a[href="studio-ai/#rollback"]').click();
    const panel = page.locator('#prompt-check');
    const result = panel.locator('.pair-result:visible');
    await page.waitForURL(site.origin + '/studio-ai/#rollback');
    await panel.locator('.pair-revert').waitFor();
    assert.match(await result.textContent(), /Hold 0 improved · 2 regressed · 14 unchanged/);
    assert.equal(await panel.locator('[data-pair]:visible').count(), 2);
    await panel.locator('a[href="#prompt-check"]').click();
    await panel.locator('.pair-update').waitFor();
    assert.match(await result.textContent(), /Pass 2 improved · 0 regressed · 14 unchanged/);
    await page.goBack();
    await panel.locator('.pair-revert').waitFor();
    await page.reload();
    await panel.locator('.pair-revert').waitFor();
    await panel.locator('summary').click();
    assert.equal(await panel.locator('[data-pair]:visible').count(), 16);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    const rows = await panel.locator('[data-pair]').evaluateAll(nodes => nodes.map(node => ({
      id: node.dataset.pair,
      text: node.querySelector('p').textContent,
      links: Array.from(node.querySelectorAll('a'), link => [link.href, link.textContent])
    })));
    assert.deepEqual(rows.map(row => row.id).sort(), Object.keys(fixtures).sort());
    for (const row of rows) {
      assert.equal(row.text, fixtures[row.id].text);
      const expected = [['first-review', 'First', first], ['live-evaluation', 'Revised', revised]].map(([run, name, data]) => {
        const { outcome } = data.results.find(item => item.case === row.id);
        const label = {correct: 'Draft', missed: 'Missed', withheld: 'Withheld'}[outcome];
        return [site.origin + '/studio-ai/?case=' + row.id + '&run=' + run + '#traces', name + ' · ' + label];
      });
      assert.deepEqual(row.links, expected);
    }
    if (javaScriptEnabled) {
      await panel.locator('[data-pair="probe-02"] a').first().click();
      await page.locator('#outcome[data-status=missed]').waitFor();
      assert.equal(await page.locator('#request').getAttribute('lang'), 'nb');
      assert.equal(await page.locator('#request').textContent(), fixtures['probe-02'].text);
      assert.match(await page.locator('#why').textContent(), /second reading disagreed/);
      await page.locator('[data-run=live-evaluation]').click();
      await page.locator('#outcome[data-status=correct]').waitFor();
      assert.equal(await page.locator('#receipt').getAttribute('href'), 'live-evaluation.json');
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
});
