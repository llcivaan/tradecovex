(function () {
  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign'];
  var ALL = KEYS.concat(['ref', 'lp']);
  var WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
  var FIRST_KEY = 'tcx_attribution_first_v1';
  var LATEST_KEY = 'tcx_attribution_latest_v1';
  var now = Date.now();
  var params = new URLSearchParams(window.location.search);
  // Links in our own emails carry tcx_email. They go to people we already know, so such a visit never changes the saved source.
  var emailVisit = params.has('tcx_email');

  // Keep source-less landing context separate from attributable touches.
  var entry = { at: now, lp: (window.location.pathname || '/').slice(0, 256) };
  try {
    var savedEntry = JSON.parse(localStorage.getItem('tcx_entry_v1'));
    if (savedEntry && Number.isFinite(savedEntry.at) && savedEntry.at <= now &&
        now - savedEntry.at < WINDOW_MS && typeof savedEntry.lp === 'string' && savedEntry.lp.startsWith('/')) entry = savedEntry;
    if (entry === savedEntry || !emailVisit) localStorage.setItem('tcx_entry_v1', JSON.stringify(entry));
  } catch (_) {}

  // Opening a link from a mailbox says nothing about where the person found us.
  var WEBMAIL = /^(mail|webmail|email)\.|^outlook\.(com|live\.com|office\.com|office365\.com|cloud\.microsoft)$|\.safelinks\.protection\.outlook\.com$|^(com\.google\.android\.gm|com\.microsoft\.office\.outlook)$/;

  // Our own hostnames are not a traffic source.
  function externalRef() {
    try {
      if (!document.referrer) return null;
      var host = new URL(document.referrer).hostname.replace(/^www\./, '').toLowerCase();
      if (!host || /(^|\.)tradecovex\.com$/.test(host) || WEBMAIL.test(host)) return null;
      return host.slice(0, 256);
    } catch (_) { return null; }
  }

  function valid(record) {
    if (!record || !Number.isFinite(record.at) ||
        record.at > now || now - record.at >= WINDOW_MS) return null;
    var clean = { at: record.at };
    ALL.forEach(function (key) {
      if (typeof record[key] === 'string' && record[key].trim()) {
        clean[key] = record[key].trim().slice(0, 256);
      }
    });
    // A touch counts when it carries a tag OR a real referring site.
    return (KEYS.some(function (key) { return clean[key]; }) || clean.ref) ? clean : null;
  }
  function read(key) {
    try { return valid(JSON.parse(localStorage.getItem(key))); }
    catch (_) { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }

  var fresh = { at: now };
  KEYS.forEach(function (key) {
    var value = params.get(key);
    if (value && value.trim()) fresh[key] = value.trim().slice(0, 256);
  });
  var ref = externalRef();
  if (ref) fresh.ref = ref;
  fresh.lp = (window.location.pathname || '/').slice(0, 256);
  fresh = emailVisit ? null : valid(fresh);
  var first = read(FIRST_KEY);
  var latest = read(LATEST_KEY);

  // Legacy tags identify a latest touch, not a verified first touch.
  if (!latest) {
    try {
      var legacy = { at: Number(localStorage.getItem('utm_timestamp')) };
      KEYS.forEach(function (key) { legacy[key] = localStorage.getItem(key); });
      latest = valid(legacy);
    } catch (_) {}
  }
  if (fresh) {
    if (!first) first = fresh;
    latest = fresh;
    write(FIRST_KEY, first);
    write(LATEST_KEY, latest);
    try {
      KEYS.forEach(function (key) {
        if (latest[key]) localStorage.setItem(key, latest[key]);
        else localStorage.removeItem(key);
      });
      localStorage.setItem('utm_timestamp', String(latest.at));
    } catch (_) {}
  }

  function withUTM(base) {
    var url = new URL(base, window.location.href);
    url.searchParams.set('entry_lp', entry.lp.split(/[?#]/)[0].slice(0, 256));
    url.searchParams.set('entry_at', String(entry.at));
    // Preserve tags deliberately placed on a specific signup link.
    if (KEYS.some(function (key) { return url.searchParams.get(key); })) {
      return url.toString();
    }
    var current = Date.now();
    [ [latest, ''], [first, 'first_'] ].forEach(function (entry) {
      var touch = entry[0], prefix = entry[1];
      if (!touch || current < touch.at || current - touch.at >= WINDOW_MS) return;
      ALL.forEach(function (key) {
        // Keep ref reserved for affiliate codes; the app also accepts older traffic links.
        var param = key === 'ref' ? 'referrer' : key;
        if (touch[key]) url.searchParams.set(prefix + param, touch[key]);
      });
      url.searchParams.set(prefix + 'utm_at', String(touch.at));
    });
    return url.toString();
  }
  function decorate(link) {
    var base = link.getAttribute('href');
    if (!base) return;
    try {
      var url = new URL(base, window.location.href);
      if (url.origin !== 'https://app.tradecovex.com' ||
          !/^\/(signup|login)\/?$/.test(url.pathname)) return;
      var decorated = withUTM(base);
      if (decorated !== base) link.setAttribute('href', decorated);
    } catch (_) {}
  }
  function decorateLinks(root) {
    if (root.nodeType === 1 && root.matches('a[href]')) decorate(root);
    if (root.querySelectorAll) root.querySelectorAll('a[href]').forEach(decorate);
  }
  decorateLinks(document);
  // Pricing/widgets can insert links or change their destinations after page load.
  new MutationObserver(function (changes) {
    changes.forEach(function (change) {
      if (change.type === 'attributes') decorate(change.target);
      else change.addedNodes.forEach(decorateLinks);
    });
  }).observe(document.documentElement, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['href']
  });
  // Site events for Google Analytics and Clarity. Fixed names only: never a user ID, an email address or anything typed.
  function track(name, data) {
    if (!/^(www\.)?tradecovex\.com$/.test(window.location.hostname)) return; // no localhost or preview data
    try { if (window.gtag) window.gtag('event', name, data || {}); } catch (_) {}
    try { if (window.clarity) window.clarity('event', name); } catch (_) {}
  }
  window.tcxTrack = track;
  var PLACES = [['.download-steps', 'download_page'], ['#final-card', 'demo_end'], ['#tcx-widget', 'chat'], ['.tcx-launch', 'top_notice'], ['.mobile-menu,.nav-mobile-menu', 'mobile_menu'],
    ['nav.nav', 'top_menu'], ['footer', 'footer'], ['.sticky-cta', 'sticky_bar'], ['.hero', 'hero'],
    ['.free-tier-banner', 'free_plan'], ['.pricing-cta', 'pricing_card'], ['.cta-final,.cta-banner', 'page_end']];
  var PLANS = ['free', 'starter', 'pro', 'elite'];
  function trackClick(event) {
    if (event.type === 'auxclick' && event.button !== 1) return; // a right click opens nothing
    var node = event.target && event.target.closest ? event.target.closest('a[href],[data-tcx-click]') : null;
    if (!node) return;
    try {
      var button = node.getAttribute('data-tcx-click'), data = {};
      if (!button) {
        var url = new URL(node.getAttribute('href'), window.location.href);
        var ours = /^(www\.)?tradecovex\.com$/.test(url.hostname);
        if (url.hostname === 'app.tradecovex.com' && /^\/signup\/?$/.test(url.pathname)) button = 'start_signup';
        else if (url.hostname === 'app.tradecovex.com' && /^\/login\/?$/.test(url.pathname)) button = 'sign_in';
        else if (ours && /^\/demo(\.html)?\/?$/.test(url.pathname)) button = 'watch_demo';
        else if (ours && /^\/download(\.html)?\/?$/.test(url.pathname)) button = 'download_page';
        else if (ours && url.hash === '#pricing') button = 'see_pricing';
        else return;
        var plan = url.searchParams.get('tier');
        if (PLANS.indexOf(plan) !== -1) data.plan = plan;
      }
      data.button = button;
      data.position = 'page';
      PLACES.some(function (place) { if (node.closest(place[0])) { data.position = place[1]; return true; } return false; });
      track('site_button_clicked', data);
    } catch (_) {}
  }
  // Cover a link inserted and clicked before the observer's next microtask.
  function decorateClick(event) {
    var target = event.target;
    var link = target && target.closest ? target.closest('a[href]') : null;
    if (link) decorate(link);
    trackClick(event);
  }
  document.addEventListener('click', decorateClick, true);
  document.addEventListener('auxclick', decorateClick, true);
  window.tcxSignupUrl = function (base) {
    return withUTM(base || 'https://app.tradecovex.com/signup');
  };
})();
