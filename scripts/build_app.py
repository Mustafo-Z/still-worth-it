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
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bias  # undisclosed promos and the trust flags

TODAY = datetime.date(2026, 12, 12)
RECENT_DAYS = 60
NAMES = {"kagura": ("Kagura", "Japanese buffet, International City"),
         "global-village": ("Global Village", "Seasonal festival park"),
         "museum-of-the-future": ("Museum of the Future", "Museum, Sheikh Zayed Road"),
         "fix-dessert-chocolatier": ("FIX Dessert Chocolatier", "Dubai chocolate, pop-ups and Careem"),
         "dubai-miracle-garden": ("Dubai Miracle Garden", "Seasonal flower garden"),
         "ain-dubai": ("Ain Dubai", "Observation wheel, Bluewaters")}
# Categories for the chips on the bubble screen. A place can sit in more than one.
CATEGORIES = [("food", "Food & drink"), ("attractions", "Attractions"), ("shopping", "Fashion & shopping"),
              ("popups", "Pop-ups & events"), ("nightlife", "Nightlife"), ("beaches", "Beaches")]
PLACE_CATEGORIES = {
    "kagura": ["food"], "fix-dessert-chocolatier": ["food", "popups"], "claro-speciality-coffee": ["food"],
    "godiva-cafe-dubai": ["food"], "mara-lounge": ["food"],
    "global-village": ["attractions", "popups"], "museum-of-the-future": ["attractions"], "ain-dubai": ["attractions"],
    "dubai-miracle-garden": ["attractions"], "house-of-hype": ["attractions"],
    "kite-beach": ["beaches", "popups"], "the-beach-jbr": ["beaches"], "palm-west-beach": ["beaches"], "j1-beach": ["beaches"],
    "surf-club-dubai": ["nightlife", "beaches"], "marq-dubai": ["nightlife"], "cloud-22": ["nightlife"], "raspoutine-dubai": ["nightlife"],
    "dubai-festival-city-mall": ["shopping", "popups"], "ibn-battuta-mall": ["shopping"], "palm-jumeirah-mall": ["shopping"],
    "mall-of-the-emirates": ["shopping"], "alserkal-avenue": ["popups"],
}
CANDIDATES = {"house-of-hype": ("House of Hype", "Immersive attraction"),
              "claro-speciality-coffee": ("Claro Speciality Coffee", "Speciality coffee"),
              "mara-lounge": ("Mara Lounge", "Lounge"),
              "godiva-cafe-dubai": ("Godiva Cafe", "Cafe"),
              # Found by the category discovery searches (data/raw/discovery).
              "kite-beach": ("Kite Beach", "Public beach, Umm Suqeim"),
              "the-beach-jbr": ("The Beach, JBR", "Beachfront mall and beach"),
              "palm-west-beach": ("Palm West Beach", "Beach promenade, Palm Jumeirah"),
              "j1-beach": ("J1 Beach", "Beach clubs, La Mer"),
              "surf-club-dubai": ("Surf Club", "Beach club, Palm West Beach"),
              "dubai-festival-city-mall": ("Dubai Festival City Mall", "Mall, Festival City"),
              "ibn-battuta-mall": ("Ibn Battuta Mall", "Mall, Jebel Ali"),
              "palm-jumeirah-mall": ("Palm Jumeirah Mall", "Mall, Palm Jumeirah"),
              "mall-of-the-emirates": ("Mall of the Emirates", "Mall, Al Barsha"),
              "alserkal-avenue": ("Alserkal Avenue", "Arts district, Al Quoz"),
              "marq-dubai": ("MARQ Dubai", "Nightclub"),
              "cloud-22": ("Cloud 22", "Rooftop pool lounge, Atlantis The Royal"),
              "raspoutine-dubai": ("Raspoutine", "Nightclub, DIFC")}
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
MONTHS = "January February March April May June July August September October November December".split()
# Who posted it. Rule from data/sourced/README.md (verdicts branch): venue, tourism or brand accounts,
# then paid disclosures in the caption or transcript; everything else is a regular visitor's post.
TOURISM = {"visitpalmjumeirah", "dxbfitchallenge", "visit.dubai", "visitdubai.ar", "visitdubai.ru", "visitdubai.af", "dubai.official", "dubaifestivals"}
VENUE = {"kagura": {"kaguradxb", "kaguradxbuae"}, "fix-dessert-chocolatier": {"fixdessertchocolatier"}, "global-village": {"globalvillageuae", "fiestastreetgv"},
         "museum-of-the-future": {"museumofthefuture"}, "ain-dubai": {"aindubai"},
         "dubai-miracle-garden": {"dubaimiraclegarden", "dubaimiraclegarden1"}, "house-of-hype": {"househype", "houseofhype.dxb"},
         "claro-speciality-coffee": {"clarospecialitycoffee"}, "mara-lounge": {"mara.lounge", "maralounge"},
         "the-beach-jbr": {"thebeachdubai"}, "palm-west-beach": {"palmwestbeach"}, "j1-beach": {"j1beachdubai"},
         "surf-club-dubai": {"surfclubdubai"}, "dubai-festival-city-mall": {"dubaifestivalcitymall", "dfcmall.official"},
         "ibn-battuta-mall": {"ibnbattutamall"}, "palm-jumeirah-mall": {"palmjumeirahmall"},
         "mall-of-the-emirates": {"malloftheemirates"}, "alserkal-avenue": {"alserkalavenue"}, "marq-dubai": {"marqdubai"},
         "cloud-22": {"cloud22dubai"}, "raspoutine-dubai": {"raspoutine.dubai"}}
