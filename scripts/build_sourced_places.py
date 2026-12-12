import json, os, io, urllib.request, concurrent.futures as cf
from collections import defaultdict
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = f'{ROOT}/data/sourced/raw'
TODAY = '2026-12-12'
LAST30_FROM = '2026-11-12'  # 12 Dec 2026 minus 30 days

NAMES = {
    'fix-dessert-chocolatier': 'FIX Dessert Chocolatier',
    'global-village-dubai': 'Global Village Dubai',
    'museum-of-the-future': 'Museum of the Future',
}
# Uncertain rows confirmed relevant after reading default-projection transcript / on-screen text / location
CONFIRMED = {
    'fix-dessert-chocolatier': [53],
    'global-village-dubai': [12, 43],
    'museum-of-the-future': [42, 43],
}

def video_url(c):
    p, pid, h = c['platform'], c['platformId'], c['profileHandle']
    if p == 'tiktok':
        return f'https://www.tiktok.com/@{h}/video/{pid}'
    if p == 'instagram':
        return f'https://www.instagram.com/p/{pid}/'
    return None

def fetch_thumb(c):
    url = c.get('thumbnailMediaUrl')
    rel = f'public/thumbs/{c["id"]}.jpg'
    path = f'{ROOT}/{rel}'
    if not url:
        return c['id'], None
    if os.path.exists(path):
        return c['id'], rel
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        data = urllib.request.urlopen(req, timeout=30).read()
        Image.open(io.BytesIO(data)).convert('RGB').save(path, 'JPEG', quality=88)
        return c['id'], rel
    except Exception as e:
        print('thumb failed', c['id'], url, e)
        return c['id'], None

KEEP_TOP = ['id', 'platform', 'platformId', 'platformType', 'format', 'profileHandle', 'profileDisplayName',
            'profileFollowersCount', 'viewsCount', 'likesCount', 'commentsCount', 'sharesCount', 'publishedAt',
            'title', 'caption', 'hashtags', 'thumbnailMediaUrl', 'locationName', 'matchedQueries']

summary = {}
rel = json.load(open(f'{RAW}/relevance_basic.json'))
os.makedirs(f'{ROOT}/data/sourced/places', exist_ok=True)
os.makedirs(f'{ROOT}/public/thumbs', exist_ok=True)
for slug, cls in rel.items():
    basic = json.load(open(f'{RAW}/basic_{slug}.json'))['unique']
    dflt = json.load(open(f'{RAW}/default_{slug}.json'))
    dmap = {c['id']: c for c in dflt['response']['data']['results']}
    idx = cls['keep'] + CONFIRMED[slug]
    rows = []
    for i in idx:
        b = basic[i]
        c = dmap.get(b['id'], b)
        if c.get('viewsCount') is None or not c.get('publishedAt'):
            continue
        r = {k: c.get(k) for k in KEEP_TOP}
        r['orianeProjection'] = 'default' if b['id'] in dmap else 'basic'
        r['media'] = [{k: m.get(k) for k in ('type', 'duration', 'caption', 'transcript', 'transcriptSentimentPolarity',
                                              'transcriptSentimentPolarityConfidence', 'onScreenText') if k in m}
                      for m in c.get('media', [])]
        r['videoUrl'] = video_url(c)
        rows.append(r)
    with cf.ThreadPoolExecutor(8) as ex:
        thumbs = dict(ex.map(fetch_thumb, rows))
    for r in rows:
        r['thumbnailLocalPath'] = thumbs.get(r['id'])
    rows.sort(key=lambda r: r['publishedAt'], reverse=True)
    out = {'place': NAMES[slug], 'slug': slug, 'source': 'Oriane MCP search_contents',
           'asOf': TODAY, 'videoCount': len(rows), 'videos': rows}
    json.dump(out, open(f'{ROOT}/data/sourced/places/{slug}.json', 'w'), ensure_ascii=False, indent=2)

    months = defaultdict(int)
    for r in rows:
        months[r['publishedAt'][:7]] += r['viewsCount']
    peak = max(months.items(), key=lambda kv: kv[1])
    summary[slug] = {
        'videos': len(rows),
        'from': min(r['publishedAt'][:10] for r in rows),
        'to': max(r['publishedAt'][:10] for r in rows),
        'peakMonth': peak[0], 'peakMonthViews': peak[1],
        'last30': sum(1 for r in rows if r['publishedAt'][:10] >= LAST30_FROM),
        'defaultProjection': sum(1 for r in rows if r['orianeProjection'] == 'default'),
        'thumbsSaved': sum(1 for r in rows if r['thumbnailLocalPath']),
        'platforms': dict(sorted({p: sum(1 for r in rows if r['platform'] == p) for p in {r['platform'] for r in rows}}.items())),
    }
print(json.dumps(summary, indent=1))
