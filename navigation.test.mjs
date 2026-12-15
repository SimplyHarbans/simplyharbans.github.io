import test from 'node:test';
import assert from 'node:assert/strict';
import {globSync, readFileSync, statSync} from 'node:fs';

const site = new URL('https://simplyharbans.github.io/');
const read = file => readFileSync(file, 'utf8');
const published = pattern => globSync(pattern, {exclude: [
  '**/node_modules/**', 'test-results/**', 'acceptance/**', 'studio-workspace/source/**'
]});
const pages = published('**/index.html').map(file => {
  const html = read(file);
  const base = new URL(html.match(/<base href="([^"]+)"/)?.[1] ?? '', new URL(file.replace(/index\.html$/, ''), site));
  return {file, html, base};
});
const links = markup => Array.from(markup.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g), m => m[1]);
const demos = ['workspace/#/demo', 'port-call/', 'banking/'];

test('the shared masthead links directly to portfolio sections, music and all three demos', () => {
  const destinations = ['', '#sound', 'ai-engineering/', '#work', 'blog/', 'field-guide/', 'cv/', '#demos', ...demos];
  for (const {file, html, base} of pages) {
    if (!html.includes('profile.css')) continue;
    const header = html.match(/<header class="site-head">([\s\S]*?)<\/header>/)?.[1];
    assert.ok(header, file);
    const targets = links(header).map(link => new URL(link, base).href);
    for (const path of destinations) {
      assert.ok(targets.includes(new URL(path, site).href), file + ' → ' + path);
    }
    assert.match(header, /class="arc-link"[^>]+#sound/);
  }
});

test('case studies and the online CV point readers to relevant public exercises', () => {
  const exercises = {
    'wallenius-wilhelmsen': '../../ai-engineering/#walkthrough',
    'wideroe-norwegian': '#identity-check',
    'storebrand-spp': '#migration-plan',
    'jpmorgan-chase': '../../banking/',
    'products-and-earlier-work': '../../port-call/',
    'freelance-products': '../../workspace/#/demo'
  };
  for (const [name, href] of Object.entries(exercises)) {
    const related = read('work/' + name + '/index.html').split('Related public work</h2>')[1];
    assert.equal(links(related)[0], href, name);
  }
  const evidence = read('cv/index.html').match(/<nav aria-label="CV evidence">([\s\S]*?)<\/nav>/)[1];
  for (const href of demos) assert.ok(links(evidence).includes('../' + href), href);
});

// connections.test.mjs checks normal HTML anchors and topic IDs. Only the
// guest workspace uses hash-based page routes instead of document fragments.
const guestRoutes = new Set(['/demo', '/requests', '/calendar', '/guide', '/new']);
function checkRoute(url) {
  assert.equal(url.pathname, '/workspace/', url.href);
  assert.ok(guestRoutes.has(url.hash.slice(1)), url.href);
}
test('published links use valid guest workspace routes', () => {
  for (const {html, base} of pages) {
    for (const href of links(html)) {
      const url = new URL(href, base);
      if (url.origin === site.origin && url.hash.startsWith('#/')) checkRoute(url);
    }
  }
});

test('README links resolve to local sources, published pages and named sections', () => {
  for (const [, href] of read('README.md').matchAll(/\]\(([^)]+)\)/g)) {
    const url = new URL(href, site);
    if (url.origin !== site.origin) continue;
    let file = decodeURIComponent(url.pathname.slice(1)) || '.';
    const stat = statSync(file, {throwIfNoEntry: false});
    assert.ok(stat, href);
    if (stat.isDirectory()) {
      file += (file.endsWith('/') ? '' : '/') + (href.startsWith(site.href) ? 'index.html' : 'README.md');
    }
    assert.ok(statSync(file).isFile(), href);
    if (!url.hash) continue;
    if (url.hash.startsWith('#/')) {
      checkRoute(url);
      continue;
    }
    const id = decodeURIComponent(url.hash.slice(1));
    if (file.endsWith('.md')) {
      const headings = [...read(file).matchAll(/^#+ (.+)$/gm)];
      assert.ok(headings.some(([, title]) => title.toLowerCase().replaceAll(' ', '-') === id), href);
    } else {
      assert.ok(read(file).includes('id="' + id + '"'), href);
    }
  }
});

test('published stylesheets resolve local images, fonts and imported styles', () => {
  for (const file of published('**/*.css')) {
    for (const [, raw] of read(file).matchAll(/url\(\s*["']?([^"'()]+?)["']?\s*\)/g)) {
      const url = new URL(raw, new URL(file, site));
      if (url.origin !== site.origin || raw.startsWith('#')) continue;
      assert.ok(statSync(decodeURIComponent(url.pathname.slice(1)), {throwIfNoEntry: false})?.isFile(), file + ' → ' + raw);
    }
  }
});