BRANDS = {"kiriarabia", "persilshampooarabia", "anghami", "trypuff", "carnistore", "organic.beauty.ae", "theqapp_uae", "alamia.spices", "dubairoyaltourism", "dsk.travels.dubai", "cobonedubai",
          "du", "makemytrip", "wondergifts.ae", "mehzclavibes", "apronsandhammers", "etchstudio.ae", "pearlslilyevents", "dreamdubai", "emirates"}
PAID_RE = re.compile(r"(?i)#ad\b|\bad\b|#?sponsored\b|#?gifted\b|paid partnership|collab with")
# Read by hand: the caption invites people to join a campaign run with the place, with prizes for views.
CAMPAIGN = {"90f25f": "#LearnOnTikTok campaign with the museum, prizes for views",
            "b85da": "Promotes the DORCO SLEEK pop-up touring the malls"}
# Lifestyle and news publishers. They cover openings, often on invitation, so they are not visitors either.
MEDIA = {"timeoutdubai", "curlytalesme", "savoirflair", "ahlanlivedubai", "marieclairearabia", "jamaloukimag",
         "gulfbuzz", "mojeh_magazine", "lovindubai", "dubaidailydeals", "uae_barq", "rumba.dxb"}
NOT_PAID = {"83de4e": '"AD 139" is the price in dirhams, not an ad'}

def source_of(slug, r):
    h = r["profileHandle"].lower()
    for x, why in CAMPAIGN.items():
        if r["id"].endswith(x): return "campaign", why
    if h in VENUE.get(slug, ()): return "venue", None
    if h in TOURISM: return "tourism", None
    if h in BRANDS: return "brand", None
    if h in MEDIA: return "media", None
    m = PAID_RE.search(video_text(r))
    if m and not any(r["id"].endswith(x) for x in NOT_PAID): return "paid", m.group(0)
    src = bias.extra(r, video_text(r))
    # Posts people using the app agree are AI-generated, an ad, or off-topic stop counting as visitors.
    return src if src[0] else bias.crowd(FLAGS, r["id"])

FLAGS = bias.load_flags("data/flags.json")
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

