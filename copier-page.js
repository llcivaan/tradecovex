/* Tradecovex Copier on the website, used in two places:
     1. the homepage rotation   (orbit-carousel.html, card B)
     2. the interactive demo    (demo.html, Copier page)
   The copier itself is /tradecovex-copier-demo.html, shown in a frame. To
   change its look or its accounts, replace that file. Nothing here draws it.
   Every name and account in it is made up.

   Usage:  var cp = TcxCopier.mount(element, { onLive:fn, onReady:fn });
           cp.setLive(true|false);   cp.play();   cp.close();
           cp.rect('.css-selector');  where a part of the copier is on this page
           cp.scale(0.8);             shows the whole copier smaller (1 = full size)
           TcxCopier.mark(brand, letters);  a brand logo, used on other demo pages */
(function () {
  'use strict';

  /* Logos live in /assets/logos/, named after the brand in lower case with no
     spaces. To add one, drop the file there and list it here. A brand that is
     not listed, or whose file is missing, shows its letters instead.
     LIGHT = logos with dark parts, which get a light tile so they stay visible. */
  var LOGOS = {
    tradovate: 'png', ninjatrader: 'png', apextraderfunding: 'png', myfundedfutures: 'png',
    tradeify: 'png', topstep: 'png', bulenox: 'png', takeprofittrader: 'svg'
  };
  var LIGHT = { apextraderfunding: 1, takeprofittrader: 1 };

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function mark(brand, letters) {
    var k = String(brand).toLowerCase().replace(/[^a-z0-9]/g, ''), l = esc(letters || String(brand).charAt(0));
    if (!LOGOS[k]) return l;
    return '<img class="tcxb' + (LIGHT[k] ? ' light' : '') + '" src="/assets/logos/' + k + '.' + LOGOS[k] + '" alt="" data-l="' + l + '" onerror="this.replaceWith(this.dataset.l)">';
  }

  function mount(el, opts) {
    opts = opts || {};
    var f = document.createElement('iframe'), doc = null, live = true, want = null, s = 1, full = 0;
    f.title = 'Tradecovex Trade Copier demo';
    f.style.cssText = 'display:block;border:0;width:100%;height:1400px;transform-origin:0 0;background:#07101f';

    function find(q) { return doc && doc.querySelector(q); }
    function button(words) {
      var all = doc ? doc.querySelectorAll('.demo-bar button,.cp-right button') : [];
      for (var i = 0; i < all.length; i++) if (all[i].textContent.indexOf(words) === 0) return all[i];
      return null;
    }
    function press(words) { var b = button(words); if (b && !b.disabled) b.click(); }
    // the frame is as tall as the copier, so the page scrolls and the frame doesn't
    function size() {
      if (!doc || opts.fixed) return;
      var h = Math.ceil(doc.getElementById('root').getBoundingClientRect().height);
      if (!h) return;
      if (h !== full) { full = h; f.style.height = h + 'px'; }
      el.style.height = Math.ceil(h * s) + 'px';
    }
    function read() {
      var pill = find('.cp-pill');
      if (!pill) return;
      var now = pill.textContent.trim() === 'Copying is live';
      if (now !== live) { live = now; if (opts.onLive) opts.onLive(live); }
    }
    function setLive(v) {
      if (!find('.cp-pill')) { want = v; return; }
      if (live !== !!v) press(v ? 'Start copying' : 'Stop copying');
    }
    function start() {
      try { doc = f.contentDocument; } catch (e) { doc = null; }
      if (!find('.cp-pill')) { if (doc && start.n++ < 100) setTimeout(start, 50); return; }
      new MutationObserver(read).observe(doc.getElementById('root'), { childList: true, subtree: true, characterData: true, attributes: true });
      if (window.ResizeObserver) new ResizeObserver(size).observe(doc.getElementById('root'));
      read(); size();
      if (opts.onLive) opts.onLive(live);
      if (want !== null) { setLive(want); want = null; }
      if (opts.onReady) opts.onReady();
    }
    start.n = 0;
    f.addEventListener('load', start);
    f.src = '/tradecovex-copier-demo.html';
    el.appendChild(f);

    return {
      setLive: setLive,
      isLive: function () { return live; },
      isReady: function () { return !!find('.cp-pill'); },
      play: function () { press('Play a trade'); },
      close: function () { press('Close the lead'); },
      rect: function (q) {
        var t = find(q);
        if (!t) return null;
        var r = t.getBoundingClientRect(), o = f.getBoundingClientRect();
        return { left: o.left + r.left * s, right: o.left + r.right * s, top: o.top + r.top * s, bottom: o.top + r.bottom * s };
      },
      scale: function (n) {
        s = n || 1;
        f.style.width = 100 / s + '%';
        f.style.transform = s === 1 ? '' : 'scale(' + s + ')';
        size();
      }
    };
  }
  window.TcxCopier = { mount: mount, mark: mark };
})();
