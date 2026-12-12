import json, os, re
from collections import OrderedDict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TODAY = '2026-12-12'
RECENT_FROM = '2026-10-13'  # 12 Dec 2026 minus 60 days
SAMPLE_NOTE = ('This is a sample, not every video ever posted: at most ~40 videos per place, '
               'picked from Oriane search results as the top by views plus the most recent (recent-weighted).')

# (index in data/sourced/places/<slug>.json videos, expected handle, reason)
OFF_TOPIC = {
    'fix-dessert-chocolatier': [
        (1, 'sydneyhalalfoodblogger', 'FIX pop-up in Sydney, Australia, not in Dubai'),
        (2, 'sydneyhalalfoodblogger', 'FIX pop-up in Sydney, Australia, not in Dubai'),
        (3, 'cinsdaily', 'FIX pop-up in Sydney, Australia, not in Dubai'),
        (5, 'hermoneyfirst', "Founders' business story, not about visiting"),
        (7, 'helpbnk', "Founders' business story, not about visiting"),
        (8, 'placesinsydney', 'FIX pop-up in Sydney, Australia, not in Dubai'),
        (9, 'adrianwidjy', 'FIX pop-up in Sydney, Australia, not in Dubai'),
        (10, 'anniesbucketlist', 'FIX pop-up in Sydney, Australia, not in Dubai'),
        (12, 'moniify', 'Business story about copycats, not about visiting'),
        (13, 'moniify', 'Business story about copycats, not about visiting'),
        (17, 'khaleejtimes', 'News about a business award, not about visiting'),
        (18, 'liwa_news', 'News about a business award, not about visiting'),
        (20, 'wilfredleekc', 'Bought at Changi Airport, Singapore, not in Dubai'),
        (25, 'peldanyos', 'Gift unboxing in Spain, mostly about other gifts'),
        (27, 'mukeunji1', 'Homemade copy made in Korea, not real FIX'),
        (32, 'fixdessertchocolatier', 'Launch at Singapore airport, not in Dubai'),
        (33, 'fixdessertchocolatier', 'Business interview promo, not about visiting'),
        (34, 'fixdessertchocolatier', 'Business interview promo, not about visiting'),
        (36, 'fixdessertchocolatier', 'Giveaway in New York, not in Dubai'),
        (38, 'fixdessertchocolatier', 'Collab with a Maldives resort, not in Dubai'),
    ],
    'global-village-dubai': [
        (28, 'dreamdubai', 'Dream Dubai prize-draw promo, not about visiting'),
        (29, 'dreamdubai', 'Dream Dubai prize-draw promo, not about visiting'),
        (35, 'dreamdubai', 'Dream Dubai prize-draw promo, not about visiting'),
        (36, 'organic.beauty.ae', 'Brand anniversary ad listing its stalls, not about visiting'),
        (38, 'realbollywoodhungama', 'Celebrity fan clip, not about visiting'),
    ],
    'museum-of-the-future': [
        (0, 'mayansong_mad', 'About a TED talk held there, not about visiting'),
        (1, 'museumofthefuture', 'Merchandise ad, not about visiting'),
        (4, 'reynasylvani', 'Makeup brand launch event held there, not about visiting'),
        (10, 'rj.models', 'A 1:200 scale model shown elsewhere, not the museum'),
        (12, 'museumofthefuture', 'Job recruitment ad'),
        (13, 'museumofthefuture', 'Job recruitment ad'),
        (14, 'museumofthefuture', 'Clip from the museum job recruitment campaign'),
        (15, 'museumofthefuture', 'Job recruitment ad'),
        (16, 'museumofthefuture', 'Job recruitment ad'),
        (17, 'museumofthefuture', 'Job recruitment ad'),
    ],
}

