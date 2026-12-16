// Run alongside the deep interaction tests. This checks every published page,
// including ones outside the guided demo. Keep snapshots out of the public site.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { join, resolve } = require('node:path');
const { mkdirSync, writeFileSync } = require('node:fs');
const { chromium } = require('playwright');
const { startLocalSite } = require('./local-site.cjs');

const root = resolve(__dirname, '../..');
const output = join(root, 'test-results', 'guided-demo', 'sweep');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const paths = git('ls-files').split('\n')
  .filter(p => /(^|\/)index\.html$/.test(p) && !p.startsWith('studio-workspace/source/'))
  .map(p => '/' + p.slice(0, -'index.html'.length));
paths.push('/404.html');
const featured = new Set(['/', '/404.html', '/blog/', '/ai-engineering/', '/work/wallenius-wilhelmsen/',
  '/engineering/', '/decision-study/', '/studio-workspace/', '/studio-ai/', '/timbre/', '/workspace/', '/work/storebrand-spp/', '/banking/', '/port-call/', '/cv/']);

test('Published pages render without broken resources or horizontal page overflow', async t => {
  const site = await startLocalSite(root);
  t.after(() => site.close());
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const report = { revision: git('rev-parse', 'HEAD'), pages: [], problems: [] };
  mkdirSync(output, { recursive: true });
  const checkpoint = () => writeFileSync(join(output, 'layout.json'), JSON.stringify(report, null, 2));
  t.after(checkpoint);
  for (const width of [320, 768, 1280]) {
    const viewport = { width, height: width === 320 ? 740 : 900 };
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await context.route('**/*', route => new URL(route.request().url()).origin === site.origin
      ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    let path;
    const annotate = reason => report.problems.push({ width, path, reason });
    page.on('pageerror', error => annotate(error.message));
    page.on('response', response => {
      if (response.status() >= 400) annotate(response.status() + ' ' + new URL(response.url()).pathname);
    });
    for (path of paths) {
      await page.goto(site.origin + path);
      await page.locator('h1').first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      const info = await page.evaluate(() => {
        const all = selector => Array.from(document.querySelectorAll(selector));
        const ids = all('[id]').map(node => node.id);
        const visible = node => node.getClientRects().length > 0;
        const bounds = node => node.getBoundingClientRect();
        const clipped = all('h1,h2,h3,button,nav a,label').filter(visible)
          .filter(node => node.clientWidth && node.scrollWidth > node.clientWidth + 2)
          .map(node => node.innerText.slice(0, 64));
        return {
          title: document.title, headings: all('h1').filter(visible).map(node => node.innerText),
          duplicates: ids.filter((id,i) => ids.indexOf(id) !== i),
          overflow: document.documentElement.scrollWidth - innerWidth,
          images: all('img').filter(node => node.loading !== 'lazy' && node.currentSrc && !node.naturalWidth)
            .map(node => node.getAttribute('src')),
          smallNav: all('header nav a').filter(visible)
            .filter(node => bounds(node).height < 24 || bounds(node).width < 24).map(node => node.innerText),
          clipped
        };
      });
      report.pages.push({ path, width, ...info });
      if (!info.title || info.headings.length !== 1 || info.duplicates.length || info.overflow > 0 || info.images.length ||
          info.smallNav.length || info.clipped.length ||
          (!path.startsWith('/blog/') && info.headings.some(title => title.trim().endsWith('.'))))
        annotate(JSON.stringify(info));
      if (featured.has(path) || info.overflow || info.clipped.length) {
        const slug = path.split('/').filter(Boolean).join('-') || 'home';
        await page.screenshot({ path: join(output, slug + '-' + width + '.jpg'), quality: 82, animations: 'disabled' });
      }
    }
    checkpoint();
    await context.close();
  }
  t.diagnostic(paths.length + ' routes, ' + report.pages.length + ' page layouts');
  assert.deepEqual(report.problems, []);
});