def make_videos(slug, rows, local_thumbs):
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
        src, word = source_of(slug, r)
        # Oriane's read of the comments under the video, -1 to 1. Confidence 0 means it was not scored.
        mood = r.get("commentsGlobalSentimentPolarity") if r.get("commentsGlobalSentimentPolarityConfidence") else None
        videos.append({"source": src, "paidWord": word, "id": r["id"], "platform": r["platform"], "handle": r["profileHandle"],
                       "followers": r.get("profileFollowersCount"), "views": r["viewsCount"], "likes": r.get("likesCount"),
                       "comments": r.get("commentsCount"), "mood": mood, "date": r["publishedAt"][:10], "caption": (r.get("caption") or r.get("title") or "").strip(),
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
    split = collections.Counter()
    for v in videos: split[v["source"] or "visitor"] += v["views"]
    stats["split"] = dict(split)
    return facts, stats, weeks

INDEX = json.load(open("data/index.json")) if os.path.exists("data/index.json") else {}
out = []
for slug, (name, kind) in NAMES.items():
    rows = json.load(open(f"data/places/{slug}.json"))["videos"]
    ex = EXCLUDE.get(slug, {})
    rows = [r for r in rows if not any(r["id"].endswith(s) for s in ex) and usable(r) and video_url(r)]
    def find(suffix):
        hits = [r for r in rows if r["id"].endswith(suffix)]
        if len(hits) != 1: sys.exit(f"{slug}: source {suffix} matches {len(hits)} videos")
        return hits[0]
    videos = make_videos(slug, rows, local_thumbs=True)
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
    # How many of each line's sources are not regular visitors, and how far recent posts can be trusted.
    by_id = {v["id"]: v for v in videos}
    for part in ("then", "now"):
        for line in vd[part]:
            line["sold"] = sum(1 for i in line["sources"] if by_id[i]["source"])
    tr = bias.trust(videos, TODAY.isoformat()[:7])
    tags = []
    for t in vd["tags"]:
        ids = [r["id"] for r in rows if re.search(t["match"], video_text(r), re.I)]
        if ids: tags.append({"tag": t["tag"], "count": len(ids)})
    out.append({"slug": slug, "name": name, "kind": kind, "categories": PLACE_CATEGORIES.get(slug, []), "verdict": True, "trust": tr,
                "check": bool(vd.get("check")) or bool({"thin", "promoHeavy", "trendShift"} & set(tr["flags"])),
                "label": vd["label"], "labelReason": vd["labelReason"].format(**facts),
                "call": vd["call"], "summary": vd["summary"], "then": vd["then"], "now": vd["now"], "tags": tags, "quotes": vd["quotes"],
                "stats": stats, "weeks": weeks, "index": INDEX.get(slug), "videos": videos})
    print(slug, "split", {k: f"{x/stats['views']:.0%}" for k, x in stats["split"].items()}, "trust", tr["flags"],
          "voices", tr["voices"], "trend all/visitors", tr["labelAll"], tr["labelVisitors"])
    print(slug, len(videos), "videos", facts, "cross-post groups:", grouped,
          "thumbs missing:", sum(1 for v in videos if not v["thumb"]), "tags", tags)

for slug, (name, kind) in CANDIDATES.items():
    path = f"data/candidates/{slug}.json"
    if not os.path.exists(path): path = f"data/places/{slug}.json"
    if not os.path.exists(path): continue
    rows = json.load(open(path))
    rows = [r for r in (rows["videos"] if isinstance(rows, dict) else rows) if usable(r)]
    videos = make_videos(slug, rows, local_thumbs=False)
    if len(videos) < MIN_VIDEOS:
        print(slug, "skipped:", len(videos), "videos"); continue
    grouped = group_crossposts(videos)
    facts, stats, weeks = summarise(videos)
    out.append({"slug": slug, "name": name, "kind": kind, "categories": PLACE_CATEGORIES.get(slug, []), "verdict": False, "check": False,
                "trust": bias.trust(videos, TODAY.isoformat()[:7]),
                "label": "None", "labelReason": GENERIC_REASON.format(**facts),
                "call": None, "summary": None, "then": [], "now": [], "tags": [], "quotes": [],
                "stats": stats, "weeks": weeks, "index": INDEX.get(slug), "videos": videos})
    print(slug, "split", {k: f"{x/stats['views']:.0%}" for k, x in stats["split"].items()})
    print(slug, len(videos), "videos (no verdict)", facts, "cross-post groups:", grouped)

missing = [p["slug"] for p in out if not p["categories"]]
if missing: print("  no category for:", missing)
json.dump({"builtAt": TODAY.isoformat(), "recentDays": RECENT_DAYS,
           "categories": [{"key": k, "label": l} for k, l in CATEGORIES], "places": out}, open("public/data.json", "w"), ensure_ascii=False)