# (index, handle, tag, source field, exact quote, English translation or None, language)
TAGS = {
    'fix-dessert-chocolatier': [
        (15, 'fixdessertchocolatier', 'tip', 'caption', 'Available exclusively on @Careem UAE', None, 'en'),
        (16, 'fixdessertchocolatier', 'tip', 'caption', 'Available exclusively on @careemuae.', None, 'en'),
    ],
    'global-village-dubai': [
        (1, 'theqapp_uae', 'price', 'caption', 'Global Village – AED 25', None, 'en'),
        (3, 'uaefoodspot', 'quality', 'caption', 'الذ شي وصلنا القرية والله يستاهل فلوسي',
         'The tastiest thing since we got to the Village, honestly worth my money', 'ar'),
        (3, 'uaefoodspot', 'tip', 'caption', 'صوب roots وين القرية الأفريقية صوب مدخل شارع السعادة',
         'Near Roots, by the African village, near the Happiness Street entrance', 'ar'),
        (7, 'gulfbuzz', 'tip', 'caption', 'Catch The Spectacular Drone Shows And Enjoy Fireworks Throughout The Season!', None, 'en'),
        (8, 'gulfbuzz', 'tip', 'caption', 'Catch The Spectacular Drone Shows And Enjoy Fireworks Throughout The Season!', None, 'en'),
        (10, 'cocomignonn', 'tip', 'caption', 'disclaimer: go with an empty stomach!', None, 'en'),
        (11, 'safnasrecords', 'quality', 'caption', 'A must-try spot for anyone who grew up in the UAE!', None, 'en'),
        (13, 'z.blogs', 'price', 'caption', '💸35 AED', None, 'en'),
        (13, 'z.blogs', 'quality', 'caption', 'it’s SO good you guys', None, 'en'),
        (13, 'z.blogs', 'tip', 'caption', '📍Qaft Enab — KSA Pavilion', None, 'en'),
        (14, 'samsvloggg', 'tip', 'caption', '📍 Hot Mango Chamoy, Dessert District, Global Village', None, 'en'),
        (15, 'dscvr.uae', 'quality', 'transcript', 'المكان يستاهل الزيارة', 'The place is worth a visit', 'ar'),
        (16, 'twins.dubai', 'price', 'caption', 'Enjoy 25% to 40% OFF', None, 'en'),
        (18, 'prestige.blog', 'tip', 'caption', 'في Happiness Street، وهو فرعهم الوحيد حالياً',
         'On Happiness Street, their only branch for now', 'ar'),
        (19, 'misszuzucchini', 'price', 'caption', '💸 AED 35- AED 40', None, 'en'),
        (19, 'misszuzucchini', 'quality', 'caption', 'The caviar one was INSANEEE', None, 'en'),
        (19, 'misszuzucchini', 'tip', 'caption', 'AED 5 extra gets you a cute photobooth experience', None, 'en'),
        (20, 'mohzkhan', 'tip', 'caption', 'Opening celebrations start from: 6 PM (reach early for better spots)', None, 'en'),
        (21, 'mohzkhan', 'tip', 'caption', 'Opening celebrations start from: 6 PM (reach early for better spots)', None, 'en'),
    ],
    'museum-of-the-future': [
        (2, 'dubai.official', 'quality', 'caption', 'This building is poetry in real life.', None, 'en'),
    ],
}

# Verdict lines (visitor videos only): (text, [indexes]); 'ALL_RECENT' expands to every recent on-topic visitor video
VERDICTS = {
    'fix-dessert-chocolatier': [],
    'global-village-dubai': [
        ('Season 31 has been open since 14 Oct 2026, and no recent visitor video mentions queues or closures.', [20, 21, 'ALL_RECENT']),
        ('Food is the big draw: recent dessert picks cost AED 35–40 and get rave reviews.', [19, 13, 3, 10]),
        ('New for December: a 21-metre Christmas tree, festive market, drone shows and fireworks.', [7, 8]),
    ],
    'museum-of-the-future': [
        ('Still included in a recent “Best way to see Dubai” trip list.', [5]),
        ('Recent visitor clips have no spoken review of the visit.', ['ALL_RECENT']),
        ('No recent visitor video mentions queues, prices, crowds or closures.', ['ALL_RECENT']),
    ],
}

# Venue, tourism or brand accounts
OFFICIAL = {
    'fixdessertchocolatier': 'FIX brand account',
    'museumofthefuture': 'Museum of the Future venue account',
    'dubai.official': 'Dubai tourism account',
    'visit.dubai': 'Dubai tourism account',
    'dreamdubai': 'Dream Dubai prize-draw brand',
    'fiestastreetgv': 'Food stall brand inside Global Village',
    'alamia.spices': 'Spice brand promoting its pavilion stall',
    'organic.beauty.ae': 'Cosmetics brand with Global Village stalls',
    'theqapp_uae': 'Ticket-booking brand',
    'dubairoyaltourism': 'Tour operator',
}
PAID_RE = re.compile(r'(?i)#ad\b|\bad\b|#?sponsored\b|#?gifted\b|paid partnership|collab with')
# Trigger-word matches that are not paid disclosures
NOT_PAID = {
    'cnt_5ffbb3eed144e294c8af0e493161': '"ad" here is Italian for "to" ("andarla ad assaggiare")',
}

