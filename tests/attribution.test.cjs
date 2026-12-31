const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const firstKey = 'tcx_attribution_first_v1';
const latestKey = 'tcx_attribution_latest_v1';
const now = Date.parse('2026-10-25T16:00:00Z');
const windowMs = 30 * 86400000;
const signup = 'https://app.tradecovex.com/signup';
function script() {
  if (fs.existsSync(path.join(root, 'attr.js'))) return fs.readFileSync(path.join(root, 'attr.js'), 'utf8');
  // Exercise the old capture code too, so RED failures demonstrate the actual gaps.
  return fs.readFileSync(path.join(root, 'index.html'), 'utf8')
    .match(/<script>\s*(\(function \(\) \{\s*var KEYS = \['utm_source'[\s\S]*?\}\)\(\);)\s*<\/script>/)[1];
}
function anchor(href) {
  return {
    nodeType: 1, href,
    matches: () => true,
    closest() { return this; },
    querySelectorAll: () => [],
    getAttribute() { return this.href; },
    setAttribute(_, value) { this.href = value; },
  };
}
function visit({ url = 'https://tradecovex.com/guides/copier', ref = '', storage = new Map(),
  hrefs = [signup], blocked = false, at = now } = {}) {
  const links = hrefs.map(anchor);
  const events = {};
  let observer;
  const localStorage = {
    getItem(key) { if (blocked) throw Error('blocked'); return storage.get(key) ?? null; },
    setItem(key, value) { if (blocked) throw Error('blocked'); storage.set(key, value); },
    removeItem(key) { if (blocked) throw Error('blocked'); storage.delete(key); },
  };
  const document = {
    referrer: ref, documentElement: {},
    querySelectorAll(selector) {
      return selector.includes('app.tradecovex.com/signup')
        ? links.filter(link => link.href.includes('app.tradecovex.com/signup')) : links;
    },
    addEventListener(name, callback) { events[name] = callback; },
  };
  const window = { location: new URL(url) };
  class Clock extends Date { static now() { return at; } }
  class MutationObserver {
    constructor(callback) { observer = callback; }
    observe() {}
  }
  vm.runInNewContext(script(), { document, window, localStorage, Date: Clock,
    URL, URLSearchParams, MutationObserver }, { filename: path.join(root, 'attr.js') });
  return { links, window, storage, events,
    mutate(records) { if (observer) observer(records); },
    params(index = 0) { return new URL(links[index].href).searchParams; },
  };
}

test('Google deep landing forwards both touches and the landing path', () => {
  const v = visit({ ref: 'https://www.google.com/search?q=copier' });
  assert.equal(v.params().get('referrer'), 'google.com');
  assert.equal(v.params().get('first_referrer'), 'google.com');
  assert.equal(v.params().get('first_lp'), '/guides/copier');
  assert.equal(v.params().get('utm_at'), String(now));
});
test('internal navigation keeps the original touch and landing path', () => {
  const original = visit({ ref: 'https://www.google.com/' });
  const next = visit({ storage: original.storage, ref: 'https://tradecovex.com/guides/copier',
    url: 'https://tradecovex.com/', at: now + 1000 });
  assert.equal(next.params().get('first_lp'), '/guides/copier');
  assert.equal(next.params().get('lp'), '/guides/copier');
  assert.equal(next.params().get('first_utm_at'), String(now));
});
test('a later campaign changes latest touch without replacing first touch', () => {
  const original = visit({ ref: 'https://google.com/' });
  const next = visit({ storage: original.storage, url: 'https://tradecovex.com/?utm_source=youtube&utm_medium=video&utm_campaign=shortlink', at: now + 1000 });
  assert.equal(next.params().get('first_referrer'), 'google.com');
  assert.equal(next.params().get('first_lp'), '/guides/copier');
  assert.equal(next.params().get('utm_source'), 'youtube');
});
test('pricing tier, fragment and deliberately tagged links survive', () => {
  const explicit = signup + '?utm_campaign=deliberate&tier=elite#form';
  const v = visit({ url: 'https://tradecovex.com/?utm_source=test', hrefs: [signup + '?tier=pro#form', explicit] });
  assert.equal(v.params().get('tier'), 'pro');
  assert.equal(new URL(v.links[0].href).hash, '#form');
  assert.equal(v.params(1).get('utm_campaign'), 'deliberate');
  assert.equal(v.params(1).get('tier'), 'elite');
  assert.equal(new URL(v.links[1].href).hash, '#form');
  assert.equal(new URL(v.window.tcxSignupUrl(signup + '?tier=free')).searchParams.get('tier'), 'free');
});
test('login links receive attribution too', () => {
  const v = visit({ ref: 'https://google.com/', hrefs: ['https://app.tradecovex.com/login?tier=starter'] });
  assert.equal(v.params().get('first_referrer'), 'google.com');
  assert.equal(v.params().get('tier'), 'starter');
});
test('new links and links inside newly inserted containers are decorated', () => {
  const v = visit({ ref: 'https://google.com/', hrefs: [] });
  const link = anchor(signup + '?tier=elite');
  v.mutate([{ type: 'childList', addedNodes: [{ nodeType: 1, matches: () => false, querySelectorAll: () => [link] }] }]);
  assert.equal(new URL(link.href).searchParams.get('first_referrer'), 'google.com');
  const direct = anchor('https://app.tradecovex.com/login');
  v.mutate([{ type: 'childList', addedNodes: [direct] }]);
  assert.equal(new URL(direct.href).searchParams.get('first_referrer'), 'google.com');
});
test('href changes are decorated and repeating a mutation is idempotent', () => {
  const v = visit({ ref: 'https://google.com/' });
  v.links[0].href = signup + '?tier=starter';
  v.mutate([{ type: 'attributes', target: v.links[0] }]);
  assert.equal(v.params().get('referrer'), 'google.com');
  const decorated = v.links[0].href;
  v.mutate([{ type: 'attributes', target: v.links[0] }]);
  assert.equal(v.links[0].href, decorated);
});
test('immediate clicks and middle clicks decorate before navigation', () => {
  const v = visit({ ref: 'https://google.com/', hrefs: [] });
  for (const event of ['click', 'auxclick']) {
    const link = anchor(signup);
    if (v.events[event]) v.events[event]({ target: link });
    assert.equal(new URL(link.href).searchParams.get('referrer'), 'google.com');
  }
});
test('lookalike domains and unrelated app routes are never decorated', () => {
  const hrefs = ['https://app.tradecovex.com/signup-other',
    'https://app.tradecovex.com/signup.evil', 'https://app.tradecovex.com.evil/signup',
    'https://evil.test/?next=app.tradecovex.com/signup', 'https://app.tradecovex.com/settings'];
  const v = visit({ ref: 'https://google.com/', hrefs });
  assert.deepEqual(v.links.map(x => x.href), hrefs);
});
test('blocked storage still forwards the current visit', () => {
  const v = visit({ ref: 'https://google.com/', blocked: true });
  assert.equal(v.params().get('first_referrer'), 'google.com');
});
test('direct and self-referring visits do not invent a source', () => {
  for (const ref of ['', 'https://tradecovex.com/', 'https://app.tradecovex.com/login', 'not a URL']) {
    const v = visit({ ref });
    assert.equal(v.params().has('referrer'), false);
    assert.equal(v.params().has('utm_at'), false);
  }
});
test('expired, future and malformed stored touches are discarded', () => {
  for (const raw of ['{', 'null', JSON.stringify({ at: now - windowMs, utm_source: 'old' }),
    JSON.stringify({ at: now + 1, utm_source: 'future' }), JSON.stringify({ at: 'bad', utm_source: 'bad' })]) {
    const storage = new Map([[firstKey, raw], [latestKey, raw]]);
    assert.equal(visit({ storage }).params().has('utm_source'), false);
  }
});
test('legacy UTM storage remains latest-only', () => {
  const storage = new Map([['utm_timestamp', String(now - 1000)], ['utm_source', 'legacy']]);
  const v = visit({ storage });
  assert.equal(v.params().get('utm_source'), 'legacy');
  assert.equal(v.params().has('first_utm_source'), false);
});
test('blank tags are ignored and values are trimmed and bounded', () => {
  const v = visit({ url: 'https://tradecovex.com/?utm_source=%20%20&utm_campaign=' + 'a'.repeat(300) });
  assert.equal(v.params().has('utm_source'), false);
  assert.equal(v.params().get('utm_campaign').length, 256);
});
test('every Clarity page loads shared capture exactly once', () => {
  function pages(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
      entry.isDirectory() && !entry.name.startsWith('.') ? pages(path.join(dir, entry.name)) :
        entry.isFile() && entry.name.endsWith('.html') ? [path.join(dir, entry.name)] : []);
  }
  const tracked = pages(root).filter(file => fs.readFileSync(file, 'utf8').includes('clarity.ms/tag'));
  assert.equal(tracked.length, 77);
  for (const file of tracked) {
    const html = fs.readFileSync(file, 'utf8');
    assert.equal((html.match(/<script src="\/attr\.js" defer><\/script>/g) || []).length, 1, file);
    assert.equal(html.includes("var FIRST_KEY = 'tcx_attribution_first_v1'"), false, file);
  }
});
test('six short links have tagged temporary redirects and no conflicting /nt rewrite', () => {
  const file = path.join(root, '_redirects');
  const rules = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split(/\r?\n/)
    .filter(line => line.trim() && !line.startsWith('#')).map(line => line.trim().split(/\s+/)) : [];
  for (const short of ['/yt', '/nt', '/ig', '/discord', '/x', '/li']) {
    const matches = rules.filter(rule => rule[0] === short);
    assert.equal(matches.length, 1, short);
    assert.equal(matches[0][2], '302');
    const to = new URL(matches[0][1], 'https://tradecovex.com');
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) assert.ok(to.searchParams.get(key), key);
    assert.equal(matches[0].length, 3, 'no query matching restrictions');
  }
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8'), /from = "\/nt"/);
});

