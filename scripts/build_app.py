"""Build public/data.json and public/thumbs/ from data/places, data/verdicts and data/candidates.

Every number shown in the app is computed here from the Oriane rows. Verdict text is
hand-written in data/verdicts; this script refuses to build if a quote is not a verbatim
substring of its source video or a source id does not exist.

Places in data/candidates have no verdict yet: the app shows their chart and videos only,
with thumbnails served from Oriane's CDN instead of public/thumbs.

When one creator posts the same video on several platforms (same caption within 2 days),
the copies are grouped: the most-viewed one carries the others in "also", and the others
get "dupOf". Counts still include every video; the app shows each group as one card.
"""
import json, os, re, datetime, collections, subprocess, sys

TODAY = datetime.date(2026, 12, 12)
RECENT_DAYS = 60
NAMES = {"kagura": ("Kagura", "Japanese buffet, International City"),
         "global-village": ("Global Village", "Seasonal festival park"),
         "museum-of-the-future": ("Museum of the Future", "Museum, Sheikh Zayed Road"),
         "fix-dessert-chocolatier": ("FIX Dessert Chocolatier", "Dubai chocolate, pop-ups and Careem"),
         "dubai-miracle-garden": ("Dubai Miracle Garden", "Seasonal flower garden"),
         "ain-dubai": ("Ain Dubai", "Observation wheel, Bluewaters")}
CANDIDATES = {"house-of-hype": ("House of Hype", "Immersive attraction"),
              "claro-speciality-coffee": ("Claro Speciality Coffee", "Speciality coffee"),
              "mara-lounge": ("Mara Lounge", "Lounge"),
              "godiva-cafe-dubai": ("Godiva Cafe", "Cafe")}
MIN_VIDEOS = 5
# Rows Oriane matched on a passing mention; not about the place, so left out of the app.
EXCLUDE = {
    "global-village": {"e38070": "idiom, not the place", "60350c": "career fair elsewhere",
                       "bfed5c": "stockist list", "67e0da": "sale at a mall next door"},
    "museum-of-the-future": {"ed6bd6": "pop-up elsewhere", "0382d7": "pop-up elsewhere", "42da9c": "pop-up elsewhere",
                             "ca2071": "Abu Dhabi residences", "950cf7": "event about its architects",
                             "bed66d": "drone demo, hashtag only", "04518a": "drone demo, hashtag only",
                             "d8cc08": "drone demo, hashtag only", "16cb30": "drone demo, hashtag only"},
}
# Source split, same rules as data/sourced/README.md (verdicts branch): official = venue, tourism or
# brand account; paid = caption or transcript has #ad, ad, sponsored, gifted, paid partnership or
# "collab with"; visitor = everything else.
OFFICIAL = {
    "fixdessertchocolatier": "FIX brand account", "museumofthefuture": "Museum of the Future venue account",
    "dubai.official": "Dubai tourism account", "visit.dubai": "Dubai tourism account",
    "dreamdubai": "Dream Dubai prize-draw brand", "fiestastreetgv": "Food stall brand inside Global Village",
    "alamia.spices": "Spice brand promoting its pavilion stall", "organic.beauty.ae": "Cosmetics brand with Global Village stalls",
    "theqapp_uae": "Ticket-booking brand", "dubairoyaltourism": "Tour operator",
    # added for the places not in data/sourced
    "globalvillageuae": "Global Village venue account", "visitdubai.ar": "Dubai tourism account",
    "dubaifestivals": "Dubai festivals tourism account", "dubaimiraclegarden": "Dubai Miracle Garden venue account",
    "dubaimiraclegarden1": "Dubai Miracle Garden venue account", "emirates": "Airline brand account",
    "wondergifts.ae": "Gift-experience seller",
}
PAID_RE = re.compile(r"(?i)#ad\b|\bad\b|#?sponsored\b|#?gifted\b|paid partnership|collab with")
NOT_PAID = {"cnt_5ffbb3eed144e294c8af0e493161": '"ad" here is Italian for "to"',
            "cnt_36fda380191eb6aed70c2d83de4e": '"AD 139" in the transcript is the price in dirhams'}

