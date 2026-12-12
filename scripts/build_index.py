"""Monthly totals for each place across everything Oriane has indexed, per platform.

data/raw/index/<slug>_<YYYY-MM>_<platform>.json is one search_contents call (basic, limit 1):
captions or hashtags that name the place, posted that month on that platform. Oriane returns
the number of matching videos and their summed views, so these are counts of the whole index,
not of the videos pulled for the app. Nothing is filtered by hand, so a few off-topic matches
are included. Writes data/index.json.
"""
import json, glob, os, collections

out = collections.defaultdict(dict)
for f in sorted(glob.glob("data/raw/index/*.json")):
    slug, ym, plat = os.path.basename(f)[:-5].rsplit("_", 2)
    d = json.load(open(f))
    n = d["metadata"]["pagination"]["totalCount"]
    views = (d["data"].get("aggregations") or {}).get("totalViewsCount") or 0
    out[slug].setdefault(ym, {})[plat] = {"videos": n, "views": views}

res = {}
for slug, months in out.items():
    yms = sorted(months)
    live = [ym for ym in yms if any(x["videos"] for x in months[ym].values())]
    if not live: continue
    yms = [ym for ym in yms if ym >= live[0]]
    res[slug] = [{"month": ym, **{p: months[ym].get(p, {"videos": 0, "views": 0}) for p in ("tiktok", "instagram", "youtube")}} for ym in yms]
    tot = collections.Counter(); cnt = collections.Counter()
    for m in res[slug]:
        for p in ("tiktok", "instagram", "youtube"): tot[p] += m[p]["views"]; cnt[p] += m[p]["videos"]
    print(slug, len(yms), "months", dict(cnt), dict(tot))
json.dump(res, open("data/index.json", "w"))
