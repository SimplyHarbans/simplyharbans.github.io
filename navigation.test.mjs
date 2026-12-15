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

test('a broken link at any depth offers working recovery links without redirecting', () => {
  const html = read('404.html');
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.doesNotMatch(html, /<script|http-equiv=["']refresh/i);
  const actions = links(html);
  for (const href of ['/', '/#overview', '/#demos', '/cv/']) assert.ok(actions.includes(href), href);
  assert.ok(actions.some(href => href.startsWith('mailto:')));
  for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (href.startsWith('mailto:')) continue;
    assert.match(href, /^\/(?!\/)/);
    const url = new URL(href, new URL('old/page/missing', site));
    const file = url.pathname.slice(1) + (url.pathname.endsWith('/') ? 'index.html' : '');
    assert.ok(statSync(file).isFile(), href);
    if (url.hash) assert.ok(read(file).includes('id="' + url.hash.slice(1) + '"'), href);
  }
});

test('demo previews describe fictional work and share the canonical page without session state', () => {
  for (const path of ['workspace/', 'port-call/', 'banking/']) {
    const html = read(path + 'index.html');
    const url = new URL(path, site).href;
    const tags = [...html.matchAll(/<meta property="og:([^"]+)" content="([^"]+)">/g)];
    const values = Object.fromEntries(tags.map(([, key, value]) => [key, value]));
    assert.equal(tags.length, Object.keys(values).length, path + ' duplicate preview tags');
    assert.equal(values.url, url);
    assert.equal(values.type, 'website');
    assert.equal(values.title, html.match(/<title>([^<]+)<\/title>/)[1]);
    assert.equal(values.description, html.match(/<meta name="description" content="([^"]+)">/)[1]);
    assert.match(values.description, /fictional|synthetic/i);
    assert.equal(values.image, new URL('assets/branding/harbans-grewal.jpg', site).href);
    assert.ok(values['image:alt']);
  }
});

test('the sitemap lists only public landing pages, articles and cases, once in canonical order', () => {
  const sitemap = read('sitemap.xml');
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  const expected = ['', 'ai-engineering/', 'banking/', 'blog/', 'cv/', 'field-guide/', 'lab/',
    'port-call/', 'studio-ai/', 'timbre/', 'workspace/'];
  for (const {file} of pages) {
    if (/^(blog|work)\/[^/]+\/index\.html$/.test(file)) expected.push(file.replace(/index\.html$/, ''));
  }
  assert.deepEqual(urls, expected.map(path => new URL(path, site).href).sort());
  for (const url of urls) {
    const html = read(new URL(url).pathname.slice(1) + 'index.html');
    const canonical = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)];
    assert.deepEqual(canonical.map(m => m[1]), [url]);
  }
});

test('Logistics is the entrance and Cargo Planner is the product on the original route', () => {
  for (const {file, html} of pages) {
    assert.doesNotMatch(html, /\bPort Call\b/, file);
    if (html.includes('class="demo-links"'))
      assert.match(html, /port-call\/" aria-label="Logistics demo · Cargo Planner"[^>]*>Logistics</, file);
  }
  assert.match(read('port-call/index.html'), /<h1>Cargo Planner<\/h1>/);
  for (const file of ['content/cv.md','README.md','workspace/app.mjs']) assert.doesNotMatch(read(file),/Port Call/);
});

test('an interviewer can reach the implementation and its actual tests for each live project', () => {
  const home = read('index.html');
  const demos = home.split('class="demo-grid"')[1].split('</section>')[0];
  for (const [name, code, spec] of [
    ['studio','workspace/billing.mjs','workspace/billing.test.mjs'],
    ['logistics','port-call/dispatch.mjs','dispatch.test.mjs'],
    ['banking','banking/engine.mjs','banking.test.mjs']]) {
    const card = demos.split('id="' + name + '"')[1].split('</article>')[0];
    for(const file of [code,spec]) assert.ok(links(card).includes('https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/'+file));
  }
  for (const {html,file} of pages) {
    for (const href of links(html)) {
      const target = new URL(href,site);
      const m = target.pathname.match(/^\/SimplyHarbans\/simplyharbans\.github\.io\/(tree|blob)\/main\/(.*)$/);
      if(target.hostname!=='github.com'||!m)continue;
      const stat=statSync(decodeURIComponent(m[2]),{throwIfNoEntry:false});
      assert.ok(m[1]==='blob'?stat?.isFile():stat?.isDirectory(), file+' → '+href);
    }
  }
});