test('analytics referrer never overwrites an affiliate code', () => {
  const code = 'tcx_0123456789abcdef';
  const v = visit({ ref: 'https://google.com/', hrefs: [signup + '?ref=' + code + '&tier=pro'] });
  assert.equal(v.params().get('ref'), code);
  assert.equal(v.params().get('referrer'), 'google.com');
  assert.equal(v.params().get('first_referrer'), 'google.com');
});

test('live short-link handler keeps incoming query parameters with channel tags', async () => {
  const { pathToFileURL } = require('node:url');
  const { default: redirect, config } = await import(pathToFileURL(path.join(root, 'netlify/edge-functions/shortlink.js')).href);
  const cases = {
    '/yt': ['youtube', 'video'],
    '/nt': ['ninjatrader', 'referral'],
    '/ig': ['instagram', 'social'],
    '/discord': ['discord', 'community'],
    '/x': ['x', 'social'],
    '/li': ['linkedin', 'social'],
  };
  assert.deepEqual(config.path, Object.keys(cases));
  assert.deepEqual(config.method, ['GET'], 'Netlify rejects HEAD in edge manifests');
  for (const [short, [source, medium]] of Object.entries(cases)) {
    const response = await redirect(new Request('https://tradecovex.com' + short +
      '?probe=abc&ref=tcx_0123456789abcdef&utm_source=wrong'));
    assert.equal(response.status, 302, short);
    const to = new URL(response.headers.get('location'));
    assert.equal(to.origin + to.pathname, 'https://tradecovex.com/');
    assert.equal(to.searchParams.get('probe'), 'abc');
    assert.equal(to.searchParams.get('ref'), 'tcx_0123456789abcdef');
    assert.equal(to.searchParams.get('utm_source'), source);
    assert.equal(to.searchParams.get('utm_medium'), medium);
    assert.equal(to.searchParams.get('utm_campaign'), 'shortlink');
  }
});


