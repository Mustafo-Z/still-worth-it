(function () {
  var app = document.getElementById('app');
  var sheet = document.getElementById('sheet');
  var DATA = null;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var PLAT = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube' };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(n);
  }
  function day(iso) {
    var p = iso.split('-');
    return Number(p[2]) + ' ' + MON[Number(p[1]) - 1] + ' ' + p[0];
  }
  // A video is shown only when it has creator, platform, views and date.
  function complete(v) {
    return v && v.handle && PLAT[v.platform] && typeof v.views === 'number' && v.date;
  }
  var ICON = {
    tiktok: '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M16.6 3c.4 2.2 1.8 3.7 4 4v3.1c-1.5 0-2.9-.4-4-1.2v6.6a5.6 5.6 0 1 1-5.6-5.6l.9.1v3.2a2.5 2.5 0 1 0 1.6 2.3V3h3.1z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.2" fill="#fff" stroke="none"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M9 7.5v9l7.5-4.5z"/></svg>'
  };
  // Shown under the thumbnail while it loads, and alone if there is no thumbnail.
  function tile(v) {
    return '<span class="tile ' + esc(v.platform) + '" role="img" aria-label="' + esc(PLAT[v.platform]) + '">' + (ICON[v.platform] || '') + '</span>';
  }
  function thumb(v, eager) {
    var img = v.thumb
      ? '<img src="' + esc(v.thumb) + '" alt="" ' + (eager ? '' : 'loading="lazy" ') + 'decoding="async" onerror="this.remove()">'
      : '';
    return '<span class="thumb">' + tile(v) + img + '</span>';
  }
  // The trend pill; places without a verdict get a grey one, flagged verdicts a "Check" pill.
  function pill(p, mode) {
    var trend = p.verdict ? '<span class="pill ' + esc(p.label) + '">' + esc(p.label) + '</span>' : '<span class="pill None">No verdict yet</span>';
    if (!p.check) return trend;
    var check = '<span class="pill Check">Check</span>';
    return mode === 'both' ? '<span class="pills">' + trend + check + '</span>' : check;
  }
  /* ---------- who posted it ---------- */
  var SRC = {
    venue: { badge: 'Official', sheet: "Posted by the place's own account" },
    tourism: { badge: 'Official', sheet: 'Posted by a Dubai tourism account' },
    brand: { badge: 'Brand', sheet: 'Posted by a business account' },
    paid: { badge: 'Ad', sheet: 'Marked as an ad in the post' },
    campaign: { badge: 'Campaign', sheet: 'Part of a campaign' },
    promo: { badge: 'Promo', sheet: 'Not marked as an ad, but sells' },
    crowd: { badge: 'Flagged', sheet: 'Flagged by people using the app' }
  };
  // Who the recent views come from, grouped for the bar on the verdict screen.
  var WHO = [
    { key: 'visitor', label: 'Visitors', of: ['visitor'] },
    { key: 'promo', label: 'Likely promo', of: ['promo'] },
    { key: 'paid', label: 'Ads and campaigns', of: ['paid', 'campaign'] },
    { key: 'brand', label: 'Businesses', of: ['brand'] },
    { key: 'venue', label: 'Official', of: ['venue', 'tourism'] }
  ];
  function pct(x) { return x > 0 && x < 0.005 ? '<1%' : Math.round(x * 100) + '%'; }
  function whoBlock(p) {
    var t = p.trust;
    if (!t || !t.recentViews) return '';
    var parts = WHO.map(function (g) {
      var v = 0; g.of.forEach(function (k) { v += t.recentSplit[k] || 0; });
      return { g: g, share: v / t.recentViews };
    }).filter(function (x) { return x.share > 0; });
    var notes = [];
    if (t.flags.indexOf('thin') >= 0) notes.push(t.voices === 0 ? 'No regular visitor has posted about it in the last ' + DATA.recentDays + ' days.'
      : 'Only ' + t.voices + ' regular visitor' + (t.voices === 1 ? '' : 's') + ' posted about it in the last ' + DATA.recentDays + ' days. That is too few to be sure.');
    if (t.oneVoice) notes.push('@' + t.oneVoice.handle + ' posted ' + t.oneVoice.videos + ' of the ' + t.oneVoice.of + ' recent videos, so one account sets the picture.');
    if (t.flags.indexOf('promoHeavy') >= 0) notes.push(pct(t.soldShare) + ' of recent views are on posts by the place, brands, ads or promos, not regular visitors.');
    if (t.flags.indexOf('trendShift') >= 0) notes.push('Counting only visitors, views read ' + t.labelVisitors + ', not ' + t.labelAll + '. Posts by the place and ads change the trend.');
    return '<section class="who"><h2>Who is behind the recent views</h2>' +
      '<div class="stack" role="img" aria-label="Share of views in the last ' + DATA.recentDays + ' days by who posted">' +
      parts.map(function (x) { return '<span class="w-' + x.g.key + '" style="width:' + (x.share * 100).toFixed(2) + '%"></span>'; }).join('') + '</div>' +
      '<div class="legend">' + parts.map(function (x) { return '<span><i class="w-' + x.g.key + '"></i>' + x.g.label + ' <b class="num">' + pct(x.share) + '</b></span>'; }).join('') + '</div>' +
      (notes.length ? '<ul class="notes">' + notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>'
        : '<p class="segnote">Recent views come mostly from regular visitors.</p>') +
      '<p class="segnote">Views on the ' + t.recentVideos + ' videos from the last ' + DATA.recentDays + ' days. Likely promo means discount codes, "% off", "book now" or "link in bio" with no #ad.</p></section>';
  }
  function visitorsOnly() { return params().src === 'visitors'; }
  function shown(p) {
    var vis = visitorsOnly();
    return p.videos.filter(function (v) { return complete(v) && (!vis || !v.source); });
  }
  function srcBadge(v) {
    if (v.source) return '<span class="src ' + v.source + '">' + SRC[v.source].badge + '</span>';
    var c = consensus(v);
    return c ? '<span class="src crowd">' + FLAG[c.kind].badge + '</span>' : '';
  }

  /* ---------- crowd flags (server.py, stored in data/flags.json) ---------- */
  var FLAG = {
    ai: { label: 'Looks AI-generated', badge: 'AI?', says: 'say this looks AI-generated' },
    ad: { label: 'Undisclosed ad', badge: 'Ad?', says: 'say this is an ad that is not marked as one' },
    offtopic: { label: 'Not about this place', badge: 'Off-topic?', says: 'say this is not about this place' }
  };
  var MIN_VOTES = 3, AGREE = 0.6;  // a flag shows on cards once 3+ people voted and 60%+ agree
  var FLAGS = null;                 // stays null when there is no server, and the feature hides
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function device() {
    var d = store('swi-device');
    if (!d) { d = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); store('swi-device', d); }
    return d;
  }
  function myVotes() { return store('swi-votes') || {}; }
  function consensus(v) {
    var c = FLAGS && FLAGS[v.id];
    if (!c || c.votes < MIN_VOTES) return null;
    var best = Object.keys(FLAG).sort(function (a, b) { return c[b] - c[a]; })[0];
    return c[best] / c.votes >= AGREE ? { kind: best, n: c[best], of: c.votes } : null;
  }
  function flagBox(v) {
    if (!FLAGS) return '';
    var c = FLAGS[v.id], mine = myVotes()[v.id], top = consensus(v), note;
    if (top) note = '<b class="num">' + top.n + ' of ' + top.of + '</b> people ' + FLAG[top.kind].says + '.';
    else if (c && c.votes) note = c.votes === 1 ? '1 person flagged this so far.' : c.votes + ' people flagged this so far, not enough agree yet.';
    else note = 'Nobody has flagged this video.';
    return '<div class="flags"><p class="fh">Something off about this video?</p>' +
      '<div class="fbtns">' + Object.keys(FLAG).map(function (k) {
        return '<button data-flag="' + k + '" data-id="' + v.id + '" aria-pressed="' + (mine === k) + '">' + FLAG[k].label + '</button>';
      }).join('') + '</div><p class="fnote' + (top ? ' agreed' : '') + '">' + note +
      (mine ? ' You voted “' + FLAG[mine].label + '”. Tap it again to undo.' : '') + '</p></div>';
  }
  function vote(id, kind) {
    var mine = myVotes(), undo = mine[id] === kind;
    fetch('/api/flags', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ video: id, kind: undo ? 'none' : kind, device: device() }) })
      .then(function (r) { if (!r.ok) throw r; return r.json(); })
      .then(function (c) {
        FLAGS[id] = c;
        if (undo) delete mine[id]; else mine[id] = kind;
        store('swi-votes', mine);
        var p = place(params().place), v = p && video(p, id);
        render(); if (v) openSheet(p, v);
      })
      .catch(function () { var n = sheet.querySelector('.fnote'); if (n) n.textContent = 'Could not save your vote. Try again in a minute.'; });
  }
  function srcToggle() {
    var vis = visitorsOnly();
    return '<div class="seg srcseg" role="tablist" aria-label="Which posts">' +
      '<button role="tab" data-src="" aria-selected="' + !vis + '">All posts</button>' +
      '<button role="tab" data-src="visitors" aria-selected="' + vis + '">Visitors only</button></div>';
  }
  function shareLine(p) {
    var s = p.stats.split || {}, total = p.stats.views || 1;
    var sold = (s.venue || 0) + (s.tourism || 0) + (s.brand || 0) + (s.paid || 0) + (s.campaign || 0) + (s.promo || 0);
    var pct = Math.round(100 * sold / total);
    if (pct < 5) return '<p class="share ok">Almost all of these views are on posts by regular visitors.</p>';
    return '<p class="share' + (pct >= 40 ? ' warn' : '') + '"><b class="num">' + pct + '%</b> of these views are on posts by the place itself, Dubai tourism accounts, brands, ads, campaigns or promos.</p>';
  }
  // Weekly series and totals for the posts currently shown (all, or visitors only).
  function view(p) {
    var vs = shown(p), byMonth = {}, views = 0, recent = 0;
    var weeks = p.weeks.map(function (w) {
      var end = new Date(Date.parse(w.start) + 7 * 864e5).toISOString().slice(0, 10), sum = 0, n = 0, top = null;
      vs.forEach(function (v) {
        if (v.date >= w.start && v.date < end) { sum += v.views; n++; if (!top || v.views > top.views) top = v; }
      });
      return { start: w.start, views: sum, videos: n, top: top && top.id };
    });
    vs.forEach(function (v) { views += v.views; if (v.recent) recent++; byMonth[v.date.slice(0, 7)] = (byMonth[v.date.slice(0, 7)] || 0) + v.views; });
    var peak = Object.keys(byMonth).sort(function (a, b) { return byMonth[b] - byMonth[a]; })[0];
    var dates = vs.map(function (v) { return v.date; }).sort();
    return { weeks: weeks, videos: vs.length, views: views, recent: recent, first: dates[0], last: dates[dates.length - 1],
      peakMonth: peak ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(peak.slice(5)) - 1] + ' ' + peak.slice(0, 4) : '–' };
  }

  // One creator posting the same video on several platforms counts once on screen.
  function group(p, v) {
    return v.dupOf ? (video(p, v.dupOf) || v) : v;
  }
  function place(slug) {
    for (var i = 0; i < DATA.places.length; i++) if (DATA.places[i].slug === slug) return DATA.places[i];
    return null;
  }
  function video(p, id) {
    for (var i = 0; i < p.videos.length; i++) if (p.videos[i].id === id) return p.videos[i];
    return null;
  }
  function go(params, replace) {
    var q = [];
    for (var k in params) if (params[k]) q.push(k + '=' + encodeURIComponent(params[k]));
    var url = location.pathname + (q.length ? '?' + q.join('&') : '');
    history[replace ? 'replaceState' : 'pushState'](null, '', url);
    render();
    window.scrollTo(0, 0);
  }
  function metaLine(v) {
    return PLAT[v.platform] + ' · ' + fmt(v.views) + ' views · ' + day(v.date);
  }

  /* ---------- search ---------- */
  function renderSearch() {
    var chips = DATA.places.map(function (p) {
      return '<button class="chip" data-place="' + p.slug + '">' + esc(p.name) + '</button>';
    }).join('');
    app.innerHTML =
      '<header class="brand"><p class="eyebrow">Dubai · from real videos</p><h1>Still worth <em>it?</em></h1>' +
      '<p class="sub">Is that viral Dubai place still worth going to? Answered from real TikTok and Instagram videos.</p></header>' +
      '<label class="search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
      '<input id="q" type="search" placeholder="Search a place" autocomplete="off" aria-label="Search a place"></label>' +
      '<div class="chips" id="chips">' + chips + '</div>' +
      '<div id="results"></div>';
    var q = document.getElementById('q');
    q.addEventListener('input', function () { results(q.value); });
    results('');
  }
  function results(text) {
    var t = text.trim().toLowerCase();
    var list = DATA.places.filter(function (p) {
      return !t || (p.name + ' ' + p.kind).toLowerCase().indexOf(t) !== -1;
    });
    var el = document.getElementById('results');
    if (!list.length) {
      el.innerHTML = '<div class="empty"><b>No videos about that place yet</b><span class="meta">Try one of the places above.</span></div>';
      return;
    }
    el.innerHTML = '<div class="listhead"><b>' + (t ? 'Results' : 'Places') + '</b><span class="meta">' + list.length + (list.length === 1 ? ' place' : ' places') + '</span></div>' +
      '<ul class="rows">' + list.map(function (p) {
      var ranked = p.videos.filter(complete).sort(function (a, b) { return b.views - a.views; });
      var top = ranked.filter(function (v) { return v.thumb && !v.source; })[0] || ranked.filter(function (v) { return v.thumb; })[0] || ranked[0];
      return '<li><button class="row" data-place="' + p.slug + '">' + thumb(top, true) +
        '<span class="t"><b>' + esc(p.name) + '</b><span class="meta num">' + p.stats.videos + ' videos · ' + fmt(p.stats.views) + ' views</span></span>' +
        pill(p, 'both') + '</button></li>';
    }).join('') + '</ul>';
  }

  /* ---------- place ---------- */
  function topBar(label) {
    return '<div class="top"><button class="back" data-back aria-label="Back"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><span class="meta">' + esc(label) + '</span></div>';
  }
  function renderPlace(p) {
    var V = view(p);
    app.innerHTML = topBar('Search') +
      '<div class="head"><h1>' + esc(p.name) + '</h1>' + pill(p, 'both') + '</div>' +
      '<p class="reason" id="reason">' + esc(p.labelReason) + '</p>' +
      shareLine(p) + srcToggle() +
      '<section class="panel"><div class="big"><div class="k">Views</div><div class="v num" id="bigv"></div><div class="l" id="bigl"></div></div>' +
      '<div class="chart" id="chart" role="img" aria-label="Views on videos posted each week"></div>' +
      '<div class="axis"><span>' + day(p.weeks[0].start) + '</span><span>' + day(p.weeks[p.weeks.length - 1].start) + '</span></div>' +
      '<div id="weektop"></div>' +
      '<p class="hint">Drag along the chart to see each week</p></section>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + esc(V.peakMonth) + '</b><span>peak month</span></div>' +
      '<div class="stat"><b class="num">' + V.recent + '</b><span>videos in last ' + DATA.recentDays + ' days</span></div>' +
      '<div class="stat"><b class="num">' + V.videos + '</b><span>videos in total</span></div></div>' +
      '<div class="ctabar"><button class="cta" data-verdict="' + p.slug + '">' + (p.verdict ? 'Is it still worth it?' : 'See the videos') + '</button></div>' +
      '<p class="foot">Each point is the total views on the videos posted that week. "Visitors only" leaves out posts by the place itself, Dubai tourism accounts, other businesses, campaign posts, and posts marked #ad, sponsored, gifted or paid partnership. Counts are from Oriane on ' + day(DATA.builtAt) + '.</p>';
    chart(p, V);
  }
  function chart(p, V) {
    var el = document.getElementById('chart');
    var W = 390, H = 190, padT = 14, padB = 10, padX = 16;
    var weeks = V.weeks, n = weeks.length;
    var max = Math.max.apply(null, weeks.map(function (w) { return w.views; })) || 1;
    function x(i) { return padX + (W - 2 * padX) * (n === 1 ? 0.5 : i / (n - 1)); }
    function y(v) { return padT + (H - padT - padB) * (1 - v / max); }
    // Monotone cubic curve: smooth, but never overshoots below zero or above a peak.
    var P = weeks.map(function (w, i) { return [x(i), y(w.views)]; });
    var line = 'M' + P[0][0].toFixed(1) + ',' + P[0][1].toFixed(1);
    if (n > 1) {
      var d = [], m = [];
      for (var i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
      m.push(d[0]);
      for (i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
      m.push(d[n - 2]);
      for (i = 0; i < n - 1; i++) {
        if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
        var a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
        if (s > 9) { var t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
      }
      for (i = 0; i < n - 1; i++) {
        var h = (P[i + 1][0] - P[i][0]) / 3;
        line += ' C' + (P[i][0] + h).toFixed(1) + ',' + (P[i][1] + m[i] * h).toFixed(1) + ' ' +
          (P[i + 1][0] - h).toFixed(1) + ',' + (P[i + 1][1] - m[i + 1] * h).toFixed(1) + ' ' +
          P[i + 1][0].toFixed(1) + ',' + P[i + 1][1].toFixed(1);
      }
    }
    var area = line + ' L' + x(n - 1).toFixed(1) + ',' + (H - padB) + ' L' + x(0).toFixed(1) + ',' + (H - padB) + ' Z';
    el.innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' +
      '<defs><clipPath id="clipL"><rect id="clipRect" x="0" y="0" width="' + W + '" height="' + H + '"/></clipPath>' +
      '<linearGradient id="fillG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="g0"/><stop offset="1" class="g1"/></linearGradient></defs>' +
      '<line class="c-base" x1="' + padX + '" x2="' + (W - padX) + '" y1="' + (H - padB) + '" y2="' + (H - padB) + '" stroke-width="1" vector-effect="non-scaling-stroke"/>' +
      '<path class="c-ghost" d="' + line + '" fill="none" stroke-width="2" vector-effect="non-scaling-stroke"/>' +
      '<g clip-path="url(#clipL)"><path d="' + area + '" fill="url(#fillG)"/>' +
      '<path class="c-line" d="' + line + '" fill="none" stroke-width="2.25" stroke-linecap="round" vector-effect="non-scaling-stroke"/></g>' +
      '<line id="cur" x1="0" x2="0" y1="0" y2="' + H + '" stroke-width="1" stroke-dasharray="3 3" vector-effect="non-scaling-stroke" visibility="hidden"/>' +
      '<circle id="halo" r="12" opacity=".18" visibility="hidden"/>' +
      '<circle id="dot" r="6" stroke-width="3" vector-effect="non-scaling-stroke" visibility="hidden"/>' +
      '</svg>';
    var cur = el.querySelector('#cur'), dot = el.querySelector('#dot'), halo = el.querySelector('#halo'), clip = el.querySelector('#clipRect');
    var bigv = document.getElementById('bigv'), bigl = document.getElementById('bigl'), wt = document.getElementById('weektop');
    function show(i) {
      if (i === null) {
        bigv.textContent = fmt(V.views);
        bigl.textContent = V.videos ? 'views on ' + V.videos + ' videos, ' + day(V.first) + ' to ' + day(V.last) : 'No videos';
        cur.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); halo.setAttribute('visibility', 'hidden');
        clip.setAttribute('width', W); wt.innerHTML = '';
        return;
      }
      var w = weeks[i];
      bigv.textContent = fmt(w.views);
      bigl.textContent = 'Week of ' + day(w.start) + ' · ' + (w.videos === 1 ? '1 video posted' : w.videos + ' videos posted');
      cur.setAttribute('x1', x(i)); cur.setAttribute('x2', x(i)); cur.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(w.views)); dot.setAttribute('visibility', 'visible');
      halo.setAttribute('cx', x(i)); halo.setAttribute('cy', y(w.views)); halo.setAttribute('visibility', 'visible');
      clip.setAttribute('width', x(i));
      el.setAttribute('data-week', w.start);
      var v = w.top && video(p, w.top);
      wt.innerHTML = complete(v)
        ? '<button class="weektop" data-video="' + v.id + '">' + thumb(v, true) + '<span class="t"><b>Top that week: @' + esc(v.handle) + ' ' + srcBadge(v) + '</b><span class="meta num">' + metaLine(v) + '</span></span></button>'
        : '<div class="weektop"><span class="t meta">No videos posted that week</span></div>';
    }
    var counting = false;
    function at(e) {
      counting = false;
      var r = el.getBoundingClientRect();
      var f = (e.clientX - r.left - r.width * padX / W) / (r.width * (W - 2 * padX) / W);
      show(Math.max(0, Math.min(n - 1, Math.round(f * (n - 1)))));
    }
    var down = false;
    el.addEventListener('pointerdown', function (e) { down = true; try { el.setPointerCapture(e.pointerId); } catch (x) {} at(e); });
    el.addEventListener('pointermove', function (e) { if (down || e.pointerType === 'mouse') at(e); });
    el.addEventListener('pointerup', function () { down = false; });
    el.addEventListener('pointercancel', function () { down = false; });
    show(null);
    // Count the headline number up to its real total on load; any touch on the chart stops it.
    if (V.views && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      var t0 = null; counting = true; bigv.textContent = '0';
      requestAnimationFrame(function step(ts) {
        if (!counting || !bigv.isConnected) return;
        t0 = t0 || ts;
        var k = Math.min(1, (ts - t0) / 700);
        bigv.textContent = fmt(k < 1 ? Math.round(V.views * (1 - Math.pow(1 - k, 3))) : V.views);
        if (k < 1) requestAnimationFrame(step); else counting = false;
      });
    }
  }

  /* ---------- verdict ---------- */
  function renderVerdict(p, when) {
    var recent = when === 'now';
    var lines = p[when].map(function (l) {
      var vs = l.sources.map(function (id) { return video(p, id); }).filter(complete);
      if (!vs.length) return '';
      var seen = {}, shown = [];
      vs.forEach(function (v) { var g = group(p, v); if (!seen[g.id]) { seen[g.id] = 1; shown.push(g); } });
      return '<li><p>' + esc(l.text) + '</p><div class="srcs">' + shown.map(function (v) {
        return '<button data-video="' + v.id + '" aria-label="Source: @' + esc(v.handle) + ' on ' + PLAT[v.platform] + '">' + thumb(v, true) + '</button>';
      }).join('') + '<span>' + (vs.length === 1 ? '1 video' : vs.length + ' videos') +
        (l.sold ? (l.sold >= vs.length ? ' · all from the place, brands or ads' : ' · ' + l.sold + ' from the place, brands or ads') : '') + '</span></div></li>';
    }).join('');
    var quotes = p.quotes.filter(function (q) { return q.recent === recent && complete(video(p, q.source)); }).map(function (q) {
      var v = video(p, q.source);
      return '<button class="quote" data-video="' + v.id + '">' + thumb(v, false) + '<span><p>“' + esc(q.text) + '”</p><span class="meta num">@' + esc(v.handle) + ' · ' + metaLine(v) + '</span> ' + srcBadge(v) + '</span></button>';
    }).join('');
    var vids = shown(p).filter(function (v) { return v.recent === recent; }).sort(function (a, b) { return b.views - a.views; });
    var cards = vids.filter(function (v) { return !v.dupOf; }).map(function (v) {
      var all = [v].concat(v.also || []), plats = [], views = 0;
      all.forEach(function (a) { views += a.views; if (plats.indexOf(PLAT[a.platform]) < 0) plats.push(PLAT[a.platform]); });
      return '<a class="card" href="' + esc(v.url) + '" target="_blank" rel="noopener">' +
        '<span class="thumb">' + tile(v) +
        (v.thumb ? '<img src="' + esc(v.thumb) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()">' : '') +
        '<span class="plat">' + plats.join(' + ') + '</span>' + srcBadge(v) + '<span class="views num">' + fmt(views) + ' views</span></span>' +
        '<span class="h">@' + esc(v.handle) + '</span><span class="d num">' + day(v.date) + (all.length > 1 ? ' · posted ' + all.length + ' times' : '') + '</span></a>';
    }).join('');
    var call = p.verdict ? p.call : 'No verdict yet';
    var summary = p.verdict ? p.summary : 'These are real videos about it from Oriane. We have not summarised them into a verdict yet.';
    app.innerHTML = topBar(p.name) +
      pill(p) +
      '<div class="call">' + esc(call) + '</div>' +
      '<p class="sub" style="margin:0;font-size:16px">' + esc(summary) + '</p>' +
      whoBlock(p) +
      '<div class="seg" role="tablist"><button role="tab" data-when="then" aria-selected="' + !recent + '">Then</button><button role="tab" data-when="now" aria-selected="' + recent + '">Now</button></div>' +
      '<p class="segnote">' + (recent ? 'Videos posted in the last ' + DATA.recentDays + ' days' : 'Videos posted more than ' + DATA.recentDays + ' days ago') + ' · ' + vids.length + ' videos</p>' +
      '<ul class="lines">' + lines + '</ul>' +
      (p.tags.length ? '<h2>Often mentioned</h2><div class="tags">' + p.tags.map(function (t) { return '<span class="tag">' + esc(t.tag) + ' <b class="num">' + t.count + '</b></span>'; }).join('') + '</div>' +
      '<p class="segnote">Number of videos, out of ' + p.stats.videos + ', that mention each one.</p>' : '') +
      (quotes ? '<h2>In their words</h2>' + quotes : '') +
      '<h2>The videos</h2>' + srcToggle() +
      (cards ? '<div class="grid">' + cards + '</div>' : '<p class="segnote">No visitor videos in this period.</p>') +
      '<p class="foot">Summary lines are written from the captions and transcripts of the videos shown under them. View counts are from Oriane on ' + day(DATA.builtAt) + '.</p>';
  }

  /* ---------- sheet ---------- */
  function openSheet(p, v) {
    sheet.innerHTML = '<div class="box" role="dialog" aria-modal="true"><div class="hd">' + thumb(v, true) +
      '<div class="t"><b>@' + esc(v.handle) + '</b><span class="meta num">' + metaLine(v) + '</span>' +
      (v.followers != null ? '<br><span class="meta num">' + fmt(v.followers) + ' followers</span>' : '') + '</div>' +
      '<button class="x" data-close aria-label="Close">×</button></div>' +
      (v.source ? '<p class="srcnote">' + srcBadge(v) + ' ' + SRC[v.source].sheet + (v.paidWord ? (v.source === 'paid' || v.source === 'promo' ? ' (“' + esc(v.paidWord) + '”)' : ': ' + esc(v.paidWord)) : '') + '</p>' : '') +
      flagBox(v) +
      (v.caption ? '<p class="cap">' + esc(v.caption) + '</p>' : '') +
      '<a class="cta" href="' + esc(v.url) + '" target="_blank" rel="noopener">Open on ' + PLAT[v.platform] + '</a>' +
      (v.also || []).map(function (a) {
        return '<a class="alt" href="' + esc(a.url) + '" target="_blank" rel="noopener">Also posted on ' + PLAT[a.platform] + ' · ' + fmt(a.views) + ' views</a>';
      }).join('') + '</div>';
    sheet.hidden = false;
  }
  function closeSheet() { sheet.hidden = true; sheet.innerHTML = ''; }

  /* ---------- router ---------- */
  function params() {
    var o = {};
    location.search.replace(/^\?/, '').split('&').forEach(function (kv) {
      if (!kv) return; var i = kv.indexOf('='); o[decodeURIComponent(i < 0 ? kv : kv.slice(0, i))] = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1));
    });
    return o;
  }
  function render() {
    closeSheet();
    var q = params(), p = q.place && place(q.place);
    if (!p) { document.title = 'Still Worth It?'; return renderSearch(); }
    document.title = p.name + ' · Still Worth It?';
    if (q.view === 'verdict') return renderVerdict(p, q.when === 'then' ? 'then' : 'now');
    renderPlace(p);
  }
  document.addEventListener('click', function (e) {
    var f = e.target.closest('[data-flag]');
    if (f) return vote(f.getAttribute('data-id'), f.getAttribute('data-flag'));
    var t = e.target.closest('[data-place],[data-back],[data-verdict],[data-when],[data-src],[data-video],[data-close]');
    if (e.target === sheet) return closeSheet();
    if (!t) return;
    var q = params();
    if (t.hasAttribute('data-close')) return closeSheet();
    if (t.hasAttribute('data-place')) return go({ place: t.getAttribute('data-place') });
    if (t.hasAttribute('data-verdict')) return go({ place: t.getAttribute('data-verdict'), view: 'verdict', src: q.src });
    if (t.hasAttribute('data-when')) {
      var y = window.scrollY;
      go({ place: q.place, view: 'verdict', when: t.getAttribute('data-when'), src: q.src }, true);
      return window.scrollTo(0, y);
    }
    if (t.hasAttribute('data-src')) {
      var y2 = window.scrollY;
      go({ place: q.place, view: q.view, when: q.when, src: t.getAttribute('data-src') }, true);
      return window.scrollTo(0, y2);
    }
    if (t.hasAttribute('data-back')) return q.view === 'verdict' ? go({ place: q.place, src: q.src }) : go({});
    if (t.hasAttribute('data-video')) { var p = place(q.place); var v = p && video(p, t.getAttribute('data-video')); if (complete(v)) openSheet(p, v); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
  window.addEventListener('popstate', render);

  fetch('data.json').then(function (r) { return r.json(); }).then(function (d) {
    DATA = d; render();
    // Crowd flags need server.py; on a plain static host this fails quietly and the buttons stay hidden.
    fetch('/api/flags').then(function (r) { if (!r.ok) throw r; return r.json(); })
      .then(function (f) { FLAGS = f; if (sheet.hidden) render(); }).catch(function () {});
  })
    .catch(function () { app.innerHTML = '<p class="empty"><b>Could not load the video data</b></p>'; });
})();