def classify(r):
    if r["profileHandle"] in OFFICIAL: return "official"
    text = " ".join([r.get("caption") or ""] + [(m.get("transcript") or "") for m in r.get("media") or []])
    if PAID_RE.search(text) and r["id"] not in NOT_PAID: return "paid"
    return "visitor"

def source_split(rows):
    total = sum(r["viewsCount"] for r in rows)
    out = {}
    for src in ("official", "paid", "visitor"):
        vs = [r for r in rows if classify(r) == src]
        views = sum(r["viewsCount"] for r in vs)
        out[src] = {"videos": len(vs), "views": views, "shareOfViews": round(views / total, 4) if total else 0}
    out["totalViews"] = total
    out["officialOrPaidPct"] = round(100 * (out["official"]["views"] + out["paid"]["views"]) / total) if total else 0
    return out

MONTHS = "January February March April May June July August September October November December".split()
GENERIC_REASON = "Videos posted in {peakMonth} drew {peakViews} views. Videos from the last 60 days total {last60Views}."

def video_text(v):
    return " ".join([v.get("caption") or "", v.get("title") or "", " ".join(v.get("hashtags") or [])]
                    + [(m.get("transcript") or "") for m in v.get("media") or []])

def fmt(n):
    if n >= 1e6: return f"{n/1e6:.1f}M"
    if n >= 1e3: return f"{n/1e3:.1f}K"
    return str(n)

def month_name(ym):
    y, m = ym.split("-"); return f"{MONTHS[int(m)-1]} {y}"

def video_url(r):
    if r.get("videoUrl"): return r["videoUrl"]
    p, pid = r.get("platform"), r.get("platformId")
    if not pid: return None
    if p == "tiktok": return f"https://www.tiktok.com/@{r['profileHandle']}/video/{pid}"
    if p == "instagram": return f"https://www.instagram.com/{'reel' if r.get('platformType') == 'reel' else 'p'}/{pid}/"
    if p == "youtube":
        return f"https://www.youtube.com/shorts/{pid}" if r.get("platformType") == "short" else f"https://www.youtube.com/watch?v={pid}"
    return None

def usable(r):
    return r.get("viewsCount") is not None and r.get("publishedAt") and r.get("profileHandle") and r.get("platform")

def make_videos(rows, local_thumbs):
    videos = []
    for r in rows:
        url = video_url(r)
        if not url: continue
        d = datetime.date.fromisoformat(r["publishedAt"][:10])
        thumb = None
        if r.get("thumbnailMediaUrl"):
            if local_thumbs:
                path = f"public/thumbs/{r['id']}.webp"
                if not os.path.exists(path) or os.path.getsize(path) == 0:
                    subprocess.run(["curl", "-sfL", "--max-time", "30", "-o", path, r["thumbnailMediaUrl"]])
                if os.path.exists(path) and os.path.getsize(path) > 0: thumb = f"thumbs/{r['id']}.webp"
                elif os.path.exists(path): os.remove(path)
            else:
                thumb = r["thumbnailMediaUrl"]
        videos.append({"id": r["id"], "platform": r["platform"], "handle": r["profileHandle"],
                       "followers": r.get("profileFollowersCount"), "views": r["viewsCount"], "likes": r.get("likesCount"),
                       "date": r["publishedAt"][:10], "caption": (r.get("caption") or r.get("title") or "").strip(),
                       "thumb": thumb, "url": url, "recent": (TODAY - d).days <= RECENT_DAYS})
    videos.sort(key=lambda v: v["date"])
    return videos

def norm(s):
    return re.sub(r"[\W_]+", "", (s or "").lower())[:40]

def group_crossposts(videos):
    groups = collections.defaultdict(list)
    for v in videos:
        key = norm(v["caption"])
        if len(key) >= 15: groups[(v["handle"].lower(), key)].append(v)
    n = 0
    for vs in groups.values():
        if len(vs) < 2 or len({v["platform"] for v in vs}) < 2: continue
        dates = [datetime.date.fromisoformat(v["date"]) for v in vs]
        if (max(dates) - min(dates)).days > 2: continue
        main = max(vs, key=lambda v: v["views"])
        main["also"] = [{"id": v["id"], "platform": v["platform"], "views": v["views"], "url": v["url"]}
                        for v in sorted(vs, key=lambda v: -v["views"]) if v is not main]
        for v in vs:
            if v is not main: v["dupOf"] = main["id"]
        n += 1
    return n