test('source-less landing context survives navigation and dynamic signup links', () => {
  const first = visit();
  const next = visit({ storage: first.storage, url: 'https://tradecovex.com/pricing', at: now + 1000 });
  assert.equal(next.params().get('entry_lp'), '/guides/copier');
  assert.equal(next.params().get('entry_at'), String(now));
  assert.equal(next.params().get('utm_source'), null);
});
test('blocked storage still forwards current source-less landing context', () => {
  const v = visit({blocked:true});
  assert.equal(v.params().get('entry_lp'), '/guides/copier');
});

test('deliberately tagged signup links also retain the first landing context', () => {
  const v = visit({ hrefs: [signup + '?utm_source=partner&tier=elite'] });
  assert.equal(v.params().get('entry_lp'), '/guides/copier');
  assert.equal(v.params().get('utm_source'), 'partner');
  assert.equal(v.params().get('tier'), 'elite');
});

test('a visit from our own email leaves every saved source alone, even with other tags', () => {
  const original = visit({ url: 'https://tradecovex.com/guides/copier?utm_source=youtube', at: now });
  const before = JSON.stringify([...original.storage]);
  const email = 'https://tradecovex.com/demo?tcx_email=welcome&tcx_button=watch_demo';
  for (const [url, ref] of [[email, 'https://mail.google.com/'], [email, 'https://www.google.com/'], [email + '&utm_source=wrong', '']]) {
    const v = visit({ url, ref, storage: original.storage, at: now + 1000 });
    assert.equal(JSON.stringify([...v.storage]), before);
    assert.equal(v.params().get('utm_source'), 'youtube');
    assert.equal(v.params().get('first_lp'), '/guides/copier');
    assert.equal(v.params().has('tcx_email'), false);
  }
});
test('an email visit in a new browser saves nothing', () => {
  const v = visit({ url: 'https://tradecovex.com/?tcx_email=welcome', ref: 'https://mail.google.com/' });
  assert.equal(v.storage.size, 0);
  assert.equal(v.params().has('referrer'), false);
});
test('mailboxes are not a traffic source, but campaign tags and other sites still are', () => {
  for (const host of ['mail.google.com', 'outlook.live.com', 'outlook.office.com', 'outlook.office365.com', 'mail.yahoo.com',
    'webmail.bell.net', 'nam12.safelinks.protection.outlook.com']) {
    assert.equal(visit({ ref: 'https://' + host + '/' }).params().has('referrer'), false, host);
  }
  assert.equal(visit({ ref: 'android-app://com.google.android.gm/' }).params().has('referrer'), false);
  for (const host of ['google.com', 'mailchimp.com', 'outlookindia.com', 'ninjatraderecosystem.com']) {
    assert.equal(visit({ ref: 'https://' + host + '/' }).params().get('referrer'), host);
  }
  const tagged = visit({ url: 'https://tradecovex.com/?utm_source=newsletter', ref: 'https://mail.google.com/' });
  assert.equal(tagged.params().get('utm_source'), 'newsletter');
  assert.equal(tagged.params().has('referrer'), false);
});

