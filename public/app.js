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
    var lb = p.verdict ? p.label : (p.trust && p.trust.labelAll) || 'Steady';
    var trend = '<span class="pill ' + esc(lb) + '">' + esc(lb) + '</span>';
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
      '<header class="brand compact"><h1>Find a place</h1>' +
      '<p class="sub">Is that viral Dubai place still worth going to? Answered from real TikTok, Instagram and YouTube videos.</p></header>' +
      '<label class="search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
      '<input id="q" type="search" placeholder="Search a place" autocomplete="off" aria-label="Search a place"></label>' +
      '<div class="chips" id="chips">' + chips + '</div>' +
      '<div id="results"></div>' + nav('search');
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
    var fq = params().from;
    app.innerHTML = topBar(fq === 'heat' ? 'Hype map' : fq === 'feed' ? 'Feed' : fq === 'bubbles' ? 'Back' : 'Search') +
      '<div class="head"><div><h1>' + esc(p.name) + '</h1><p class="meta kind">' + esc(p.kind) + '</p></div>' + pill(p, 'both') + '</div>' +
      (strip ? '<div class="strip">' + strip + '</div>' : '') +
      (p.verdict ? '<button class="answer" data-verdict="' + p.slug + '"><span><b>' + esc(p.call) + '</b><span class="sub">' + esc(p.labelReason) + '</span></span>' +
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>'
        : '<p class="reason" id="reason">' + esc(p.labelReason) + '</p>') +
      '<section class="panel"><div class="big"><div class="k">Views</div><div class="v num" id="bigv"></div><div class="l" id="bigl"></div></div>' +
      '<div class="chart" id="chart" role="img" aria-label="Views on videos posted each week"></div>' +
      '<div class="axis"><span>' + day(V.weeks[0].start) + '</span><span>' + day(V.weeks[V.weeks.length - 1].start) + '</span></div>' +
      '<div class="ranges" role="tablist" aria-label="Time range">' + RANGES.map(function (x) {
        return '<button role="tab" data-range="' + x[0] + '" aria-selected="' + (x[0] === r) + '">' + x[0] + '</button>';
      }).join('') + '</div>' +
      '<div id="weektop"></div>' +
      '</section>' +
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
    var a = auto(p), call = a.call, summary = a.sum;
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

  /* ---------- categories (from data.json) and the hype map ---------- */
  // Categories and each place's categories come from scripts/build_app.py. A category with no
  // places shows an empty state: every number in the app comes from real Oriane videos.
  var ICONS = {
    all: '<path d="M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2.5 1.2-4 2.5-5 .1 2 1 3 2 3.2C11 8 11 5 12 2z"/>',
    food: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 1-3 3.5-3 6.5V13h3v8"/>',
    attractions: '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 8v8" stroke-dasharray="2 2"/>',
    shopping: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    popups: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/><circle cx="12" cy="12" r="2.5"/>',
    nightlife: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    beaches: '<circle cx="12" cy="9" r="4"/><path d="M2 18c2.5 0 2.5-1.5 5-1.5s2.5 1.5 5 1.5 2.5-1.5 5-1.5 2.5 1.5 5 1.5"/>'
  };
  var ALL = { key: '', name: 'All', icon: ICONS.all };
  function cats() {
    return (DATA.categories || []).map(function (c) { return { key: c.key, name: c.label, icon: ICONS[c.key] || ICONS.all }; });
  }
  function cat(key) {
    var cs = cats();
    for (var i = 0; i < cs.length; i++) if (cs[i].key === key) return cs[i];
    return ALL;
  }
  function catPlaces(c) {
    return DATA.places.filter(function (p) { return !c.key || (p.categories || []).indexOf(c.key) >= 0; });
  }
  function catIcon(c) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + c.icon + '</svg>'; }
  var MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // The 12 months up to the month the data was pulled, as "YYYY-MM".
  function months() {
    var y = Number(DATA.builtAt.slice(0, 4)), m = Number(DATA.builtAt.slice(5, 7)), out = [];
    for (var i = 11; i >= 0; i--) {
      var mm = m - i, yy = y; while (mm < 1) { mm += 12; yy--; }
      out.push(yy + '-' + (mm < 10 ? '0' : '') + mm);
    }
    return out;
  }
  // Views and video count per posting month, from every complete video of the place.
  function byMonth(p) {
    var o = {};
    p.videos.forEach(function (v) {
      if (!complete(v)) return;
      var k = v.date.slice(0, 7), c = o[k] || (o[k] = { views: 0, videos: 0 });
      c.views += v.views; c.videos++;
    });
    return o;
  }
  function recentViews(p) {
    var s = 0; p.videos.forEach(function (v) { if (complete(v) && v.recent) s += v.views; }); return s;
  }
  function hottest(ps) { return ps.slice().sort(function (a, b) { return recentViews(b) - recentViews(a) || b.stats.views - a.stats.views; }); }
  // Heat level 0 (no videos) to 6 (the most hype in view), on a log scale:
  // each step down is roughly a 3x drop from the hottest month.
  function level(v, max) {
    if (!v || !max) return 0;
    var t = 1 + Math.log10(v / max) / 3;
    return Math.max(1, Math.min(6, Math.ceil(t * 6)));
  }
  function monthName(k) { return MONTH[Number(k.slice(5)) - 1] + ' ' + k.slice(0, 4); }
  function legend() {
    return '<div class="hlegend"><span>Less</span>' + [1, 2, 3, 4, 5, 6].map(function (l) { return '<i class="h' + l + '"></i>'; }).join('') +
      '<span>Most hype</span><span class="hl-none"><i class="h0"></i>None</span></div>';
  }
  function emptyCat(c, attr) {
    return '<div class="hcard hempty"><span class="cic">' + catIcon(c) + '</span><b>Nothing trending in ' + esc(c.name) + ' yet</b>' +
      '<p>We have not pulled videos for this category. Everything here comes from real videos, so we do not fill the gap with guesses.</p>' +
      '<button class="ghost" ' + attr + '="">See everything</button></div>';
  }

  function heatTabs(c, attr) {
    return '<div class="chips tabs" role="tablist">' + [ALL].concat(cats()).map(function (x) {
      return '<button class="chip' + (catPlaces(x).length ? '' : ' off') + '" role="tab" ' + attr + '="' + x.key + '" aria-selected="' + (x.key === c.key) + '">' + esc(x.name) + '</button>';
    }).join('') + '</div>';
  }
  function renderHeat(key) {
    var c = cat(key);
    app.innerHTML =
      '<h1 class="ptitle">Hype map</h1>' +
      '<p class="reason">Who is hot now, who peaked and who went quiet, over the last 12 months.</p>' +
      heatTabs(c, 'data-heat') + heatTable(c, true, 'data-heat') + nav('heat');
    var sel = app.querySelector('.tabs [aria-selected=true]');
    if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  // Hype map for one category: a ranked row per place with its 12-month curve, peak marked, and where it stands now.
  function heatTable(c, withFoot, attr) {
    var ms = months(), ps = catPlaces(c);
    if (!ps.length) return emptyCat(c, attr);
    var rows = hottest(ps).map(function (p) { return { p: p, b: byMonth(p), r: recentViews(p) }; });
    var shown = withFoot ? rows : rows.slice(0, 6), W = 150, H = 40;
    var body = shown.map(function (r, n) {
      var vals = ms.map(function (k) { return r.b[k] ? r.b[k].views : 0; }), pk = 0;
      vals.forEach(function (v, i) { if (v > vals[pk]) pk = i; });
      var max = vals[pk] || 1, pts = vals.map(function (v, i) { return [i * W / 11, H - 3 - (H - 9) * v / max]; });
      var d = 'M' + pts[0][0] + ',' + pts[0][1].toFixed(1);
      for (var i = 1; i < pts.length; i++) { var mx = (pts[i - 1][0] + pts[i][0]) / 2; d += ' C' + mx.toFixed(1) + ',' + pts[i - 1][1].toFixed(1) + ' ' + mx.toFixed(1) + ',' + pts[i][1].toFixed(1) + ' ' + pts[i][0].toFixed(1) + ',' + pts[i][1].toFixed(1); }
      // Now = views in the recent window against the peak month.
      var ratio = Math.min(1, r.r / max), st;
      if (!vals[pk]) st = ['none', 'No videos this year', ''];
      else if (pk >= 10) st = ['hot', 'Peaking now', 'Biggest month: ' + MONTH[+ms[pk].slice(5) - 1] + '.'];
      else if (ratio >= 0.5) st = ['warm', 'Still near its peak', 'Peaked in ' + MONTH[+ms[pk].slice(5) - 1] + '.'];
      else if (ratio > 0) st = ['cool', 'Down ' + Math.round((1 - ratio) * 100) + '% from its peak', 'Peaked in ' + MONTH[+ms[pk].slice(5) - 1] + '.'];
      else st = ['gone', 'Gone quiet', 'Peaked in ' + MONTH[+ms[pk].slice(5) - 1] + '. No videos in the last ' + DATA.recentDays + ' days.'];
      var col = { hot: '#C2461A', warm: '#C9962B', cool: '#5F7F9A', gone: '#A39E8D', none: '#A39E8D' }[st[0]];
      return '<button class="hm-row" data-place="' + r.p.slug + '" style="--c:' + col + ';--i:' + n + '" aria-label="' + esc(r.p.name + ': ' + st[1] + '. ' + st[2]) + '">' +
        '<span class="hm-rank num">' + (n + 1) + '</span>' +
        '<span class="hm-txt"><b>' + esc(r.p.name) + '</b><span class="hm-st">' + st[1] + '</span><span class="hm-sub">' + st[2] + (r.r ? ' ' + fmt(r.r) + ' views lately.' : '') + '</span></span>' +
        '<svg class="hm-spark" viewBox="0 -4 ' + W + ' ' + (H + 4) + '" aria-hidden="true"><path class="hm-area" d="' + d + ' L' + W + ',' + H + ' L0,' + H + ' Z"/><path class="hm-line" pathLength="1" d="' + d + '"/>' +
        (vals[pk] ? '<circle class="hm-peak" cx="' + pts[pk][0].toFixed(1) + '" cy="' + pts[pk][1].toFixed(1) + '" r="3.5"/>' : '') + '</svg></button>';
    }).join('');
    var axis = '<div class="hm-axis"><span>' + MON[+ms[0].slice(5) - 1] + ' ' + ms[0].slice(2, 4) + '</span><span>' + MON[+ms[11].slice(5) - 1] + ' ' + ms[11].slice(2, 4) + '</span></div>';
    return '<div class="hcard hm">' + axis + body +
      (!withFoot && rows.length > shown.length ? '<button class="hm-more" data-go="heat">See all ' + rows.length + ' places</button>' : '') +
      '<p class="hm-key"><i></i>dot = peak month, “lately” = last ' + DATA.recentDays + ' days. Each curve is that place’s own 12 months, tallest at its own peak.</p></div>' +
      (withFoot ? '<p class="foot">Curves are views on videos about each place by the month they were posted, from the videos we pulled (the most viewed and the most recent for each place). Ranked by views in the last ' + DATA.recentDays + ' days. Tap a row to open the place.</p>' : '');
  }
  function showCell(b) {
    var info = document.getElementById('hinfo');
    if (!info) return;
    app.querySelectorAll('.hc.on').forEach(function (x) { x.classList.remove('on'); });
    b.classList.add('on');
    info.textContent = b.getAttribute('data-cell');
  }
  document.addEventListener('pointerover', function (e) {
    var b = e.target.closest && e.target.closest('.hc');
    if (b && e.pointerType === 'mouse') showCell(b);
  });

  /* ---------- home: a social feed. Categories across the top, the hype map as the featured post ---------- */
  function topVideo(p) {
    var ranked = p.videos.filter(complete).sort(function (a, b) { return b.views - a.views; });
    return ranked.filter(function (v) { return v.thumb && !v.source; })[0] || ranked.filter(function (v) { return v.thumb; })[0] || ranked[0];
  }
  function logo() {
    return '<span class="logo" aria-hidden="true"><svg viewBox="0 0 32 32" width="18" height="18"><path d="M5 22l6-8 5 4 6-10 5 6" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  }
  function nav(active) {
    var items = [
      ['home', '', 'Bubbles', '<circle cx="9" cy="14" r="6"/><circle cx="17.5" cy="7" r="3.5"/>'],
      ['feed', 'feed', 'Feed', '<rect x="4" y="3" width="16" height="11" rx="2.5"/><path d="M4 18h16M4 21h10"/>'],
      ['heat', 'heat', 'Hype map', '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>'],
      ['search', 'search', 'Search', '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>']
    ];
    return '<nav class="bnav">' + items.map(function (it) {
      return '<button data-nav="' + it[1] + '"' + (it[0] === active ? ' aria-current="page"' : '') + ' aria-label="' + it[2] + '"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + it[3] + '</svg><span>' + it[2] + '</span></button>';
    }).join('') + '</nav>';
  }
  // Where the category row sits, so switching category keeps it in view.
  function catTop() {
    var row = app.querySelector('.cats'), bar = app.querySelector('.appbar');
    return row ? Math.max(0, row.offsetTop - (bar ? bar.offsetHeight : 0)) : 0;
  }
  function post(p, ms, i) {
    var v = topVideo(p), r = recentViews(p), b = byMonth(p);
    var vals = ms.map(function (k) { return b[k] ? b[k].views : 0; }), mx = Math.max.apply(null, vals);
    var names = (p.categories || []).map(function (k) { return cat(k).name; });
    return '<article class="post" style="--i:' + Math.min(i, 6) + '">' +
      '<header class="ph"><button class="pav" data-place="' + p.slug + '">' + thumb(v, i < 3) + '</button>' +
      '<button class="pn" data-place="' + p.slug + '"><b>' + esc(p.name) + '</b><span>' + esc(p.kind) + '</span></button>' +
      (p.verdict ? '<span class="pill ' + esc(p.label) + '">' + esc(p.label) + '</span>' : '<span class="pill None">New</span>') + '</header>' +
      '<button class="media" data-place="' + p.slug + '" aria-label="Open ' + esc(p.name) + '">' + thumb(v, i < 2) +
      (names.length ? '<span class="mtag">' + esc(names[0]) + '</span>' : '') +
      '<span class="mby">@' + esc(v.handle) + ' · ' + fmt(v.views) + ' views</span></button>' +
      '<div class="pact"><span class="fire"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">' + ICONS.all + '</svg><b class="num">' + fmt(r) + '</b> in ' + DATA.recentDays + ' days</span>' +
      '<span class="meta num">' + p.stats.videos + ' videos</span></div>' +
      '<div class="pstrip" title="Views by month, last 12 months">' + vals.map(function (x, j) { return '<i class="h' + level(x, mx) + '" title="' + monthName(ms[j]) + ': ' + (x ? fmt(x) + ' views' : 'no videos') + '"></i>'; }).join('') + '</div>' +
      '<p class="cap"><b>' + esc(p.name) + '</b>' + esc(p.verdict ? p.call : p.labelReason || '') + '</p>' +
      '<button class="more" data-' + (p.verdict ? 'verdict' : 'place') + '="' + p.slug + '">' + (p.verdict ? 'Is it still worth it?' : 'See the videos') + '</button>' +
      '</article>';
  }
  // App bar plus the category stories, shared by the bubbles (landing) and the feed.
  // Tapping a story filters the screen; "Watch" on the feed plays it as stories.
  // Hand-picked frames from our own pulled videos, so the circle shows the category, not whoever posted most.
  var COVER = { beaches: 'a40ee2', nightlife: 'b04448', popups: '55fc11' };
  function cover(key) {
    var id = COVER[key];
    if (!id) return null;
    for (var i = 0; i < DATA.places.length; i++)
      for (var j = 0; j < DATA.places[i].videos.length; j++) { var v = DATA.places[i].videos[j]; if (v.id.slice(-6) === id && v.thumb) return v; }
    return null;
  }
  function appMark(n) {
    return '<svg viewBox="0 0 32 32" width="' + n + '" height="' + n + '" aria-hidden="true"><rect width="32" height="32" rx="9" fill="url(#lgm)"/><defs><linearGradient id="lgm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E87F48"/><stop offset="1" stop-color="#B3261E"/></linearGradient></defs><path d="M6.5 21l5.5-7.5 4.5 3.7 5.5-9.2 4.5 5.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function topRow(c) {
    var row = [ALL].concat(cats()).map(function (x) {
      var xs = catPlaces(x), tv = xs.length && (cover(x.key) || topVideo(hottest(xs)[0]));
      return '<button class="cat' + (xs.length ? '' : ' none') + '" data-cat="' + x.key + '" aria-pressed="' + (x.key === c.key) + '">' +
        '<span class="ring"><span class="av' + (x.key ? '' : ' app') + '">' + (!x.key ? appMark(40) : tv && tv.thumb ? '<img src="' + esc(tv.thumb) + '" alt="">' : catIcon(x)) + '</span></span>' +
        '<span class="sl">' + esc(x.name) + '</span><span class="sn num">' + (xs.length ? xs.length + (xs.length === 1 ? ' place' : ' places') : 'Soon') + '</span></button>';
    }).join('');
    return '<header class="appbar">' + logo() + '<span class="wm">Still worth <em>it?</em></span>' +
      '<button class="ib" data-nav="search" aria-label="Search"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></button></header>' +
      '<div class="cats" role="tablist" aria-label="Categories">' + row + '</div>';
  }
  function centerCat() {
    var sel = app.querySelector('.cats [aria-pressed=true]');
    if (sel) { var rw = sel.parentNode; rw.scrollLeft = sel.offsetLeft - (rw.clientWidth - sel.offsetWidth) / 2; }
  }
  function renderHome(key) {
    var ms = months(), c = cat(key), ps = hottest(catPlaces(c));
    var feed = !ps.length ? emptyCat(c, 'data-cat') :
      '<article class="post feat" style="--i:0">' +
      '<header class="ph">' + logo() + '<span class="pn"><b>Hype map' + (c.key ? ' · ' + esc(c.name) : '') + '</b><span>Featured · last 12 months</span></span>' +
      '<button class="play" data-story="' + c.key + '" aria-label="Play ' + esc(c.name) + ' as stories"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>Watch</button></header>' +
      '<div class="featbody">' + heatTable(c, false, 'data-cat') + '</div></article>' +
      ps.map(function (p, i) { return post(p, ms, i + 1); }).join('');
    app.innerHTML = topRow(c) +
      '<div class="feed">' + feed + '</div>' +
      '<p class="foot">Counts are from Oriane on ' + day(DATA.builtAt) + '. Posts by the place itself, brands and ads are marked so you can leave them out.</p>' +
      nav('feed');
    centerCat();
  }

  /* ---------- story viewer: one slide per place in the category ---------- */
  var storyEl = null, storyT = null;
  function openStory(key) {
    var c = cat(key), ps = hottest(catPlaces(c)), ms = months();
    if (!storyEl) { storyEl = document.createElement('div'); storyEl.className = 'storyv'; document.body.appendChild(storyEl); }
    var i = 0, DUR = 5000;
    function slide() {
      clearTimeout(storyT);
      var bars = '<div class="sbars">' + (ps.length ? ps : [0]).map(function (_, j) { return '<i class="' + (j < i ? 'done' : j === i ? 'run' : '') + '"></i>'; }).join('') + '</div>';
      var head = '<div class="shead"><span class="sav">' + catIcon(c) + '</span><b>' + esc(c.name) + '</b>' +
        (ps.length ? '<span class="meta">' + (i + 1) + ' of ' + ps.length + '</span>' : '') + '<button class="sx" data-sclose aria-label="Close">×</button></div>';
      if (!ps.length) {
        storyEl.innerHTML = '<div class="sframe empty">' + bars + head + '<div class="sbody"><span class="cic big">' + catIcon(c) + '</span><b>Nothing trending in ' + esc(c.name) + ' yet</b><p>We have not pulled videos for this category yet.</p></div></div>';
        return;
      }
      var p = ps[i], v = topVideo(p), b = byMonth(p), vals = ms.map(function (k) { return b[k] ? b[k].views : 0; }), mx = Math.max.apply(null, vals);
      storyEl.innerHTML = '<div class="sframe">' + (v.thumb ? '<img class="sbg" src="' + esc(v.thumb) + '" alt="">' : '') + '<div class="sshade"></div>' + bars + head +
        '<button class="stap prev" data-sprev aria-label="Previous"></button><button class="stap next" data-snext aria-label="Next"></button>' +
        '<div class="sinfo">' + (p.verdict ? '<span class="pill ' + esc(p.label) + '">' + esc(p.label) + '</span>' : '') +
        '<h3>' + esc(p.name) + '</h3><p>' + esc(p.verdict ? p.call : p.kind) + '</p>' +
        '<div class="sstat"><b class="num">' + fmt(recentViews(p)) + '</b> views in the last ' + DATA.recentDays + ' days · ' + p.stats.videos + ' videos</div>' +
        '<div class="pstrip">' + vals.map(function (x) { return '<i class="h' + level(x, mx) + '"></i>'; }).join('') + '</div>' +
        '<button class="cta" data-place="' + p.slug + '" data-sclose>Is it still worth it?</button></div></div>';
      var run = storyEl.querySelector('.sbars .run');
      if (run) run.style.animationDuration = DUR + 'ms';
      storyT = setTimeout(function () { step(1); }, DUR);
    }
    function step(d) {
      i = Math.max(0, i + d);
      if (i >= ps.length) return closeStory();
      slide();
    }
    storyEl.step = step;
    storyEl.hidden = false;
    document.body.style.overflow = 'hidden';
    slide();
  }
  function closeStory() {
    clearTimeout(storyT);
    if (!storyEl) return;
    storyEl.hidden = true; storyEl.innerHTML = '';
    document.body.style.overflow = '';
  }

  /* ---------- hype bubbles (devina-ui prototype) ----------
     Each place is a bubble sized by the last 60 days of views. The solid core is the share
     of those views from regular visitors; the haze around it is ads, brand and promo posts.
     Tapping a bubble lets the haze out and shows a gauge from "Mostly hype" to "Real deal". */
  var HUE = { Rising: '#1F7A4D', Steady: '#245D8C', Seasonal: '#C9962B', Cooling: '#D0702B', Peaked: '#C2461A', None: '#A39E8D' };
  function buzz(p) {
    var t = p.trust || {};
    if (t.recentViews) return { views: t.recentViews, real: (t.recentSplit.visitor || 0) / t.recentViews, recent: true };
    var s = p.stats.split || {}, all = p.stats.views || 1;
    return { views: 0, real: (s.visitor || 0) / all, recent: false };
  }
  // Hype share: the part of the views on posts by the place itself, brands, media, ads and promos.
  function band(h) { return h >= 0.65 ? 'over' : h >= 0.35 ? 'bal' : 'low'; }
  var BAND = { over: ['Overhyped', '#C2461A'], bal: ['Balanced', '#C9962B'], low: ['Low hype', '#1F7A4D'] };
  // Every place gets a call. Hand-written verdicts win; the rest are read straight from the pulled videos.
  var POP_AT = 0.9;
  function auto(p) {
    if (p.verdict) return { call: p.call, sum: p.summary };
    var b = buzz(p), t = p.trust || {}, h = 1 - b.real, s = p.stats || {}, call, sum;
    var who = t.voices ? t.voices + ' regular visitor' + (t.voices === 1 ? '' : 's') : 'no regular visitors';
    var fading = /Peaked|Cooling/.test(t.labelAll || '');
    if (!b.recent) { call = 'Gone quiet'; sum = 'Nobody has posted about it in the last ' + DATA.recentDays + ' days. Its videos peaked in ' + s.peakMonth + ' with ' + fmt(s.peakViews) + ' views.'; }
    else {
      call = h >= POP_AT ? 'Popped: it’s all hype' : h >= 0.65 ? 'Mostly hype' : h >= 0.35 ? 'Half hype, half real' : 'Real buzz';
      sum = 'In the last ' + DATA.recentDays + ' days, ' + who + ' posted about it' + (t.voices ? ', bringing ' + Math.round(b.real * 100) + '% of the ' + fmt(b.views) + ' views' : '') + '. ' +
        (h >= 0.35 ? 'The rest is on posts by the place itself, brands, media and ads. ' : 'Most of the buzz is people who went. ') +
        (fading ? 'Views peaked in ' + s.peakMonth + ' and are fading.' : 'Views are still coming in.');
    }
    return { call: call, sum: sum };
  }
  function shaky(p) { var t = p.trust || {}; return (t.flags || []).indexOf('thin') >= 0; }

  // Circle packing: biggest first, each one as high up as it fits. A bubble's name sits in a box under it.
  function pack(items, W) {
    var gap = 10, placed = [];
    function label(o, x, y) { var hw = Math.max(o.r, 60); return [x - hw, y + o.r, x + hw, y + o.r + 54]; }
    function boxHit(a, b) { return a[0] < b[2] + gap && b[0] < a[2] + gap && a[1] < b[3] + gap && b[1] < a[3] + gap; }
    function circBox(cx, cy, r, b) {
      var dx = Math.max(b[0] - cx, 0, cx - b[2]), dy = Math.max(b[1] - cy, 0, cy - b[3]);
      return Math.hypot(dx, dy) < r + gap;
    }
    function fits(it, x, y) {
      var L = label(it, x, y);
      if (L[0] < 0 || L[2] > W || y - it.r < 0) return false;
      return placed.every(function (q) {
        var Q = label(q, q.x, q.y);
        return Math.hypot(q.x - x, q.y - y) >= q.r + it.r + gap && !boxHit(L, Q) && !circBox(q.x, q.y, q.r, L) && !circBox(x, y, it.r, Q);
      });
    }
    items.forEach(function (it) {
      var best = null;
      for (var y = it.r; !best && y < 8000; y += 6) {
        for (var x = it.r; x <= W - it.r; x += 6) {
          if (fits(it, x, y) && (!best || Math.abs(x - W / 2) < Math.abs(best.x - W / 2))) best = { x: x, y: y };
        }
      }
      it.x = best ? best.x : W / 2; it.y = best ? best.y : it.r; placed.push(it);
    });
    return Math.max.apply(null, placed.map(function (o) { return o.y + o.r + 60; }));
  }

  // One bubble: clear glass that fills with hype. Full ones pop.
  var seenPop = {};
  function bubble(p, size, extra) {
    var h = 1 - buzz(p).real, k = band(h), popped = h >= POP_AT, pct = Math.round(h * 100);
    var drops = '';
    for (var i = 0; i < 10; i++) drops += '<i style="--a:' + (i * 36 + (i % 3) * 9) + 'deg;--d:' + (0.55 + (i * 7) % 5 * 0.12) + ';--s:' + (5 + (i * 3) % 6) + 'px"></i>';
    // pops once per visit; a re-render in the first moments replays it instead of skipping it
    var key = p.slug + size, now = Date.now();
    if (popped && !seenPop[key]) seenPop[key] = now;
    var fresh = popped && now - seenPop[key] < 1500;
    return '<span class="bb ' + k + (popped ? ' popped' + (fresh ? ' fresh' : '') : '') + (extra || '') + '" style="--c:' + BAND[k][1] + ';--h:' + h.toFixed(3) + '">' +
      '<span class="bb-glass"><span class="bb-fill"></span></span>' +
      '<span class="bb-drops">' + drops + '</span><span class="bb-puddle"><i></i><i></i></span>' +
      '<span class="bb-pct"><b class="num">' + pct + '%</b><small>' + (popped ? 'popped' : 'hype') + '</small></span></span>';
  }

  // The landing page: category stories on top, then one bubble per place.
  function renderBubbles() {
    var W = Math.min(app.clientWidth || 358, 448) - 32;
    var c = cat(params().cat || ''), cat0 = c.key;
    var list = catPlaces(c).map(function (p) { return { p: p, b: buzz(p) }; });
    var intro = '<p class="hb-intro">Each bubble fills up with hype: views on posts by the place itself, brands, media and ads. The clear part is real visitors. When a bubble is full, it pops. Tap one to see why.</p>';
    if (!list.length) {
      app.innerHTML = topRow(c) + '<div class="hype">' + emptyCat(c, 'data-cat') + '</div>' + nav('home');
      return centerCat();
    }
    var max = Math.max.apply(null, list.map(function (x) { return x.b.views; })) || 1;
    // Size is the buzz (views in the last 60 days); the fill is the hype share.
    list.forEach(function (x) { x.r = Math.round(Math.min(W / 4.4, 36 + 34 * Math.sqrt(x.b.views / max))); });
    list.sort(function (a, b) { return b.r - a.r; });
    var H = pack(list, W);
    app.innerHTML = topRow(c) + '<div class="hype">' + intro +
      '<label class="hb-search"><input id="hbq" type="search" placeholder="' + (cat0 ? 'Find in ' + esc(c.name) : 'Find a place') + '" autocomplete="off" aria-label="Find a place"></label>' +
      '<div class="hb-field" style="height:' + H + 'px">' + list.map(function (x, i) {
        var p = x.p, h = 1 - x.b.real, k = band(h), word = h >= POP_AT ? 'Popped' : BAND[k][0];
        return '<button class="hb" data-pop="' + p.slug + '" data-name="' + esc((p.name + ' ' + p.kind).toLowerCase()) + '" aria-label="' + esc(p.name) + ', ' + Math.round(h * 100) + '% hype, ' + word + '"' +
          ' style="--r:' + x.r + 'px;--c:' + BAND[k][1] + ';--i:' + i + ';left:' + (x.x - x.r) + 'px;top:' + (x.y - x.r) + 'px">' +
          bubble(p, 'sm') + '<span class="hb-name">' + esc(p.name) + '<em>' + word + '</em></span></button>';
      }).join('') + '</div>' +
      '<div class="hb-key"><p>How to read it</p><div class="hb-scale">' + [[0.2, 'low', 'Low hype', 'under 35%'], [0.5, 'bal', 'Balanced', '35 to 65%'], [0.8, 'over', 'Overhyped', '65 to 90%'], [1, 'over', 'Popped', '90% and up']].map(function (e) {
        return '<span><i class="bb-mini' + (e[0] >= 1 ? ' gone' : '') + '" style="--c:' + BAND[e[1]][1] + ';--h:' + e[0] + '"></i><b>' + e[2] + '</b><small>' + e[3] + '</small></span>';
      }).join('') + '</div><span class="hb-key-n">The fill is the hype share: how much of the last ' + DATA.recentDays + ' days of views are on posts by the place itself, brands, media, ads and promos, not regular visitors. A bigger bubble had more views. A popped one has almost nobody but marketing talking about it.</span></div>' +
      '<button class="hb-list" data-nav="feed">See them as a feed</button></div>' + nav('home');
    centerCat();
    var q = document.getElementById('hbq');
    q.addEventListener('input', function () {
      var t = q.value.trim().toLowerCase();
      app.querySelectorAll('.hb').forEach(function (b) { b.classList.toggle('dim', !!t && b.getAttribute('data-name').indexOf(t) < 0); });
    });
  }

  function renderPop(p) {
    var b = buzz(p), t = p.trust || {}, h = 1 - b.real, k = band(h), a = auto(p);
    var notes = [];
    if (shaky(p) && t.voices) notes.push('Only ' + t.voices + ' regular visitor' + (t.voices === 1 ? '' : 's') + ' posted lately, so this could change quickly.');
    if (t.oneVoice) notes.push('@' + t.oneVoice.handle + ' posted ' + t.oneVoice.videos + ' of the ' + t.oneVoice.of + ' recent videos.');
    if ((t.flags || []).indexOf('trendShift') >= 0) notes.push('Without ads and brand posts the trend reads ' + t.labelVisitors + ', not ' + t.labelAll + '.');
    app.innerHTML = '<div class="hype pop">' + topBar('All places') +
      '<h1 class="pop-name">' + esc(p.name) + '</h1><p class="pop-kind">' + esc(p.kind) + '</p>' +
      '<div class="pop-stage">' + bubble(p, 'lg', ' big') + '</div>' +
      '<div class="pop-read"><p class="pop-call" style="--c:' + BAND[k][1] + '">' + esc(a.call) + '</p>' +
      '<p class="pop-sum">' + esc(a.sum) + '</p>' +
      (notes.length ? '<ul class="pop-notes">' + notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="been" id="been">' + beenBox(p) + '</div>' +
      '<div class="pop-go"><button class="cta" data-verdict="' + p.slug + '">See the videos behind it</button>' +
      '<button class="pop-alt" data-replay="' + p.slug + '">Replay the hype, month by month</button><button class="pop-alt" data-place="' + p.slug + '">See the trend</button></div></div></div>';
  }

  /* ---------- visitor vote: proof of visit first, then one vote per phone ---------- */
  var POPS = null; // shared counts; stays null when there is no server, then votes stay on this phone
  var GENERIC = /^(the|dubai|cafe|mall|beach|club|lounge|city|house|garden|avenue|west|night|speciality|coffee|festival|and|of|uae|jbr)$/;
  function nameWords(p) {
    return p.name.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 3 && !GENERIC.test(w); });
  }
  function near(a, b) { // equal, or one letter off (OCR slips)
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1 || b.length < 5) return false;
    var i = 0, j = 0, miss = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++miss > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return true;
  }
  // True when every distinctive word of the place name is printed on the receipt.
  function receiptNames(p, text) {
    var seen = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' '), want = nameWords(p);
    return want.length > 0 && want.every(function (w) { return seen.some(function (s) { return near(s, w); }); });
  }
  function ocr(file) {
    return new Promise(function (ok, fail) {
      function run() { window.Tesseract.recognize(file, 'eng').then(function (r) { ok(r.data.text || ''); }, fail); }
      if (window.Tesseract) return run();
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      s.onload = run; s.onerror = fail; document.head.appendChild(s);
    });
  }
  function beenBox(p, msg) {
    var ok = (store('swi-visited') || {})[p.slug], mine = (store('swi-pops') || {})[p.slug], c = POPS && POPS[p.slug], line = '';
    if (c && c.votes) line = '<p class="been-n"><b class="num">' + c.pop + ' of ' + c.votes + '</b> verified visitor' + (c.votes === 1 ? '' : 's') + ' say it is overhyped.</p>';
    if (!ok) return '<p class="been-h">Been there?</p><p class="been-t">Only visitors can vote. Add a photo of your receipt or ticket; it is read on your phone and never uploaded.</p>' + line +
      '<label class="been-up"><input type="file" accept="image/*" id="beenfile" hidden>Add my receipt</label>' +
      (msg ? '<p class="been-msg" role="status">' + msg + '</p>' : '');
    return '<p class="been-h">Visit checked <span>✓</span></p><p class="been-t">Your receipt names ' + esc(p.name) + '. One vote per phone.</p>' + line +
      '<div class="been-btns"><button data-been="pop" aria-pressed="' + (mine === 'pop') + '">Overhyped, pop it</button><button data-been="keep" aria-pressed="' + (mine === 'keep') + '">Worth it</button></div>' +
      (mine ? '<p class="been-msg" role="status">You voted “' + (mine === 'pop' ? 'Overhyped' : 'Worth it') + '”. Tap it again to undo.' + (POPS ? '' : ' Saved on this phone.') + '</p>' : '');
  }
  document.addEventListener('change', function (e) {
    if (e.target.id !== 'beenfile' || !e.target.files[0]) return;
    var p = place(params().place), box = document.getElementById('been'); if (!p || !box) return;
    box.innerHTML = '<p class="been-h">Reading your receipt…</p><p class="been-t">This happens on your phone and can take a few seconds.</p><div class="been-bar"><i></i></div>';
    ocr(e.target.files[0]).then(function (text) {
      if (!document.getElementById('been')) return;
      if (!receiptNames(p, text)) return box.innerHTML = beenBox(p, 'We could not find “' + esc(p.name) + '” on that photo. Try a sharper one with the name at the top.');
      var v = store('swi-visited') || {}; v[p.slug] = new Date().toISOString().slice(0, 10); store('swi-visited', v);
      box.innerHTML = beenBox(p);
    }, function () { box.innerHTML = beenBox(p, 'The reader could not load. Check your connection and try again.'); });
  });
  function beenVote(p, kind, btn) {
    var all = store('swi-pops') || {}, undo = all[p.slug] === kind, box = document.getElementById('been');
    if (undo) delete all[p.slug]; else all[p.slug] = kind;
    store('swi-pops', all);
    if (!undo && kind === 'pop') burst(btn, BAND.over[1]);
    if (!POPS) return box.innerHTML = beenBox(p);
    fetch('/api/pops', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ place: p.slug, kind: undo ? 'none' : kind, device: device() }) })
      .then(function (r) { if (!r.ok) throw r; return r.json(); })
      .then(function (c) { POPS[p.slug] = c; box.innerHTML = beenBox(p); })
      .catch(function () { box.innerHTML = beenBox(p); });
  }

  /* ---------- burst: a bubble pops into droplets that scatter over the whole screen ---------- */
  function burst(el, col) {
    if (!el || (window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches)) return;
    var b = el.getBoundingClientRect(), R = b.width / 2, cx = b.left + R, cy = b.top + R;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    var cv = document.createElement('canvas');
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:50;pointer-events:none';
    document.body.appendChild(cv);
    var g = cv.getContext('2d'); g.scale(dpr, dpr);
    var ps = [], i, a, sp;
    // droplets start on the skin of the bubble and fly outward
    for (i = 0; i < 90; i++) {
      a = Math.PI * 2 * i / 90 + Math.random() * 0.3; sp = 3 + Math.random() * 11;
      ps.push({ x: cx + Math.cos(a) * R * (0.75 + Math.random() * 0.25), y: cy + Math.sin(a) * R * (0.75 + Math.random() * 0.25),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, r: 2 + Math.random() * 7, life: 1, fade: 0.008 + Math.random() * 0.012, lite: Math.random() < 0.35 });
    }
    // a few bigger blobs that wobble as they fall
    for (i = 0; i < 9; i++) {
      a = Math.random() * Math.PI * 2; sp = 2 + Math.random() * 5;
      ps.push({ x: cx + Math.cos(a) * R * 0.5, y: cy + Math.sin(a) * R * 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 3, r: 9 + Math.random() * 9, life: 1, fade: 0.01, lite: false, blob: true });
    }
    var t0 = performance.now(), last = t0;
    document.body.classList.add('shake');
    setTimeout(function () { document.body.classList.remove('shake'); }, 420);
    (function frame(now) {
      var k = Math.min(2.5, (now - last) / 16.7), age = (now - t0) / 1000, alive = false; last = now;
      g.clearRect(0, 0, W, H);
      // shockwave ring and a short flash
      if (age < 0.5) {
        var e = 1 - Math.pow(1 - age / 0.5, 3);
        g.globalAlpha = 0.55 * (1 - age / 0.5); g.strokeStyle = col; g.lineWidth = 10 * (1 - e) + 1;
        g.beginPath(); g.arc(cx, cy, R * (1 + 1.6 * e), 0, 6.283); g.stroke();
        if (age < 0.12) { g.globalAlpha = 0.5 * (1 - age / 0.12); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, R * 1.05, 0, 6.283); g.fill(); }
      }
      ps.forEach(function (p) {
        if (p.life <= 0) return;
        p.vx *= Math.pow(0.975, k); p.vy = p.vy * Math.pow(0.975, k) + 0.42 * k;
        p.x += p.vx * k; p.y += p.vy * k; p.life -= p.fade * k;
        if (p.y > H - p.r && p.vy > 0) { p.y = H - p.r; p.vy *= -0.35; p.vx *= 0.7; p.fade *= 1.6; }
        if (p.life <= 0) return;
        alive = true;
        var r = p.r * (p.blob ? 1 + 0.12 * Math.sin(age * 18 + p.r) : 1) * Math.min(1, p.life * 2.2);
        g.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
        g.fillStyle = col; g.beginPath(); g.arc(p.x, p.y, r, 0, 6.283); g.fill();
        if (p.lite || p.blob) { g.globalAlpha *= 0.6; g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x - r * 0.3, p.y - r * 0.35, r * 0.32, 0, 6.283); g.fill(); }
      });
      g.globalAlpha = 1;
      if (alive || age < 0.5) requestAnimationFrame(frame); else cv.remove();
    })(t0);
  }

  /* ---------- replay: one place's views month by month, from real videos ---------- */
  var replayT = null;
  function replayData(p) {
    var by = {};
    p.videos.forEach(function (v) {
      if (!complete(v)) return;
      var k = v.date.slice(0, 7), m = by[k] || (by[k] = { k: k, views: 0, hype: 0, n: 0, top: null });
      m.views += v.views; m.n++; if (v.source) m.hype += v.views;
      if (!m.top || v.views > m.top.views) m.top = v;
    });
    var keys = Object.keys(by).sort(), out = [];
    if (!keys.length) return out;
    var y = +keys[0].slice(0, 4), mo = +keys[0].slice(5), last = keys[keys.length - 1];
    for (;;) {
      var k = y + '-' + (mo < 10 ? '0' : '') + mo;
      out.push(by[k] || { k: k, views: 0, hype: 0, n: 0, top: null });
      if (k >= last) break;
      if (++mo > 12) { mo = 1; y++; }
    }
    out = out.filter(function (m) { return m.n; }); // months with no pulled videos are skipped, not shown as zero
    var peak = 0;
    out.forEach(function (m, i) { if (m.views > out[peak].views) peak = i; });
    var popped = false;
    out.forEach(function (m, i) {
      m.ratio = m.views / (out[peak].views || 1);
      if (i < peak) m.stage = m.ratio < 0.15 ? ['Under the radar', 'low'] : ['Heating up', 'bal'];
      else if (i === peak) m.stage = ['Peak hype', 'over'];
      else if (m.ratio < 0.1) { m.stage = ['Popped', 'gone']; m.pop = !popped; popped = true; }
      else m.stage = popped ? ['Popped', 'gone'] : ['Cooling off', 'bal'];
    });
    return out;
  }
  function renderReplay(p) {
    var ms = replayData(p), i = -1, COL = { low: '#1F7A4D', bal: '#C9962B', over: '#C2461A', gone: '#A39E8D' };
    app.innerHTML = '<div class="hype rp">' + topBar(p.name) +
      '<h1 class="ptitle">The hype, replayed</h1>' +
      '<p class="reason">Views on the videos about ' + esc(p.name) + ' that we pulled, by the month they were posted. The bubble is drawn to scale against its biggest month. Months with no videos are skipped.</p>' +
      '<div class="rp-card"><div class="rp-top"><b class="rp-month" id="rpm"></b><span class="rp-stage" id="rps"></span></div>' +
      '<div class="rp-stagebox"><span class="rp-b" id="rpb"><b class="num" id="rpv"></b></span></div>' +
      '<p class="rp-line" id="rpl"></p>' +
      '<div class="rp-top3" id="rpt"></div>' +
      '<div class="rp-bars" id="rpbars">' + ms.map(function (m, n) {
        return '<button data-rp="' + n + '" aria-label="' + monthName(m.k) + '"><i style="height:' + Math.max(3, Math.round(44 * Math.sqrt(m.ratio))) + 'px"></i></button>';
      }).join('') + '</div>' +
      '<div class="axis"><span>' + monthName(ms[0].k) + '</span><span>' + monthName(ms[ms.length - 1].k) + '</span></div></div>' +
      '<div class="pop-go"><button class="pop-alt" id="rpagain">Play again</button>' +
      '<button class="cta" data-verdict="' + p.slug + '">' + (p.verdict ? 'Is it still worth it?' : 'See the videos') + '</button></div></div>';
    var B = document.getElementById('rpb'), bars = app.querySelectorAll('#rpbars button');
    function show(n, live) {
      if (live && ms[n].pop && !B.classList.contains('swell')) {
        B.classList.add('swell');
        return setTimeout(function () { if (!B.isConnected) return; burst(B, COL.over); B.classList.remove('swell'); show(n); B.classList.add('snap'); }, 520);
      }
      i = n;
      var m = ms[n], k = m.stage[1], size = m.views ? Math.max(44, 200 * Math.sqrt(m.ratio)) : 0;
      B.style.setProperty('--c', COL[k]); B.style.width = B.style.height = size + 'px';
      B.className = 'rp-b ' + k;
      document.getElementById('rpv').textContent = m.views ? fmt(m.views) : '';
      document.getElementById('rpm').textContent = monthName(m.k);
      var S = document.getElementById('rps'); S.textContent = m.stage[0]; S.style.setProperty('--c', COL[k]);
      document.getElementById('rpl').innerHTML = m.n
        ? '<b class="num">' + fmt(m.views) + '</b> views on ' + m.n + ' video' + (m.n === 1 ? '' : 's') + (m.hype ? ' · <b class="num">' + Math.round(100 * m.hype / m.views) + '%</b> on posts by the place, brands, media, ads or promos' : ' · all from regular visitors')
        : 'No videos from this month in what we pulled.';
      document.getElementById('rpt').innerHTML = m.top
        ? '<button class="rp-vid" data-video="' + m.top.id + '"><span class="thumb" style="background-image:url(' + m.top.thumb + ')"></span><span><b>@' + esc(m.top.handle) + '</b><small>' + PLAT[m.top.platform] + ' · ' + fmt(m.top.views) + ' views · ' + day(m.top.date) + '</small><em>Most viewed that month</em></span></button>'
        : '';
      bars.forEach(function (b, x) { b.classList.toggle('on', x === n); b.classList.toggle('past', x < n); });
    }
    function play(from) {
      clearTimeout(replayT);
      (function step(n) {
        if (!document.getElementById('rpb')) return;
        show(n, true);
        if (n < ms.length - 1) replayT = setTimeout(function () { step(n + 1); }, ms[n].pop ? 2600 : ms[n].stage[1] === 'over' ? 1900 : 1200);
      })(from);
    }
    document.getElementById('rpbars').addEventListener('click', function (e) {
      var b = e.target.closest('[data-rp]'); if (!b) return;
      clearTimeout(replayT); var n = +b.getAttribute('data-rp'); show(n, n === i + 1); // stepping one month forward pops like the replay does
    });
    document.getElementById('rpagain').addEventListener('click', function () { play(0); });
    show(0);
    replayT = setTimeout(function () { play(1); }, 900);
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
    document.body.classList.toggle('hype-mode', !!p && (q.view === 'pop' || q.view === 'replay'));
    clearTimeout(replayT);
    if (!p) {
      if (q.view === 'search' || q.list) { document.title = 'Search · Still Worth It?'; return renderSearch(); }
      if (q.view === 'heat') { document.title = 'Hype map · Still Worth It?'; return renderHeat(q.cat); }
      if (q.view === 'feed') { document.title = 'Feed · Still Worth It?'; return renderHome(q.cat); }
      document.title = 'Still Worth It? · Is that viral Dubai place still worth it?';
      return renderBubbles();
    }
    document.title = p.name + ' · Still Worth It?';
    if (q.view === 'verdict') return renderVerdict(p, q.when === 'then' ? 'then' : 'now');
    if (q.view === 'pop') {
      renderPop(p);
      var big = app.querySelector('.bb.big.fresh');
      if (big) setTimeout(function () { if (big.isConnected) burst(big, getComputedStyle(big).getPropertyValue('--c').trim()); }, 1750);
      return;
    }
    if (q.view === 'replay') return renderReplay(p);
    renderPlace(p);
  }
  document.addEventListener('click', function (e) {
    var f = e.target.closest('[data-flag]');
    if (f) return vote(f.getAttribute('data-id'), f.getAttribute('data-flag'));
    var s = e.target.closest('[data-story],[data-sprev],[data-snext]');
    if (s && s.hasAttribute('data-story')) return openStory(s.getAttribute('data-story'));
    if (s && storyEl) return storyEl.step(s.hasAttribute('data-sprev') ? -1 : 1);
    var sc = e.target.closest('[data-sclose]');
    if (sc) { closeStory(); if (!sc.hasAttribute('data-place')) return; }
    var bn = e.target.closest('[data-been]');
    if (bn) { var bp = place(params().place); return bp && (store('swi-visited') || {})[bp.slug] ? beenVote(bp, bn.getAttribute('data-been'), bn) : null; }
    var rpl = e.target.closest('[data-replay]');
    if (rpl) return go({ place: rpl.getAttribute('data-replay'), view: 'replay', from: 'bubbles', cat: params().cat });
    var hb = e.target.closest('[data-pop],[data-list]');
    if (hb) return hb.hasAttribute('data-list') ? go({ view: 'search' }) : go({ place: hb.getAttribute('data-pop'), view: 'pop', from: 'bubbles', cat: params().cat });
    var ct = e.target.closest('[data-cat]');
    if (ct) { var qc = params(), yc = window.scrollY; go({ view: qc.place ? '' : qc.view, cat: ct.getAttribute('data-cat') }, true); return window.scrollTo(0, Math.min(yc, catTop())); }
    var t = e.target.closest('[data-place],[data-back],[data-verdict],[data-when],[data-src],[data-range],[data-video],[data-close],[data-go],[data-heat],[data-cell],[data-nav]');
    if (e.target === sheet) return closeSheet();
    if (!t) return;
    var q = params();
    if (t.hasAttribute('data-cell')) return showCell(t);
    // Switching between bubbles, feed and hype map keeps the chosen category.
    if (t.hasAttribute('data-nav')) { var nv = t.getAttribute('data-nav'); return go({ view: nv, cat: nv === 'search' ? '' : q.cat }); }
    if (t.hasAttribute('data-close')) return closeSheet();
    if (t.hasAttribute('data-go')) return go({ view: t.getAttribute('data-go') });
    if (t.hasAttribute('data-heat')) {
      var inHeat = q.view === 'heat' && !q.place;
      return go({ view: 'heat', cat: t.getAttribute('data-heat') }, inHeat);
    }
    // Remember where a place was opened from, so Back returns there.
    var from = q.place ? q.from : (q.view === 'heat' ? 'heat' : q.view === 'search' ? 'search' : q.view === 'feed' ? 'feed' : 'bubbles');
    var fcat = q.place ? q.cat : (q.view === 'search' ? '' : q.cat);
    if (t.hasAttribute('data-place')) return go({ place: t.getAttribute('data-place'), from: from, cat: fcat });
    if (t.hasAttribute('data-verdict')) return go({ place: t.getAttribute('data-verdict'), view: 'verdict', src: q.src, from: from, cat: fcat });
    if (t.hasAttribute('data-when')) {
      var y = window.scrollY;
      go({ place: q.place, view: 'verdict', when: t.getAttribute('data-when'), src: q.src, from: from, cat: fcat }, true);
      return window.scrollTo(0, y);
    }
    if (t.hasAttribute('data-range')) {
      var y3 = window.scrollY;
      go({ place: q.place, src: q.src, r: t.getAttribute('data-range'), from: from, cat: fcat }, true);
      return window.scrollTo(0, y3);
    }
    if (t.hasAttribute('data-src')) {
      var y2 = window.scrollY;
      go({ place: q.place, view: q.view, when: q.when, src: t.getAttribute('data-src'), r: q.r, from: from, cat: fcat }, true);
      return window.scrollTo(0, y2);
    }
    if (t.hasAttribute('data-back')) {
      if (!q.place) return go({});
      if (q.view === 'pop') return go({ cat: q.cat });
      if (q.view === 'replay') return go({ place: q.place, view: 'pop', from: 'bubbles', cat: q.cat });
      if (q.view === 'verdict') return go({ place: q.place, src: q.src, from: from, cat: fcat });
      if (from === 'bubbles') return go({ place: q.place, view: 'pop', from: 'bubbles', cat: q.cat });
      if (from === 'heat') return go({ view: 'heat', cat: fcat });
      if (from === 'feed') return go({ view: 'feed', cat: fcat });
      return go({ view: 'search' });
    }
    if (t.hasAttribute('data-video')) { var p = place(q.place); var v = p && video(p, t.getAttribute('data-video')); if (complete(v)) openSheet(p, v); }
  });
  document.addEventListener('keydown', function (e) {
    var open = storyEl && !storyEl.hidden;
    if (e.key === 'Escape') { if (open) closeStory(); closeSheet(); }
    if (open && e.key === 'ArrowRight') storyEl.step(1);
    if (open && e.key === 'ArrowLeft') storyEl.step(-1);
  });
  window.addEventListener('popstate', render);

  // The title splash stays for at least SPLASH ms, then lifts off once the data is in. Tap to skip.
  var splash = document.getElementById('splash'), SPLASH = 2700, opened = Date.now();
  function hideSplash() {
    if (!splash || splash.classList.contains('out')) return;
    splash.classList.add('out');
    setTimeout(function () { if (splash.parentNode) splash.parentNode.removeChild(splash); }, 700);
  }
  if (splash) {
    if (document.documentElement.classList.contains('nosplash')) splash.parentNode.removeChild(splash), splash = null;
    else splash.addEventListener('click', hideSplash);
  }
  fetch('data.json').then(function (r) { return r.json(); }).then(function (d) {
    DATA = d; render();
    if (splash) setTimeout(hideSplash, Math.max(0, SPLASH - (Date.now() - opened)));
    // Crowd flags need server.py; on a plain static host this fails quietly and the buttons stay hidden.
    fetch('/api/flags').then(function (r) { if (!r.ok) throw r; return r.json(); })
      .then(function (f) { FLAGS = f; if (sheet.hidden) render(); }).catch(function () {});
    fetch('/api/pops').then(function (r) { if (!r.ok) throw r; return r.json(); })
      .then(function (f) { POPS = f; var b = document.getElementById('been'), p = place(params().place); if (b && p) b.innerHTML = beenBox(p); }).catch(function () {});
  })
    .catch(function () { hideSplash(); app.innerHTML = '<p class="empty"><b>Could not load the video data</b></p>'; });
})();