def classify(v):
    if v['profileHandle'] in OFFICIAL:
        return 'official', []
    trig = []
    for field in ('caption', 'transcript'):
        for m in PAID_RE.finditer(text_of(v, field)):
            trig.append({'field': field, 'words': m.group(0)})
    if trig and v['id'] not in NOT_PAID:
        return 'paid', trig
    return 'visitor', []

def split(videos):
    total = sum(v['viewsCount'] for v in videos)
    out = {}
    for src in ('official', 'paid', 'visitor'):
        vs = [v for v in videos if v['source'] == src]
        views = sum(v['viewsCount'] for v in vs)
        out[src] = {'videos': len(vs), 'views': views, 'shareOfViews': round(views / total, 4) if total else None}
    out['totalViews'] = total
    return out

def chart_of(videos, first):
    rows = []
    for m in month_range(first, TODAY[:7]):
        mv = [v for v in videos if v['publishedAt'][:7] == m]
        rows.append({'month': m, 'videoCount': len(mv), 'totalViews': sum(v['viewsCount'] for v in mv)})
    return rows

def text_of(v, field):
    if field == 'caption':
        return v.get('caption') or ''
    return ' '.join(m.get('transcript') or '' for m in v.get('media', []))

def month_range(a, b):
    y, m = int(a[:4]), int(a[5:7])
    out = []
    while f'{y:04d}-{m:02d}' <= b:
        out.append(f'{y:04d}-{m:02d}')
        m += 1
        if m == 13:
            y, m = y + 1, 1
    return out

def months_apart(a, b):
    return (int(b[:4]) - int(a[:4])) * 12 + int(b[5:7]) - int(a[5:7])

def ticker(chart):
    months = [c['month'] for c in chart]
    views = [c['totalViews'] for c in chart]
    peak_i = max(range(len(views)), key=lambda i: views[i])
    peak = views[peak_i]
    last2 = views[-2:]
    last2_avg = sum(last2) / len(last2)
    six = views[-6:]
    six_avg = sum(six) / len(six)
    ratio = last2_avg / peak if peak else None

    peak_floor, quiet_ceiling = 0.5 * peak, 0.1 * peak
    peaks = [months[i] for i in range(len(views)) if views[i] >= peak_floor
             and (i == 0 or views[i] >= views[i - 1]) and (i == len(views) - 1 or views[i] >= views[i + 1])]
    seasonal_pairs = []
    for a in range(len(peaks)):
        for b in range(a + 1, len(peaks)):
            gap = months_apart(peaks[a], peaks[b])
            between = views[months.index(peaks[a]) + 1:months.index(peaks[b])]
            if 10 <= gap <= 14 and between and min(between) < quiet_ceiling:
                seasonal_pairs.append([peaks[a], peaks[b]])
    seasonal = bool(seasonal_pairs)

    if seasonal:
        label = 'Seasonal'
    elif ratio < 0.10:
        label = 'Peaked'
    elif ratio <= 0.50:
        label = 'Cooling'
    elif last2_avg > six_avg:
        label = 'Rising'
    else:
        label = 'Steady'
    return {
        'label': label,
        'numbers': {
            'peakMonth': months[peak_i], 'peakMonthViews': peak,
            'last2Months': months[-2:], 'last2MonthsViews': last2, 'last2MonthsAvgViews': round(last2_avg),
            'last2AvgAsShareOfPeak': round(ratio, 4) if ratio is not None else None,
            'sixMonths': months[-6:], 'sixMonthAvgViews': round(six_avg),
            'seasonalPeakCandidates': peaks, 'seasonalPairs': seasonal_pairs,
        },
        'rules': {
            'checkedInOrder': ['Seasonal', 'Peaked', 'Cooling', 'Rising', 'Steady'],
            'Seasonal': 'two peak months (each a local high and >=50% of the top month) 10-14 months apart, with a month between them under 10% of the top month',
            'Peaked': 'average of the last 2 months < 10% of the peak month',
            'Cooling': 'average of the last 2 months is 10-50% of the peak month',
            'Rising': 'average of the last 2 months > average of the last 6 months (incl. the last 2), and not Seasonal',
            'Steady': 'otherwise',
            'note': 'Only on-topic videos count. December 2026 is partial (1-12 Dec).',
        },
    }