function press(node, { url, type = 'click', button = 0 } = {}) {
  const v = visit({ url, ref: 'https://google.com/', hrefs: [] });
  const sent = [];
  v.window.gtag = (...args) => sent.push(args);
  v.window.clarity = (...args) => sent.push(args);
  v.events[type]({ type, button, target: node });
  return JSON.parse(JSON.stringify(sent));
}
function control({ href = null, name = null, inside = [] }) {
  const node = anchor(href);
  node.getAttribute = key => key === 'data-tcx-click' ? name : key === 'href' ? node.href : null;
  node.closest = selector => selector === 'a[href]' ? (href ? node : null) :
    selector.includes('data-tcx-click') || selector.split(',').some(s => inside.includes(s)) ? node : null;
  return node;
}
test('button clicks send one fixed event with the button and where it was', () => {
  const cases = [
    [{ href: '/demo.html', inside: ['nav.nav'] }, { button: 'watch_demo', position: 'top_menu' }],
    [{ href: 'https://tradecovex.com/demo', inside: ['.hero'] }, { button: 'watch_demo', position: 'hero' }],
    [{ href: signup + '?tier=pro', inside: ['.pricing-cta'] }, { plan: 'pro', button: 'start_signup', position: 'pricing_card' }],
    [{ href: signup + '?tier=someone@example.com' }, { button: 'start_signup', position: 'page' }],
    [{ href: 'https://app.tradecovex.com/login', inside: ['footer'] }, { button: 'sign_in', position: 'footer' }],
    [{ href: '/#pricing', inside: ['.mobile-menu'] }, { button: 'see_pricing', position: 'mobile_menu' }],
    [{ href: '/download', inside: ['.hero'] }, { button: 'download_page', position: 'hero' }],
    [{ href: 'https://tradecovex.com/download.html', inside: ['footer'] }, { button: 'download_page', position: 'footer' }],
    [{ href: 'https://files.test/app.exe', name: 'download_file', inside: ['.download-steps'] }, { button: 'download_file', position: 'download_page' }],
    [{ name: 'watch_demo', inside: ['.sticky-cta'] }, { button: 'watch_demo', position: 'sticky_bar' }],
  ];
  for (const [node, data] of cases) {
    assert.deepEqual(press(control(node)), [['event', 'site_button_clicked', data], ['event', 'site_button_clicked']]);
  }
});
test('other links, right clicks and preview copies send nothing', () => {
  assert.deepEqual(press(control({ href: 'https://evil.test/demo.html' })), []);
  assert.deepEqual(press(control({ href: '/guides' })), []);
  assert.deepEqual(press(control({ href: 'mailto:support@tradecovex.com' })), []);
  assert.deepEqual(press(control({ href: '/demo.html' }), { type: 'auxclick', button: 2 }), []);
  assert.deepEqual(press(control({ href: '/demo.html' }), { url: 'http://localhost:8082/' }), []);
  assert.equal(press(control({ href: '/demo.html' }), { type: 'auxclick', button: 1 }).length, 2);
});
test('the demo names every tour stop once', () => {
  const html = fs.readFileSync(path.join(root, 'demo.html'), 'utf8');
  const names = JSON.parse(html.match(/var STOP_NAMES = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
  assert.equal(names.length, (html.match(/step:'Stop \d+ of \d+/g) || []).length);
  assert.equal(new Set(names).size, names.length);
});
