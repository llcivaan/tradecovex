/* Tradecovex Copier page, drawn once and used in two places:
     1. the homepage rotation   (orbit-carousel.html, card B)
     2. the interactive demo    (demo.html, Copier page)
   Change the look or the sample accounts here and both update.
   Every name and account below is made up.

   Usage:  var cp = TcxCopier.mount(element, { live:true, sidebar:true, note:fn, onLive:fn });
           cp.setLive(true|false);   cp.pulse();
           cp.density(0..4);  0 is the full page, 4 the most compact (the demo tour uses
                              these to fit the page on small or zoomed-in screens)  */
(function () {
  'use strict';

  var LEAD = { name: 'Apex 419', firm: 'Apex Trader Funding', broker: 'Tradovate' };
  var FOLLOWERS = [
    { name: 'Apex 421',    firm: 'Apex Trader Funding', broker: 'Tradovate', mult: 1, on: true },
    { name: 'Apex 422',    firm: 'Apex Trader Funding', broker: 'Tradovate', mult: 1, on: true },
    { name: 'MFFU CR 115', firm: 'MyFundedFutures',     broker: 'Tradovate', mult: 2, on: true },
    { name: 'Apex 410',    firm: 'Apex Trader Funding', broker: 'Tradovate', mult: 1, on: false }
  ];
  var BROKERS = [
    { name: 'Tradovate', accounts: 11 },
    { name: 'Tradovate', accounts: 6 }
  ];
  var NAV = [
    ['Workspace', ['Daily Brief', 'Daily Review', 'Journal', 'Edge', 'Copier', 'Accounts', 'News Feed']],
    ['Prop Firms', ['Propfirm Updates', 'Propfirm Deals']],
    ['Account', ['Settings', 'Feedback', 'Resources']]
  ];

  /* Logos live in /assets/logos/, named after the brand in lower case with no
     spaces. To add one, drop the file there and list it here. A brand that is
     not listed, or whose file is missing, shows its initial instead.
     LIGHT = logos with dark parts, which get a light tile so they stay visible. */
  var LOGOS = {
    tradovate: 'png', ninjatrader: 'png', apextraderfunding: 'png', myfundedfutures: 'png',
    tradeify: 'png', topstep: 'png', bulenox: 'png', takeprofittrader: 'svg'
  };
  var LIGHT = { apextraderfunding: 1, takeprofittrader: 1 };

  var SIZES = [[112, 12], [86, 10], [86, 10], [60, 8], [56, 5]];   // follower card height and space between, per density
  var WIRE = 52;                                          // width of the copy lines

  var CSS = [
    '.tcxc{--c-ink:#F2F5FB;--c-ink2:#C8D2E1;--c-mute:#8596AE;--c-line:#2A3B54;--c-line2:#36485F;--c-panel:#101F36;--c-panel2:#14263F;--c-chip:#1B3464;--c-chipink:#8FB4FF;--c-blue:#4D8DFF;--c-btn:#245EC3;--c-lead1:#16357F;--c-lead2:#132A58;--c-fol:#13264A;--c-folline:#25407A;--c-dark:#0D1A33;--c-ghost:#0B1728;--c-green:#34D399;--c-amber:#F5A524;--c-stop:#33415C;--c-link:#7FB0FF;',
    '  font-family:"DM Sans",system-ui,sans-serif;font-size:13px;line-height:1.4;color:var(--c-ink);text-align:left}',
    ':root[data-theme="light"] .tcxc{--c-ink:#0A1628;--c-ink2:#1F2D44;--c-mute:#4B5E7A;--c-line:#DCE3EE;--c-line2:#CBD5E3;--c-panel:#FFFFFF;--c-panel2:#F4F7FC;--c-chip:#DCE8FF;--c-chipink:#1D4FC4;--c-blue:#2563EB;--c-btn:#2563EB;--c-lead1:#DCE8FF;--c-lead2:#EDF3FF;--c-fol:#F7FAFF;--c-folline:#C5D6F7;--c-dark:#FFFFFF;--c-ghost:#EDF1F7;--c-green:#0B9D6A;--c-amber:#C27803;--c-stop:#475569;--c-link:#2450E8}',
    '.tcxc *{box-sizing:border-box}',
    '.tcxc button{font:inherit;color:inherit;cursor:pointer}',
    '.tcxc button:focus-visible{outline:2px solid var(--c-blue);outline-offset:2px}',
    '.tcxc h2,.tcxc h3{font-family:"Barlow Semi Condensed","DM Sans",sans-serif;font-weight:700;margin:0;letter-spacing:-.01em;color:var(--c-ink)}',
    '.tcxc .c-top{display:flex;align-items:center;gap:16px;padding-bottom:16px;border-bottom:1px solid var(--c-line2);margin-bottom:16px}',
    '.tcxc .c-top h2{font-size:29px;line-height:1.15}',
    '.tcxc .c-live{display:inline-flex;align-items:center;gap:8px;padding:4px 10px;border:1px solid var(--c-line2);border-radius:6px;font-weight:600;color:var(--c-mute)}',
    '.tcxc .c-live i{width:9px;height:9px;border-radius:50%;background:var(--c-mute)}',
    '.tcxc.is-live .c-live{border-color:var(--c-blue);background:rgba(77,141,255,.12);color:var(--c-ink)}',
    '.tcxc.is-live .c-live i{background:var(--c-blue);box-shadow:0 0 0 4px rgba(77,141,255,.22)}',
    '.tcxc .c-ctl{margin-left:auto;display:flex;gap:8px;padding:4px 8px;border:1px solid var(--c-line2);border-radius:9px}',
    '.tcxc .c-ctl button{padding:10px 20px;border-radius:8px;font-weight:700;font-size:13.5px;border:1px solid transparent;white-space:nowrap}',
    '.tcxc .c-start{background:var(--c-btn);color:#fff!important}',
    '.tcxc.is-live .c-start{background:var(--c-stop)}',
    '.tcxc .c-flat{position:relative;overflow:hidden;background:rgba(194,84,20,.12);border-color:#A34A1C!important;color:#FF9A5C!important}',
    ':root[data-theme="light"] .tcxc .c-flat{color:#B4430F!important}',
    '.tcxc .c-flat::before{content:"";position:absolute;inset:0;background:rgba(234,88,12,.45);transform:scaleX(0);transform-origin:left;transition:transform .2s}',
    '.tcxc .c-flat.held::before{transform:scaleX(1);transition:transform 1.1s linear}',
    '.tcxc .c-flat span{position:relative}',
    '.tcxc .c-panel{background:linear-gradient(135deg,var(--c-panel),var(--c-panel2));border:1px solid var(--c-line2);border-radius:9px;padding:16px}',
    '.tcxc .c-brokers{display:flex;align-items:center;gap:12px;margin-bottom:16px}',
    '.tcxc .c-brokers>b{font-size:14px;margin-right:6px}',
    '.tcxc .c-bk{display:flex;align-items:center;gap:12px;padding:9px 14px 9px 10px;border:1px solid var(--c-line2);border-radius:10px;background:rgba(127,160,210,.07)}',
    '.tcxc .c-bk b{display:block;font-size:13.5px;line-height:1.3}',
    '.tcxc .c-bk small{font-size:12px;color:var(--c-ink2);display:flex;align-items:center;gap:6px;white-space:nowrap}',
    '.tcxc .c-bk small i{width:7px;height:7px;border-radius:50%;background:var(--c-green)}',
    '.tcxc .c-link{background:none;border:0;padding:0;color:var(--c-link)!important;font-weight:600}',
    '.tcxc .c-tile{flex:none;width:36px;height:36px;border-radius:9px;display:grid;place-items:center;font:800 17px "Barlow Semi Condensed",sans-serif;background:rgba(127,160,210,.2);color:#6FA5FF}',
    ':root[data-theme="light"] .tcxc .c-tile{color:#1D4FC4}',
    '.tcxc .c-tile{overflow:hidden}',
    '.tcxc .c-logo{position:relative;flex:none}',
    '.tcxc .c-corner{position:absolute;right:-6px;bottom:-6px;width:19px;height:19px;border-radius:6px;overflow:hidden;display:grid;place-items:center;font-size:10px;background:var(--c-dark);box-shadow:0 0 0 1px var(--c-folline)}',
    '.tcxc .tcxb{display:block;width:100%;height:100%;padding:9%;object-fit:contain}',
    '.tcxc .tcxb.light{background:#E8EEF8}',
    '.tcxc .c-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(250px,31%);gap:16px;align-items:start}',
    '.tcxc .c-h{display:flex;align-items:center;gap:9px;font-size:20px}',
    '.tcxc .c-h svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}',
    '.tcxc .c-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 14px}',
    '.tcxc .c-tabs button{padding:8px 14px;border-radius:8px;border:1px solid var(--c-line);background:none;font-weight:600;color:var(--c-ink2)}',
    '.tcxc .c-tabs .on{border-color:var(--c-blue);background:rgba(77,141,255,.18);color:var(--c-ink)}',
    '.tcxc .c-tabs .on span{color:var(--c-link);margin-left:10px}',
    '.tcxc .c-tabs .dash{border-style:dashed}',
    '.tcxc .c-tabs .end{margin-left:auto}',
    '.tcxc .c-map{display:grid;grid-template-columns:minmax(0,39fr) ' + WIRE + 'px minmax(0,61fr);align-items:center}',
    '.tcxc .c-lead{background:linear-gradient(160deg,var(--c-lead1),var(--c-lead2));border:1px solid var(--c-blue);border-radius:14px;padding:18px;box-shadow:0 0 40px rgba(77,141,255,.16)}',
    '.tcxc .c-lead>small{font-size:11px;letter-spacing:1.4px;color:var(--c-ink2)}',
    '.tcxc .c-who{display:flex;align-items:center;gap:12px;margin:10px 0 18px}',
    '.tcxc .c-who .c-tile{width:46px;height:46px;font-size:21px}',
    '.tcxc .c-nm{font:700 14px "JetBrains Mono",ui-monospace,monospace;letter-spacing:-.03em;white-space:nowrap}',
    '.tcxc .c-sub{font-size:12.5px;color:var(--c-ink2)}',
    '.tcxc .c-pos{background:var(--c-dark);border-radius:9px;padding:11px 13px;font-size:12px;color:var(--c-ink2)}',
    '.tcxc .c-pos b{display:block;margin-top:4px;font:700 19px "JetBrains Mono",ui-monospace,monospace;letter-spacing:-.03em;color:var(--c-ink)}',
    '.tcxc .c-wire{display:block;position:relative;z-index:1;width:' + WIRE + 'px;overflow:visible}',
    '.tcxc .c-wire path{fill:none;stroke-width:2.2;stroke:var(--c-mute);opacity:.55;stroke-dasharray:7 6}',
    '.tcxc .c-wire path.paused{stroke-dasharray:2 5}',
    '.tcxc .c-wire circle{fill:var(--c-blue)}',
    '.tcxc .c-fols{display:grid;gap:var(--gap);min-width:0}',
    '.tcxc .c-fol{height:var(--row);display:flex;align-items:center;gap:12px;padding:0 14px;background:var(--c-fol);border:1px solid var(--c-folline);border-radius:14px;transition:border-color .35s,box-shadow .35s,opacity .3s;min-width:0}',
    '.tcxc .c-fol>div:nth-child(2){flex:1;min-width:0}',
    '.tcxc .c-fol.off{opacity:.62}',
    '.tcxc .c-fol.lit{border-color:var(--c-blue);box-shadow:0 0 0 1px var(--c-blue),0 0 26px rgba(77,141,255,.45)}',
    '.tcxc .c-x{display:inline-block;margin-left:7px;padding:1px 7px;border-radius:5px;background:var(--c-chip);color:var(--c-chipink);font:700 11.5px "DM Sans",sans-serif;letter-spacing:0}',
    '.tcxc .c-take{display:inline-block;margin-top:6px;padding:3px 8px;border-radius:6px;background:var(--c-chip);color:var(--c-chipink);font-size:12px;font-weight:600;white-space:nowrap}',
    '.tcxc .c-sw{flex:none;width:62px;text-align:center;font-size:12px;color:var(--c-ink2)}',
    '.tcxc .c-sw button{display:block;position:relative;width:48px;height:27px;margin:0 auto 5px;border:0;border-radius:99px;background:var(--c-stop);transition:background .2s}',
    '.tcxc .c-sw button::after{content:"";position:absolute;top:3px;left:3px;width:21px;height:21px;border-radius:50%;background:#fff;transition:transform .2s}',
    '.tcxc .c-sw button[aria-checked=true]{background:var(--c-btn)}',
    '.tcxc .c-sw button[aria-checked=true]::after{transform:translateX(21px)}',
    '.tcxc .c-leg{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:16px;font-size:12px;color:var(--c-ink2)}',
    '.tcxc .c-leg span{display:inline-flex;align-items:center;gap:7px}',
    '.tcxc .c-leg i{width:26px;height:0;border-top:3px dashed var(--c-blue)}',
    '.tcxc .c-leg i.p{border-top-style:dotted;border-color:var(--c-mute)}',
    '.tcxc .c-leg i.r{border-top-style:solid;border-color:var(--c-amber)}',
    '.tcxc .c-leg i.w{border-color:var(--c-mute);opacity:.6}',
    '.tcxc .c-side .c-link{display:block;margin:8px 0 0 29px}',
    '.tcxc .c-tabs.s button{background:var(--c-ghost);border-color:transparent;color:var(--c-ink)}',
    '.tcxc .c-tabs.s button.on{background:var(--c-btn);color:#fff}',
    '.tcxc .c-log{padding:12px 0 6px;font-size:14px}',
    '.tcxc .c-log div+div{margin-top:8px}',
    '.tcxc .c-log time{color:var(--c-mute);font-size:12px;margin-right:8px}',
    /* the copy lines flow from the lead to each follower while copying is on */
    '.tcxc.is-live .c-wire path.on{stroke:var(--c-blue);opacity:1;animation:tcxcFlow 1s linear infinite}',
    '@keyframes tcxcFlow{to{stroke-dashoffset:-26}}',
    '@media (prefers-reduced-motion:reduce){.tcxc.is-live .c-wire path.on{animation:none}.tcxc .c-fol{transition:none}}',
    '@media (max-width:1180px){.tcxc:not(.has-side) .c-cols{grid-template-columns:minmax(0,1fr)}}',
    /* compact versions */
    '.tcxc:is([data-d="2"],[data-d="3"],[data-d="4"]) .c-brokers{display:none}',
    '.tcxc:is([data-d="1"],[data-d="2"]) .c-top{padding-bottom:12px;margin-bottom:12px}',
    '.tcxc:is([data-d="1"],[data-d="2"]) .c-brokers{padding:10px 16px;margin-bottom:12px}',
    '.tcxc:is([data-d="1"],[data-d="2"]) .c-take{margin-top:4px}',
    '.tcxc:is([data-d="1"],[data-d="2"]) .c-leg{margin-top:12px}',
    '.tcxc:is([data-d="3"],[data-d="4"]) .c-top{padding-bottom:8px;margin-bottom:10px}',
    '.tcxc:is([data-d="3"],[data-d="4"]) .c-top h2{font-size:24px;white-space:nowrap}',
    '.tcxc:is([data-d="3"],[data-d="4"]) .c-live{white-space:nowrap}',
    '.tcxc:is([data-d="3"],[data-d="4"]) .c-ctl button{padding:7px 13px;font-size:12.5px}',
    '.tcxc:is([data-d="3"],[data-d="4"]) .c-groups{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;padding:12px}',
    '.tcxc:is([data-d="3"],[data-d="4"]) .c-groups .c-tabs{margin:0 0 0 14px;flex-wrap:nowrap}',
    '.tcxc:is([data-d="3"],[data-d="4"]) .c-groups .c-tabs button{padding:6px 10px;white-space:nowrap}',
    '.tcxc:is([data-d="3"],[data-d="4"]) .c-map{grid-column:1/-1;margin-top:10px}',
    '.tcxc:is([data-d="3"],[data-d="4"]) .c-leg,.tcxc:is([data-d="3"],[data-d="4"]) .c-fol .c-sub{display:none}',
    '.tcxc:is([data-d="3"],[data-d="4"]) .c-take{margin-top:4px;padding:2px 8px}',
    '.tcxc:is([data-d="3"],[data-d="4"]) .c-sw button{margin-bottom:2px;height:23px;width:42px}',
    '.tcxc:is([data-d="3"],[data-d="4"]) .c-sw button::after{width:17px;height:17px}',
    '.tcxc:is([data-d="3"],[data-d="4"]) .c-lead{padding:14px}',
    '.tcxc:is([data-d="3"],[data-d="4"]) .c-who{margin:8px 0 12px}',
    '.tcxc[data-d="4"] .c-map{margin-top:7px}.tcxc[data-d="4"] .c-groups{padding:9px 12px}.tcxc[data-d="4"] .c-take{margin-top:2px}.tcxc[data-d="4"] .c-sw{font-size:11px}',
    /* sidebar, only for the homepage card (the demo has its own) */
    '.tcxc.has-side{display:flex;height:100%;background:#0A1628}',
    '.tcxc .c-nav{flex:none;width:232px;background:#0B1728;border-right:1px solid #18263A;padding:14px 0}',
    '.tcxc .c-nav img{display:block;height:76px;margin:0 auto 6px;object-fit:contain;max-width:200px}',
    '.tcxc .c-nav small{display:block;padding:18px 22px 8px;font-size:10px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;color:#7485A0}',
    '.tcxc .c-nav a{display:flex;align-items:center;padding:10px 24px;font-size:14px;font-weight:500;color:#8596AE;border-left:2px solid transparent}',
    '.tcxc .c-nav a.on{color:#F2F5FB;font-weight:600;border-color:#4D7CFF;background:linear-gradient(90deg,rgba(77,124,255,.2),transparent 80%)}',
    '.tcxc .c-nav a.on::after{content:"";margin-left:auto;width:8px;height:8px;border-radius:50%;background:#34D399;box-shadow:0 0 8px #34D399}',
    '.tcxc.has-side .c-main{flex:1;min-width:0;padding:34px 30px}'
  ].join('\n');

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  // the logo of a brand, or its letters when there is no file
  function mark(brand, letters) {
    var k = String(brand).toLowerCase().replace(/[^a-z0-9]/g, ''), l = esc(letters || String(brand).charAt(0));
    if (!LOGOS[k]) return l;
    return '<img class="tcxb' + (LIGHT[k] ? ' light' : '') + '" src="/assets/logos/' + k + '.' + LOGOS[k] + '" alt="" data-l="' + l + '" onerror="this.replaceWith(this.dataset.l)">';
  }
  // broker logo alone, or the prop firm logo with the broker's at its corner
  function tile(firm, broker) {
    return '<span class="c-logo"><span class="c-tile">' + mark(firm || broker) + '</span>' + (firm ? '<span class="c-corner">' + mark(broker) + '</span>' : '') + '</span>';
  }

  function wires(row, gap) {
    var H = FOLLOWERS.length * row + (FOLLOWERS.length - 1) * gap, mid = H / 2;
    return '<svg class="c-wire" viewBox="0 0 ' + WIRE + ' ' + H + '" height="' + H + '" aria-hidden="true">' + FOLLOWERS.map(function (f, i) {
      var y = i * (row + gap) + row / 2;
      return '<path data-i="' + i + '" d="M0 ' + mid + 'C' + WIRE * .55 + ' ' + mid + ' ' + WIRE * .35 + ' ' + y + ' ' + WIRE + ' ' + y + '"/>' +
             '<circle cx="' + WIRE + '" cy="' + y + '" r="3.5"/>';
    }).join('') + '<circle cx="0" cy="' + mid + '" r="4.5"/></svg>';
  }

  function markup(opts) {
    var nav = !opts.sidebar ? '' : '<div class="c-nav"><img src="/assets/sidebar-dark.png" alt="">' + NAV.map(function (g) {
      return '<small>' + g[0] + '</small>' + g[1].map(function (n) { return '<a' + (n === 'Copier' ? ' class="on"' : '') + '>' + n + '</a>'; }).join('');
    }).join('') + '</div>';
    return nav + '<div class="c-main">' +
      '<div class="c-top"><h2>Trade Copier</h2><span class="c-live" role="status"><i></i><span></span></span>' +
        '<div class="c-ctl"><button type="button" class="c-start"></button><button type="button" class="c-flat"><span>Hold to flatten everything</span></button></div></div>' +
      '<div class="c-panel c-brokers"><b>Brokers</b>' + BROKERS.map(function (b) {
          return '<div class="c-bk">' + tile('', b.name) + '<div><b>' + esc(b.name) + '</b><small><i></i>Connected · ' + b.accounts + ' accounts</small></div></div>';
        }).join('') + '<button type="button" class="c-link" style="margin-left:auto" data-note="Broker settings">Broker settings →</button></div>' +
      '<div class="c-cols"><div class="c-panel c-groups">' +
        '<h3 class="c-h"><svg viewBox="0 0 24 24"><path d="M12 3 2.5 8 12 13l9.5-5zM2.5 12 12 17l9.5-5M2.5 16 12 21l9.5-5"/></svg>Copy groups</h3>' +
        '<div class="c-tabs"><button type="button" data-note="Quick setup">Quick setup</button><button type="button" class="on">Group 1<span>' + FOLLOWERS.length + '</span></button>' +
          '<button type="button" class="dash" data-note="Create group">＋ Create group</button><button type="button" class="end" data-note="Edit group">Edit group</button></div>' +
        '<div class="c-map"><div class="c-lead"><small>LEAD</small><div class="c-who">' + tile(LEAD.firm, LEAD.broker) + '<div><div class="c-nm">' + esc(LEAD.name) + '</div><div class="c-sub">' + esc(LEAD.broker) + '</div></div></div>' +
          '<div class="c-pos">Position<b>Flat</b></div></div>' +
          '<svg class="c-wire"></svg>' +
          '<div class="c-fols">' + FOLLOWERS.map(function (f, i) {
            return '<div class="c-fol" data-i="' + i + '">' + tile(f.firm, f.broker) + '<div><div class="c-nm">' + esc(f.name) + '<span class="c-x">' + f.mult + '×</span></div>' +
              '<div class="c-sub">' + esc(f.broker) + ' · Flat</div><span class="c-take"></span></div>' +
              '<div class="c-sw"><button type="button" role="switch" aria-label="Copy to ' + esc(f.name) + '"></button><span></span></div></div>';
          }).join('') + '</div></div>' +
        '<div class="c-leg"><span><i></i>Copying</span><span><i class="p"></i>Paused by you</span><span><i class="r"></i>Refused by broker, sits out this trade</span><span><i class="w"></i>Ready, waiting for Start</span></div>' +
      '</div>' +
      '<div class="c-panel c-side"><h3 class="c-h"><svg viewBox="0 0 24 24"><path d="M2 12h4l3-8 5 16 3-8h5"/></svg>What happened</h3>' +
        '<button type="button" class="c-link" data-note="Session history">View session history →</button>' +
        '<div class="c-tabs s"><button type="button" class="on" data-log="exec">Executions</button><button type="button" data-log="attn">Needs attention</button><button type="button" data-log="sess">Session events</button></div>' +
        '<div class="c-log" aria-live="polite"></div></div></div></div>';
  }

  function mount(el, opts) {
    opts = opts || {};
    if (!document.getElementById('tcxc-css')) {
      var st = document.createElement('style'); st.id = 'tcxc-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    var on = FOLLOWERS.map(function (f) { return f.on; }), live = false, tab = 'exec', events = [];
    el.classList.add('tcxc'); if (opts.sidebar) el.classList.add('has-side');
    el.innerHTML = markup(opts);
    var q = function (s) { return el.querySelector(s); }, qa = function (s) { return Array.prototype.slice.call(el.querySelectorAll(s)); };

    function log(t) { var d = new Date(); events.unshift('<div><time>' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '</time>' + t + '</div>'); events = events.slice(0, 6); }
    function draw() {
      el.classList.toggle('is-live', live);
      q('.c-live span').textContent = live ? 'Copying is live' : 'Copying is off';
      q('.c-start').textContent = live ? 'Stop copying' : 'Start copying';
      FOLLOWERS.forEach(function (f, i) {
        var c = q('.c-fol[data-i="' + i + '"]'), p = q('.c-wire path[data-i="' + i + '"]'), b = c.querySelector('[role=switch]');
        c.classList.toggle('off', !on[i]); p.setAttribute('class', on[i] ? 'on' : 'paused');
        b.setAttribute('aria-checked', on[i] ? 'true' : 'false');
        c.querySelector('.c-sw span').textContent = !on[i] ? 'Paused' : live ? 'Copying' : 'Ready';
        c.querySelector('.c-take').textContent = on[i] ? 'Takes ' + f.mult + ' when the lead enters' : 'Paused by you';
      });
      qa('[data-log]').forEach(function (b) { b.classList.toggle('on', b.dataset.log === tab); });
      q('.c-log').innerHTML = tab === 'exec' ? 'No orders yet.' : tab === 'attn' ? 'Nothing needs your attention.' : (events.join('') || 'No session events yet.');
    }
    function density(n) {
      if (el.dataset.d === String(n)) return;
      el.dataset.d = n;
      el.style.setProperty('--row', SIZES[n][0] + 'px'); el.style.setProperty('--gap', SIZES[n][1] + 'px');
      q('.c-wire').outerHTML = wires(SIZES[n][0], SIZES[n][1]);
      draw();
    }
    function setLive(v, quiet) {
      if (live === !!v) return; live = !!v;
      if (!quiet) log(live ? 'Copying started' : 'Copying stopped');
      draw(); if (live) pulse(); if (opts.onLive) opts.onLive(live);
    }
    function pulse() {
      if (!live) return;
      FOLLOWERS.forEach(function (f, i) {
        if (!on[i]) return;
        var c = q('.c-fol[data-i="' + i + '"]');
        setTimeout(function () { c.classList.add('lit'); setTimeout(function () { c.classList.remove('lit'); }, 650); }, 200 + i * 220);
      });
    }
    q('.c-start').addEventListener('click', function () { setLive(!live); });
    qa('[role=switch]').forEach(function (b, i) {
      b.addEventListener('click', function () { on[i] = !on[i]; log(esc(FOLLOWERS[i].name) + (on[i] ? ' resumed' : ' paused')); draw(); });
    });
    qa('[data-log]').forEach(function (b) { b.addEventListener('click', function () { tab = b.dataset.log; draw(); }); });
    qa('[data-note]').forEach(function (b) { b.addEventListener('click', function () { if (opts.note) opts.note(b.dataset.note + ' is in the full app'); }); });
    var hold, fb = q('.c-flat');
    function down(e) { if (e.type === 'keydown' && (e.repeat || (e.key !== ' ' && e.key !== 'Enter'))) return; fb.classList.add('held'); clearTimeout(hold); hold = setTimeout(function () { fb.classList.remove('held'); log('Every position flattened'); draw(); if (opts.note) opts.note('Every position flattened (demo)'); }, 1100); }
    function up() { clearTimeout(hold); fb.classList.remove('held'); }
    fb.addEventListener('pointerdown', down); fb.addEventListener('keydown', down);
    ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur'].forEach(function (n) { fb.addEventListener(n, up); });

    density(0); if (opts.live) setLive(true, true);
    return { setLive: setLive, isLive: function () { return live; }, pulse: pulse, density: density };
  }
  window.TcxCopier = { mount: mount, mark: mark };
})();
