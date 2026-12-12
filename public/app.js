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
    media: { badge: 'Media', sheet: 'Posted by a magazine, news or city-guide account' },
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
    { key: 'media', label: 'Media', of: ['media'] },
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
    if (t.flags.indexOf('promoHeavy') >= 0) notes.push(pct(t.soldShare) + ' of recent views are on posts by the place, brands, media, ads or promos, not regular visitors.');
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
    var sold = (s.venue || 0) + (s.tourism || 0) + (s.brand || 0) + (s.paid || 0) + (s.campaign || 0) + (s.promo || 0) + (s.media || 0);
    var pct = Math.round(100 * sold / total);
    if (pct < 5) return '<p class="share ok">Almost all of these views are on posts by regular visitors.</p>';
    return '<p class="share' + (pct >= 40 ? ' warn' : '') + '"><b class="num">' + pct + '%</b> of these views are on posts by the place itself, Dubai tourism accounts, brands, media, ads, campaigns or promos.</p>';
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
      '<header class="brand"><h1>Still Worth It?</h1>' +
      '<p class="sub">Is that viral Dubai place still worth going to? Answered from real TikTok, Instagram and YouTube videos.</p></header>' +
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
    // Places with a written verdict come first.
    list = list.filter(function (p) { return p.verdict; }).concat(list.filter(function (p) { return !p.verdict; }));
    var el = document.getElementById('results');
    if (!list.length) {
      el.innerHTML = '<div class="empty"><b>No videos about that place yet</b><span class="meta">Try one of the places above.</span></div>';
      return;
    }
    el.innerHTML = '<ul class="rows">' + list.map(function (p) {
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
  var RANGES = [['3M', 13], ['6M', 26], ['1Y', 52], ['All', 0]];
  function renderPlace(p) {
    var V = view(p), r = params().r || 'All', keep = 0;
    RANGES.forEach(function (x) { if (x[0] === r) keep = x[1]; });
    if (keep && V.weeks.length > keep) {
      V.weeks = V.weeks.slice(-keep);
      var from = V.weeks[0].start, vs = shown(p).filter(function (v) { return v.date >= from; });
      V.views = 0; vs.forEach(function (v) { V.views += v.views; });
      V.videos = vs.length; V.first = from;
    }
    var strip = shown(p).filter(function (v) { return v.thumb && !v.dupOf; }).sort(function (a, b) { return b.views - a.views; }).slice(0, 8).map(function (v) {
      return '<button class="shot" data-video="' + v.id + '" aria-label="@' + esc(v.handle) + ' on ' + PLAT[v.platform] + '">' + thumb(v, true) +
        '<span class="plat">' + PLAT[v.platform] + '</span><span class="views num">' + fmt(v.views) + '</span></button>';
    }).join('');
    app.innerHTML = topBar('Search') +
      '<div class="head"><div><h1>' + esc(p.name) + '</h1><p class="meta kind">' + esc(p.kind) + '</p></div>' + pill(p, 'both') + '</div>' +
      (strip ? '<div class="strip">' + strip + '</div>' : '') +
      (p.verdict ? '<button class="answer" data-verdict="' + p.slug + '"><span><b>' + esc(p.call) + '</b><span class="sub">' + esc(p.labelReason) + '</span></span>' +
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>'
        : '<p class="reason" id="reason">' + esc(p.labelReason) + '</p>') +
      '<div class="big"><div class="v num" id="bigv"></div><div class="l" id="bigl"></div></div>' +
      '<div class="chart" id="chart" role="img" aria-label="Views on videos posted each week"></div>' +
      '<div class="axis"><span>' + day(V.weeks[0].start) + '</span><span>' + day(V.weeks[V.weeks.length - 1].start) + '</span></div>' +
      '<div class="ranges" role="tablist" aria-label="Time range">' + RANGES.map(function (x) {
        return '<button role="tab" data-range="' + x[0] + '" aria-selected="' + (x[0] === r) + '">' + x[0] + '</button>';
      }).join('') + '</div>' +
      '<div id="weektop"></div>' +
      srcToggle() + shareLine(p) +
      '<div class="stats">' +
      '<div class="stat"><span>Peak month</span><b>' + esc(V.peakMonth) + '</b></div>' +
      '<div class="stat"><span>Last ' + DATA.recentDays + ' days</span><b class="num">' + V.recent + ' videos</b></div>' +
      '<div class="stat"><span>In total</span><b class="num">' + shown(p).length + ' videos</b></div></div>' +
      indexBlock(p) +
      '<p class="foot">Each point is the total views on the videos posted that week. Drag along the chart to see each week. "Visitors only" leaves out posts by the place itself, Dubai tourism accounts, other businesses, magazines and news pages, campaign posts, and posts marked #ad, sponsored, gifted or paid partnership. Counts are from Oriane on ' + day(DATA.builtAt) + '.</p>' +
      '<div class="ctabar"><button class="cta" data-verdict="' + p.slug + '">' + (p.verdict ? 'Is it still worth it?' : 'See the videos') + '</button></div>';
    chart(p, V);
    indexChart(p);
  }
  /* Every video Oriane has indexed that names the place, by month and platform. */
  var IDX = [['tiktok', '#17382F'], ['instagram', '#D0702B'], ['youtube', '#F3C98B']];
  function indexBlock(p) {
    if (!p.index || !p.index.length) return '';
    var n = 0, views = 0, per = {};
    p.index.forEach(function (m) { IDX.forEach(function (k) { n += m[k[0]].videos; views += m[k[0]].views; per[k[0]] = (per[k[0]] || 0) + m[k[0]].videos; }); });
    return '<h2>Across all three feeds</h2>' +
      '<p class="segnote">Every video Oriane has indexed that names this place, not only the ones shown here.</p>' +
      '<div class="big"><div class="v num" id="idxv">' + fmt(views) + '</div><div class="l" id="idxl">views on ' + n.toLocaleString('en') + ' videos since ' + monthLabel(p.index[0].month) + '</div></div>' +
      '<div class="chart idx" id="idx" role="img" aria-label="Views on videos posted each month, by platform"></div>' +
      '<div class="axis"><span>' + monthLabel(p.index[0].month) + '</span><span>' + monthLabel(p.index[p.index.length - 1].month) + '</span></div>' +
      '<div class="legend">' + IDX.map(function (k) {
        return '<span><i style="background:' + k[1] + '"></i>' + PLAT[k[0]] + ' <b class="num" data-idx="' + k[0] + '">' + per[k[0]].toLocaleString('en') + '</b></span>';
      }).join('') + '</div>' +
      '<p class="foot">Matched on the caption or hashtags naming the place. Not checked by hand, so a few unrelated videos are counted.</p>';
  }
  function monthLabel(ym) {
    return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(ym.slice(5)) - 1] + ' ' + ym.slice(0, 4);
  }
  function indexChart(p) {
    var el = document.getElementById('idx');
    if (!el) return;
    var W = 390, H = 140, padX = 16, ms = p.index, n = ms.length, bw = (W - 2 * padX) / n;
    function tot(m) { return m.tiktok.views + m.instagram.views + m.youtube.views; }
    var max = Math.max.apply(null, ms.map(tot)) || 1, svg = '';
    ms.forEach(function (m, i) {
      var y = H;
      IDX.forEach(function (k) {
        var h = (H - 8) * m[k[0]].views / max;
        if (!h) return;
        y -= h;
        svg += '<rect class="b" data-i="' + i + '" x="' + (padX + i * bw + 1).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(1, bw - 2).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + k[1] + '"/>';
      });
    });
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' + svg + '</svg>';
    var v = document.getElementById('idxv'), l = document.getElementById('idxl'), v0 = v.textContent, l0 = l.textContent;
    var leg = {}, leg0 = {};
    IDX.forEach(function (k) { leg[k[0]] = document.querySelector('[data-idx=' + k[0] + ']'); leg0[k[0]] = leg[k[0]].textContent; });
    function show(i) {
      [].forEach.call(el.querySelectorAll('.b'), function (r) { r.style.opacity = i === null || Number(r.getAttribute('data-i')) === i ? 1 : .25; });
      if (i === null) { v.textContent = v0; l.textContent = l0; IDX.forEach(function (k) { leg[k[0]].textContent = leg0[k[0]]; }); return; }
      var m = ms[i], c = m.tiktok.videos + m.instagram.videos + m.youtube.videos;
      v.textContent = fmt(tot(m));
      l.textContent = monthLabel(m.month) + ' · ' + (c === 1 ? '1 video posted' : c.toLocaleString('en') + ' videos posted');
      IDX.forEach(function (k) { leg[k[0]].textContent = m[k[0]].videos.toLocaleString('en'); });
    }
    function at(e) {
      var r = el.getBoundingClientRect();
      show(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width * W - padX) / bw))));
    }
    var down = false;
    el.addEventListener('pointerdown', function (e) { down = true; try { el.setPointerCapture(e.pointerId); } catch (x) {} at(e); });
    el.addEventListener('pointermove', function (e) { if (down || e.pointerType === 'mouse') at(e); });
    el.addEventListener('pointerup', function () { down = false; });
    el.addEventListener('pointercancel', function () { down = false; });
    el.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') show(null); });
  }
  function chart(p, V) {
    var el = document.getElementById('chart');
    var W = 390, H = 220, padT = 16, padB = 12, padX = 16;
    var weeks = V.weeks, n = weeks.length;
    var max = Math.max.apply(null, weeks.map(function (w) { return w.views; })) || 1;
    function x(i) { return padX + (W - 2 * padX) * (n === 1 ? 0.5 : i / (n - 1)); }
    function y(v) { return padT + (H - padT - padB) * (1 - v / max); }
    var pts = weeks.map(function (w, i) { return x(i).toFixed(1) + ',' + y(w.views).toFixed(1); });
    var line = 'M' + pts.join(' L');
    var area = line + ' L' + x(n - 1).toFixed(1) + ',' + (H - padB) + ' L' + x(0).toFixed(1) + ',' + (H - padB) + ' Z';
    el.innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' +
      '<defs><clipPath id="clipL"><rect id="clipRect" x="0" y="0" width="' + W + '" height="' + H + '"/></clipPath></defs>' +
      '<line x1="' + padX + '" x2="' + (W - padX) + '" y1="' + (H - padB) + '" y2="' + (H - padB) + '" stroke="#E4E4E4" stroke-width="1" vector-effect="non-scaling-stroke"/>' +
      '<path d="' + line + '" fill="none" stroke="#E4E4E4" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>' +
      '<g clip-path="url(#clipL)"><path d="' + area + '" fill="#00B86B" opacity=".12"/>' +
      '<path d="' + line + '" fill="none" stroke="#00B86B" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></g>' +
      '<line id="cur" x1="0" x2="0" y1="0" y2="' + H + '" stroke="#8A8A8A" stroke-width="1" stroke-dasharray="3 3" vector-effect="non-scaling-stroke" visibility="hidden"/>' +
      '<circle id="halo" r="12" fill="#00B86B" opacity=".18" visibility="hidden"/>' +
      '<circle id="dot" r="6" fill="#00B86B" stroke="#fff" stroke-width="3" vector-effect="non-scaling-stroke" visibility="hidden"/>' +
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
      moodBlock(p) +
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

  /* What the comments under the videos say, where Oriane scored them. */
  function moodOf(v) { return typeof v.mood !== 'number' ? null : v.mood >= 0.5 ? 'pos' : v.mood <= -0.25 ? 'neg' : 'mix'; }
  var MOOD = { pos: 'mostly positive', mix: 'mixed', neg: 'mostly negative' };
  function moodBlock(p) {
    var vs = shown(p).filter(function (v) { return moodOf(v); });
    if (vs.length < 5) return '';
    var n = { pos: 0, mix: 0, neg: 0 }, comments = 0;
    vs.forEach(function (v) { n[moodOf(v)]++; comments += v.comments || 0; });
    var odd = vs.filter(function (v) { return moodOf(v) !== 'pos'; }).sort(function (a, b) { return a.mood - b.mood; }).slice(0, 4);
    return '<h2>What the comments say</h2>' +
      '<div class="moodbar"><i class="pos" style="flex:' + n.pos + '"></i><i class="mix" style="flex:' + n.mix + '"></i><i class="neg" style="flex:' + n.neg + '"></i></div>' +
      '<p class="segnote num">' + n.pos + ' mostly positive · ' + n.mix + ' mixed · ' + n.neg + ' mostly negative. Oriane scored the comments under ' + vs.length + ' of these videos, ' + comments.toLocaleString('en') + ' comments in total.</p>' +
      (odd.length ? '<div class="srcs">' + odd.map(function (v) {
        return '<button data-video="' + v.id + '" aria-label="Comments ' + MOOD[moodOf(v)] + ': @' + esc(v.handle) + '">' + thumb(v, true) + '</button>';
      }).join('') + '<span>where the comments were not mostly positive</span></div>' : '');
  }

  /* ---------- sheet ---------- */
  function openSheet(p, v) {
    sheet.innerHTML = '<div class="box" role="dialog" aria-modal="true"><div class="hd">' + thumb(v, true) +
      '<div class="t"><b>@' + esc(v.handle) + '</b><span class="meta num">' + metaLine(v) + '</span>' +
      (v.followers != null ? '<br><span class="meta num">' + fmt(v.followers) + ' followers</span>' : '') + '</div>' +
      '<button class="x" data-close aria-label="Close">×</button></div>' +
      (v.source ? '<p class="srcnote">' + srcBadge(v) + ' ' + SRC[v.source].sheet + (v.paidWord ? (v.source === 'paid' || v.source === 'promo' ? ' (“' + esc(v.paidWord) + '”)' : ': ' + esc(v.paidWord)) : '') + '</p>' : '') +
      flagBox(v) +
      (moodOf(v) ? '<p class="srcnote mood"><i class="' + moodOf(v) + '"></i>Comments under it read ' + MOOD[moodOf(v)] + (v.comments ? ' · ' + v.comments.toLocaleString('en') + ' comments' : '') + '</p>' : '') +
      (v.caption ? '<p class="cap">' + esc(v.caption) + '</p>' : '') +
      '<a class="cta" href="' + esc(v.url) + '" target="_blank" rel="noopener">Open on ' + PLAT[v.platform] + '</a>' +
      (v.also || []).map(function (a) {
        return '<a class="alt" href="' + esc(a.url) + '" target="_blank" rel="noopener">Also posted on ' + PLAT[a.platform] + ' · ' + fmt(a.views) + ' views</a>';
      }).join('') + '</div>';
    sheet.hidden = false;
  }
  function closeSheet() { sheet.hidden = true; sheet.innerHTML = ''; }

  /* ---------- hype bubbles (devina-ui prototype) ----------
     Each place is a bubble sized by the last 60 days of views. The solid core is the share
     of those views from regular visitors; the haze around it is ads, brand and promo posts.
     Tapping a bubble lets the haze out and shows a gauge from "Mostly hype" to "Real deal". */
  var HUE = { Rising: '#12B76A', Steady: '#2E7CF6', Seasonal: '#8B5CF6', Cooling: '#F59E0B', Peaked: '#EF4444', None: '#9CA3AF' };
  function buzz(p) {
    var t = p.trust || {};
    if (t.recentViews) return { views: t.recentViews, real: (t.recentSplit.visitor || 0) / t.recentViews, recent: true };
    var s = p.stats.split || {}, all = p.stats.views || 1;
    return { views: 0, real: (s.visitor || 0) / all, recent: false };
  }
  function realWord(x) { return x >= 0.7 ? 'Real deal' : x >= 0.4 ? 'Mixed' : 'Mostly hype'; }
  function shaky(p) { var t = p.trust || {}; return (t.flags || []).indexOf('thin') >= 0; }

  // Greedy circle packing: biggest first, each next one as high up as it fits.
  function pack(items, W) {
    var gap = 10, placed = [];
    items.forEach(function (it, i) {
      var R = it.r + 18, half = Math.max(it.r, 58); // room for the name under the bubble
      if (!i) { it.x = W / 2; it.y = R; placed.push(it); return; }
      var best = null;
      placed.forEach(function (o) {
        for (var a = 0; a < 360; a += 10) {
          var d = o.r + 18 + R + gap, x = o.x + d * Math.cos(a * Math.PI / 180), y = o.y + d * Math.sin(a * Math.PI / 180);
          if (x - half < 0 || x + half > W || y - R < 0) continue;
          var ok = placed.every(function (q) { return Math.hypot(q.x - x, q.y - y) >= q.r + 18 + R + gap; });
          if (ok && (!best || y < best.y - 0.5 || (Math.abs(y - best.y) < 0.5 && Math.abs(x - W / 2) < Math.abs(best.x - W / 2)))) best = { x: x, y: y };
        }
      });
      it.x = best ? best.x : W / 2; it.y = best ? best.y : R; placed.push(it);
    });
    return Math.max.apply(null, placed.map(function (o) { return o.y + o.r + 30; }));
  }

  function bubblesHead() {
    return '<header class="hb-head"><h1>Still worth it?</h1><p>Each bubble is a viral Dubai spot, sized by the buzz in the last ' + DATA.recentDays + ' days. Tap one to let the hype out.</p></header>';
  }
  function showChip() {
    var row = app.querySelector('.hb-cats'), sel = row && row.querySelector('[aria-selected=true]');
    if (sel) row.scrollLeft = sel.offsetLeft - (row.clientWidth - sel.offsetWidth) / 2;
  }
  function renderBubbles() {
    var W = Math.min(app.clientWidth || 358, 448) - 32;
    var cat = params().cat || '', cats = DATA.categories || [];
    var inCat = function (p) { return !cat || (p.categories || []).indexOf(cat) >= 0; };
    var chips = '<div class="hb-cats" role="tablist" aria-label="Categories">' +
      [{ key: '', label: 'All' }].concat(cats).map(function (c) {
        var n = DATA.places.filter(function (p) { return !c.key || (p.categories || []).indexOf(c.key) >= 0; }).length;
        return '<button role="tab" data-cat="' + c.key + '" aria-selected="' + (c.key === cat) + '"' + (n ? '' : ' class="empty"') + '>' + esc(c.label) + ' <span class="num">' + n + '</span></button>';
      }).join('') + '</div>';
    var list = DATA.places.filter(inCat).map(function (p) { return { p: p, b: buzz(p) }; });
    if (!list.length) {
      var label = (cats.filter(function (c) { return c.key === cat; })[0] || {}).label || cat;
      app.innerHTML = '<div class="hype">' + bubblesHead() + chips +
        '<div class="hb-empty"><b>Nothing trending in ' + esc(label) + ' yet</b><span>We have not pulled videos for this category. Pick another one, or check back after the next update.</span></div></div>';
      return showChip();
    }
    var max = Math.max.apply(null, list.map(function (x) { return x.b.views; })) || 1;
    list.forEach(function (x) { x.r = 30 + (W * 0.26 - 30) * Math.pow(x.b.views / max, 0.4); });
    list.sort(function (a, b) { return b.r - a.r; });
    var H = pack(list, W);
    app.innerHTML = '<div class="hype">' + bubblesHead() + chips +
      '<label class="hb-search"><input id="hbq" type="search" placeholder="' + (cat ? 'Find in this category' : 'Find a place') + '" autocomplete="off" aria-label="Find a place"></label>' +
      '<div class="hb-field" style="height:' + H + 'px">' + list.map(function (x, i) {
        var p = x.p, core = Math.max(0.18, Math.sqrt(x.b.real)), c = HUE[p.verdict ? p.label : 'None'] || HUE.None;
        return '<button class="hb' + (shaky(p) ? ' thin' : '') + '" data-pop="' + p.slug + '" data-name="' + esc((p.name + ' ' + p.kind).toLowerCase()) + '" aria-label="' + esc(p.name) + ', ' + Math.round(x.b.real * 100) + '% real visitors"' +
          ' style="--r:' + x.r.toFixed(1) + 'px;--c:' + c + ';--core:' + core.toFixed(3) + ';left:' + (x.x - x.r).toFixed(1) + 'px;top:' + (x.y - x.r - 12).toFixed(1) + 'px;animation-delay:-' + (i * 0.7).toFixed(1) + 's">' +
          '<span class="hb-shell"></span><span class="hb-core"></span>' +
          '<span class="hb-pct num">' + Math.round(x.b.real * 100) + '%' + (shaky(p) ? '?' : '') + '</span>' +
          '<span class="hb-name">' + esc(p.name) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="hb-key"><span><i class="k-core"></i>Real visitors</span><span><i class="k-shell"></i>Ads, brands and promos</span><span class="hb-key-n">% = real share · ? = too few visitors to be sure</span></div>' +
      '<button class="hb-list" data-list>Show as a list</button></div>';
    showChip();
    var q = document.getElementById('hbq');
    q.addEventListener('input', function () {
      var t = q.value.trim().toLowerCase();
      app.querySelectorAll('.hb').forEach(function (b) { b.classList.toggle('dim', !!t && b.getAttribute('data-name').indexOf(t) < 0); });
    });
  }

  function gauge(x, wobble) {
    // Half circle, left = mostly hype, right = real deal.
    var R = 120, cx = 140, cy = 132;
    if (wobble) x = Math.min(0.94, Math.max(0.06, x)); // keep the trembling needle on the arc
    function pt(f, r) { var a = Math.PI * (1 - f); return (cx + r * Math.cos(a)).toFixed(1) + ',' + (cy - r * Math.sin(a)).toFixed(1); }
    function arc(f0, f1, col) { return '<path d="M' + pt(f0, R) + ' A' + R + ' ' + R + ' 0 0 1 ' + pt(f1, R) + '" stroke="' + col + '" stroke-width="16" fill="none" stroke-linecap="butt"/>'; }
    return '<div class="hb-gauge' + (wobble ? ' wobble' : '') + '" style="--deg:' + (x * 180 - 90).toFixed(1) + 'deg">' +
      '<svg viewBox="0 0 280 150" aria-hidden="true">' + arc(0, 0.398, '#FCA5A5') + arc(0.402, 0.698, '#FCD34D') + arc(0.702, 1, '#86EFAC') +
      '<g class="needle"><line x1="' + cx + '" y1="' + cy + '" x2="' + cx + '" y2="' + (cy - R + 10) + '" stroke="#111" stroke-width="4" stroke-linecap="round"/><circle cx="' + cx + '" cy="' + cy + '" r="9" fill="#111"/></g></svg>' +
      '<div class="hb-gl"><span>Mostly hype</span><span>Real deal</span></div></div>';
  }

  function renderPop(p) {
    var b = buzz(p), t = p.trust || {}, c = HUE[p.verdict ? p.label : 'None'] || HUE.None, core = Math.max(0.18, Math.sqrt(b.real));
    var notes = [];
    if (shaky(p)) notes.push('Only ' + t.voices + ' regular visitor' + (t.voices === 1 ? '' : 's') + ' posted lately, so the needle can’t settle.');
    if (t.oneVoice) notes.push('@' + t.oneVoice.handle + ' posted ' + t.oneVoice.videos + ' of the ' + t.oneVoice.of + ' recent videos.');
    if ((t.flags || []).indexOf('trendShift') >= 0) notes.push('Without ads and brand posts the trend reads ' + t.labelVisitors + ', not ' + t.labelAll + '.');
    var bubbles = '';
    for (var i = 0; i < 14; i++) bubbles += '<i style="--a:' + (i * 360 / 14 + (i % 3) * 7) + 'deg;--d:' + (60 + (i * 37) % 70) + 'px;--s:' + (6 + (i * 5) % 10) + 'px;animation-delay:' + (0.55 + (i % 5) * 0.04) + 's"></i>';
    app.innerHTML = '<div class="hype pop">' + topBar('All places') +
      '<h1 class="pop-name">' + esc(p.name) + '</h1><p class="pop-kind">' + esc(p.kind) + '</p>' +
      '<div class="pop-stage" style="--c:' + c + ';--core:' + core.toFixed(3) + '">' +
      '<span class="pop-shell"></span><span class="pop-core"><b>' + esc(p.verdict ? p.call : 'No verdict yet') + '</b></span><span class="pop-air">' + bubbles + '</span></div>' +
      '<div class="pop-read">' + gauge(b.real, shaky(p)) +
      '<p class="pop-score"><b class="num">' + Math.round(b.real * 100) + '%</b> of ' + (b.recent ? 'the last ' + DATA.recentDays + ' days’' : 'all') + ' views are on posts by regular visitors. <span>' + realWord(b.real) + (shaky(p) ? ', but shaky' : '') + '.</span></p>' +
      (p.verdict ? '<p class="pop-sum">' + esc(p.summary) + '</p>' : '') +
      (notes.length ? '<ul class="pop-notes">' + notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="pop-go"><button class="cta" data-verdict="' + p.slug + '">' + (p.verdict ? 'See the videos behind it' : 'See the videos') + '</button>' +
      '<button class="pop-alt" data-place="' + p.slug + '">See the trend</button></div></div></div>';
  }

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
    // The bubble screens drop the receipt frame (devina-ui prototype).
    document.body.classList.toggle('hype-mode', (!p && !q.list) || (!!p && q.view === 'pop'));
    if (!p) { document.title = 'Still Worth It?'; return q.list ? renderSearch() : renderBubbles(); }
    document.title = p.name + ' · Still Worth It?';
    if (q.view === 'verdict') return renderVerdict(p, q.when === 'then' ? 'then' : 'now');
    if (q.view === 'pop') return renderPop(p);
    renderPlace(p);
  }
  document.addEventListener('click', function (e) {
    var f = e.target.closest('[data-flag]');
    if (f) return vote(f.getAttribute('data-id'), f.getAttribute('data-flag'));
    var hb = e.target.closest('[data-pop],[data-list]');
    if (hb) return hb.hasAttribute('data-list') ? go({ list: '1' }) : go({ place: hb.getAttribute('data-pop'), view: 'pop', cat: params().cat });
    var ct = e.target.closest('[data-cat]');
    if (ct) return go({ cat: ct.getAttribute('data-cat') }, true);
    var t = e.target.closest('[data-place],[data-back],[data-verdict],[data-when],[data-src],[data-range],[data-video],[data-close]');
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
    if (t.hasAttribute('data-range')) {
      var y3 = window.scrollY;
      go({ place: q.place, src: q.src, r: t.getAttribute('data-range') }, true);
      return window.scrollTo(0, y3);
    }
    if (t.hasAttribute('data-src')) {
      var y2 = window.scrollY;
      go({ place: q.place, view: q.view, when: q.when, src: t.getAttribute('data-src'), r: q.r }, true);
      return window.scrollTo(0, y2);
    }
    if (t.hasAttribute('data-back')) return q.view === 'pop' || !q.place ? go({ cat: q.cat }) : go({ place: q.place, view: 'pop', cat: q.cat });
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
