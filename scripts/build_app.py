"""Build public/data.json and public/thumbs/ from data/places and data/verdicts.

Every number shown in the app is computed here from the Oriane rows. Verdict text is
hand-written in data/verdicts; this script refuses to build if a quote is not a verbatim
substring of its source video or a source id does not exist.
"""
import json, os, re, datetime, collections, subprocess, sys

TODAY = datetime.date(2026, 12, 12)
RECENT_DAYS = 60
NAMES = {"kagura": ("Kagura", "Japanese buffet, International City"),
         "global-village": ("Global Village", "Seasonal festival park"),
         "museum-of-the-future": ("Museum of the Future", "Museum, Sheikh Zayed Road")}
# Rows Oriane matched on a passing mention; not about the place, so left out of the app.
EXCLUDE = {
    "global-village": {"e38070": "idiom, not the place", "60350c": "career fair elsewhere",
                       "bfed5c": "stockist list", "67e0da": "sale at a mall next door"},
    "museum-of-the-future": {"ed6bd6": "pop-up elsewhere", "0382d7": "pop-up elsewhere", "42da9c": "pop-up elsewhere",
                             "ca2071": "Abu Dhabi residences", "950cf7": "event about its architects",
                             "bed66d": "drone demo, hashtag only", "04518a": "drone demo, hashtag only",
                             "d8cc08": "drone demo, hashtag only", "16cb30": "drone demo, hashtag only"},
}
MONTHS = "January February March April May June July August September October November December".split()

def video_text(v):
    return " ".join([v.get("caption") or "", v.get("title") or "", " ".join(v.get("hashtags") or [])]
                    + [(m.get("transcript") or "") for m in v.get("media") or []])

def fmt(n):
    if n >= 1e6: return f"{n/1e6:.1f}M"
    if n >= 1e3: return f"{n/1e3:.1f}K"
    return str(n)

def month_name(ym):
    y, m = ym.split("-"); return f"{MONTHS[int(m)-1]} {y}"

out = []
for slug, (name, kind) in NAMES.items():
    rows = json.load(open(f"data/places/{slug}.json"))["videos"]
    ex = EXCLUDE.get(slug, {})
    rows = [r for r in rows if not any(r["id"].endswith(s) for s in ex)
            and r.get("viewsCount") is not None and r.get("publishedAt") and r.get("profileHandle") and r.get("platform")]
    def find(suffix):
        hits = [r for r in rows if r["id"].endswith(suffix)]
        if len(hits) != 1: sys.exit(f"{slug}: source {suffix} matches {len(hits)} videos")
        return hits[0]
    videos = []
    for r in rows:
        d = datetime.date.fromisoformat(r["publishedAt"][:10])
        thumb = None
        if r.get("thumbnailMediaUrl"):
            path = f"public/thumbs/{r['id']}.webp"
            if not os.path.exists(path) or os.path.getsize(path) == 0:
                subprocess.run(["curl", "-sfL", "--max-time", "30", "-o", path, r["thumbnailMediaUrl"]])
            if os.path.exists(path) and os.path.getsize(path) > 0: thumb = f"thumbs/{r['id']}.webp"
            elif os.path.exists(path): os.remove(path)
        videos.append({"id": r["id"], "platform": r["platform"], "handle": r["profileHandle"],
                       "followers": r.get("profileFollowersCount"), "views": r["viewsCount"], "likes": r.get("likesCount"),
                       "date": r["publishedAt"][:10], "caption": (r.get("caption") or r.get("title") or "").strip(),
                       "thumb": thumb, "url": r["videoUrl"], "recent": (TODAY - d).days <= RECENT_DAYS})
    by_month = collections.Counter()
    for v in videos: by_month[v["date"][:7]] += v["views"]
    peak_month, peak_views = by_month.most_common(1)[0]
    recent = [v for v in videos if v["recent"]]
    # weekly series, Monday-based, from first video to today
    first = datetime.date.fromisoformat(videos[0]["date"]); first -= datetime.timedelta(days=first.weekday())
    weeks = []
    w = first
    while w <= TODAY:
        e = w + datetime.timedelta(days=7)
        vs = [v for v in videos if w.isoformat() <= v["date"] < e.isoformat()]
        top = max(vs, key=lambda v: v["views"])["id"] if vs else None
        weeks.append({"start": w.isoformat(), "views": sum(v["views"] for v in vs), "videos": len(vs), "top": top})
        w = e
    vd = json.load(open(f"data/verdicts/{slug}.json"))
    facts = {"peakMonth": month_name(peak_month), "peakViews": fmt(peak_views), "last60Count": len(recent),
             "last60Views": fmt(sum(v["views"] for v in recent)), "firstMonth": month_name(videos[0]["date"][:7]),
             "monthsOver1M": sum(1 for x in by_month.values() if x >= 1_000_000)}
    for part in ("then", "now"):
        for line in vd[part]:
            line["sources"] = [find(s)["id"] for s in line["sources"]]
    for q in vd["quotes"]:
        r = find(q["source"]); q["source"] = r["id"]
        hay = (r.get("caption") or "") if q["from"] == "caption" else " ".join((m.get("transcript") or "") for m in r.get("media") or [])
        if q["text"] not in hay: sys.exit(f"{slug}: quote not verbatim in {q['from']} of {r['id']}: {q['text']}")
        q["recent"] = next(v["recent"] for v in videos if v["id"] == r["id"])
    tags = []
    for t in vd["tags"]:
        ids = [r["id"] for r in rows if re.search(t["match"], video_text(r), re.I)]
        if ids: tags.append({"tag": t["tag"], "count": len(ids)})
    out.append({"slug": slug, "name": name, "kind": kind, "label": vd["label"], "labelReason": vd["labelReason"].format(**facts),
                "call": vd["call"], "summary": vd["summary"], "then": vd["then"], "now": vd["now"], "tags": tags, "quotes": vd["quotes"],
                "stats": {"videos": len(videos), "views": sum(v["views"] for v in videos), "recentVideos": len(recent),
                          "peakMonth": month_name(peak_month), "peakViews": peak_views, "first": videos[0]["date"], "last": videos[-1]["date"]},
                "weeks": weeks, "videos": videos})
    print(slug, len(videos), "videos", facts, "thumbs missing:", sum(1 for v in videos if not v["thumb"]), "tags", tags)
json.dump({"builtAt": TODAY.isoformat(), "recentDays": RECENT_DAYS, "places": out}, open("public/data.json", "w"), ensure_ascii=False)