def summarise(videos):
    by_month = collections.Counter()
    for v in videos: by_month[v["date"][:7]] += v["views"]
    peak_month, peak_views = by_month.most_common(1)[0]
    recent = [v for v in videos if v["recent"]]
    # weekly series, Monday-based, from first video to today
    first = datetime.date.fromisoformat(videos[0]["date"]); first -= datetime.timedelta(days=first.weekday())
    weeks, w = [], first
    while w <= TODAY:
        e = w + datetime.timedelta(days=7)
        vs = [v for v in videos if w.isoformat() <= v["date"] < e.isoformat()]
        top = max(vs, key=lambda v: v["views"])["id"] if vs else None
        weeks.append({"start": w.isoformat(), "views": sum(v["views"] for v in vs), "videos": len(vs), "top": top})
        w = e
    facts = {"peakMonth": month_name(peak_month), "peakViews": fmt(peak_views), "last60Count": len(recent),
             "last60Views": fmt(sum(v["views"] for v in recent)), "firstMonth": month_name(videos[0]["date"][:7]),
             "monthsOver1M": sum(1 for x in by_month.values() if x >= 1_000_000)}
    stats = {"videos": len(videos), "views": sum(v["views"] for v in videos), "recentVideos": len(recent),
             "peakMonth": month_name(peak_month), "peakViews": peak_views, "first": videos[0]["date"], "last": videos[-1]["date"]}
    return facts, stats, weeks

out = []
for slug, (name, kind) in NAMES.items():
    rows = json.load(open(f"data/places/{slug}.json"))["videos"]
    ex = EXCLUDE.get(slug, {})
    rows = [r for r in rows if not any(r["id"].endswith(s) for s in ex) and usable(r) and video_url(r)]
    def find(suffix):
        hits = [r for r in rows if r["id"].endswith(suffix)]
        if len(hits) != 1: sys.exit(f"{slug}: source {suffix} matches {len(hits)} videos")
        return hits[0]
    videos = make_videos(rows, local_thumbs=True)
    grouped = group_crossposts(videos)
    facts, stats, weeks = summarise(videos)
    vd = json.load(open(f"data/verdicts/{slug}.json"))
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
    out.append({"slug": slug, "name": name, "kind": kind, "verdict": True, "check": bool(vd.get("check")),
                "label": vd["label"], "labelReason": vd["labelReason"].format(**facts),
                "call": vd["call"], "summary": vd["summary"], "then": vd["then"], "now": vd["now"], "tags": tags, "quotes": vd["quotes"],
                "sourceSplit": source_split(rows), "stats": stats, "weeks": weeks, "videos": videos})
    print(slug, len(videos), "videos", facts, "sourceSplit", {k: out[-1]["sourceSplit"][k]["shareOfViews"] for k in ("official", "paid", "visitor")}, [(r["profileHandle"], r["viewsCount"]) for r in rows if classify(r) == "paid"], "cross-post groups:", grouped,
          "thumbs missing:", sum(1 for v in videos if not v["thumb"]), "tags", tags)

for slug, (name, kind) in CANDIDATES.items():
    path = f"data/candidates/{slug}.json"
    if not os.path.exists(path): continue
    rows = [r for r in json.load(open(path)) if usable(r)]
    videos = make_videos(rows, local_thumbs=False)
    if len(videos) < MIN_VIDEOS:
        print(slug, "skipped:", len(videos), "videos"); continue
    grouped = group_crossposts(videos)
    facts, stats, weeks = summarise(videos)
    out.append({"slug": slug, "name": name, "kind": kind, "verdict": False, "check": False,
                "label": "None", "labelReason": GENERIC_REASON.format(**facts),
                "call": None, "summary": None, "then": [], "now": [], "tags": [], "quotes": [],
                "stats": stats, "weeks": weeks, "videos": videos})
    print(slug, len(videos), "videos (no verdict)", facts, "cross-post groups:", grouped)

json.dump({"builtAt": TODAY.isoformat(), "recentDays": RECENT_DAYS, "places": out}, open("public/data.json", "w"), ensure_ascii=False)