for slug in ['fix-dessert-chocolatier', 'global-village-dubai', 'museum-of-the-future']:
    path = f'{ROOT}/data/sourced/places/{slug}.json'
    place = json.load(open(path))
    vids = place['videos']

    def vid(i, handle):
        assert vids[i]['profileHandle'] == handle, (slug, i, handle, vids[i]['profileHandle'])
        return vids[i]

    off = {}
    for i, h, reason in OFF_TOPIC[slug]:
        off[vid(i, h)['id']] = reason
    for v in vids:
        v['offTopic'] = v['id'] in off
        v['offTopicReason'] = off.get(v['id'])
        v['source'], v['paidTriggers'] = classify(v)
    json.dump(place, open(path, 'w'), ensure_ascii=False, indent=2)

    on = [v for v in vids if not v['offTopic']]
    recent = [v for v in on if v['publishedAt'][:10] >= RECENT_FROM]
    recent_ids = {v['id'] for v in recent}
    visitor_on = [v for v in on if v['source'] == 'visitor']
    visitor_recent = [v for v in recent if v['source'] == 'visitor']
    visitor_recent_ids = {v['id'] for v in visitor_recent}

    tags = []
    for i, h, tag, field, quote, en, lang in TAGS[slug]:
        v = vid(i, h)
        assert v['id'] in recent_ids, (slug, i)
        assert quote in text_of(v, field), (slug, i, quote)
        assert len((en or quote).split()) < 20
        t = OrderedDict(videoId=v['id'], videoSource=v['source'], tag=tag, source=field, quote=en or quote)
        if en:
            t['originalQuote'] = quote
            t['originalLanguage'] = lang
        tags.append(t)

    verdict_lines = []
    if len(visitor_recent) < 4:
        verdict = 'Not enough recent videos to say'
    else:
        verdict = None
        for text, idx in VERDICTS[slug]:
            ids = []
            for x in idx:
                for i in (sorted(visitor_recent_ids) if x == 'ALL_RECENT' else [vids[x]['id']]):
                    if i not in ids:
                        ids.append(i)
            assert all(i in visitor_recent_ids for i in ids), (slug, text)
            verdict_lines.append({'text': text, 'videoIds': ids})

    first = min(v['publishedAt'][:7] for v in on)
    chart_visitor = chart_of(visitor_on, first)
    chart_all = chart_of(on, first)

    out = OrderedDict(
        place=place['place'], slug=slug, asOf=TODAY, sampleNote=SAMPLE_NOTE,
        window={'recentFrom': RECENT_FROM, 'to': TODAY, 'days': 60},
        counts={'videosInFile': len(vids), 'offTopic': len(off), 'onTopic': len(on), 'onTopicRecent': len(recent),
                'onTopicVisitor': len(visitor_on), 'onTopicRecentVisitor': len(visitor_recent)},
        verdictBasis='On-topic visitor videos from the last 60 days only',
        verdict=verdict, verdictLines=verdict_lines,
        sourceSplit={'onTopic': split(on), 'allVideosInFile': split(vids)},
        ticker=ticker(chart_visitor) if visitor_on else None,
        tickerAllSources=ticker(chart_all),
        tags=tags,
        recentVideoIds=[v['id'] for v in recent],
        recentVisitorVideoIds=[v['id'] for v in visitor_recent],
        chart=chart_visitor,
        chartAllSources=chart_all,
        sourceRules={
            'official': 'Posted by the venue, a tourism account or a brand account (see officialAccounts)',
            'paid': 'Caption or transcript contains #ad, ad, sponsored, gifted, paid partnership or "collab with" (words stored in paidTriggers)',
            'visitor': 'Everything else',
        },
        officialAccounts=OFFICIAL,
        notPaidOverrides=NOT_PAID,
        paidVideos=[{'videoId': v['id'], 'profileHandle': v['profileHandle'], 'offTopic': v['offTopic'],
                     'paidTriggers': v['paidTriggers']} for v in vids if v['source'] == 'paid'],
        videoSources=[{'videoId': v['id'], 'profileHandle': v['profileHandle'], 'source': v['source'],
                       'offTopic': v['offTopic'], 'viewsCount': v['viewsCount']} for v in vids],
        offTopicVideos=[{'videoId': v['id'], 'offTopic': True, 'reason': v['offTopicReason'],
                         'profileHandle': v['profileHandle'], 'publishedAt': v['publishedAt']}
                        for v in vids if v['offTopic']],
    )
    json.dump(out, open(f'{ROOT}/data/sourced/verdicts/{slug}.json', 'w'), ensure_ascii=False, indent=2)
    print(slug, json.dumps({'counts': out['counts'], 'verdict': verdict, 'split': out['sourceSplit']['onTopic'],
                            'ticker': out['ticker']['label'], 'tn': out['ticker']['numbers'],
                            'tickerAll': out['tickerAllSources']['label'], 'paid': out['paidVideos']}))
