"""Merge the raw Oriane basic rows per candidate, drop off-topic rows and rows
without views or a posted date, and write data/candidates/<slug>.json."""
import json, glob, re, os, collections, datetime

RELEVANT = {
    "house-of-hype": r"house\s*of\s*hype|househype",
    "claro-speciality-coffee": r"claro\s*special?i?ty\s*coffee|clarospecial",
    "godiva-cafe-dubai": r"godiva",
    "mara-lounge": r"mara\s*lounge|breakbymara",
    "kagura": r"kagura",
    "global-village": r"global\s*village|globalvillage|القرية العالمية",
    "museum-of-the-future": r"museum\s*of\s*the\s*future|museumofthefuture|متحف المستقبل",
    "ain-dubai": r"ain\s*dubai|aindubai|عين دبي",
    "dubai-miracle-garden": r"miracle\s*garden|miraclegarden",
}
NEEDS_DUBAI = {"godiva-cafe-dubai", "mara-lounge", "kagura", "global-village", "dubai-miracle-garden"}
EXCLUDE = {
    "godiva-cafe-dubai": r"gangnam|seoul|korea|韓国|cheesecakefactory|hershey|guardian_us|geantuae|R\$",
    "mara-lounge": r"abu dhabi|dubai_flowers",
}
DUBAI = r"dubai|dxb|uae|دبي|emirates"
TODAY = datetime.date(2026, 12, 12)


def text(x):
    parts = [x.get("caption") or "", x.get("title") or "", " ".join(x.get("hashtags") or []),
             x.get("profileHandle") or "", x.get("profileDisplayName") or ""]
    parts += [m.get("profileHandle") or "" for m in (x.get("mentions") or [])]
    return " ".join(parts)


def load(slug):
    rows = {}
    for f in sorted(glob.glob(f"data/raw/candidates/{slug}_*.json")):
        for x in json.load(open(f))["data"]["results"]:
            rows.setdefault(x["id"], x)
    return list(rows.values())


def clean(slug, rows):
    keep = []
    for x in rows:
        if x.get("viewsCount") is None or not x.get("publishedAt"):
            continue
        t = text(x)
        if not re.search(RELEVANT[slug], t, re.I):
            continue
        if slug in NEEDS_DUBAI and not re.search(DUBAI, t, re.I):
            continue
        if slug in EXCLUDE and re.search(EXCLUDE[slug], t, re.I):
            continue
        keep.append(x)
    return sorted(keep, key=lambda x: x["publishedAt"])


if __name__ == "__main__":
    os.makedirs("data/candidates", exist_ok=True)
    for slug in RELEVANT:
        raw = load(slug)
        rows = clean(slug, raw)
        json.dump(rows, open(f"data/candidates/{slug}.json", "w"), ensure_ascii=False, indent=1)
        by = collections.Counter()
        for x in rows:
            by[x["publishedAt"][:7]] += x["viewsCount"]
        last60 = sum(1 for x in rows if (TODAY - datetime.date.fromisoformat(x["publishedAt"][:10])).days <= 60)
        print(f"\n{slug}: raw {len(raw)} kept {len(rows)} last60 {last60} views {sum(x['viewsCount'] for x in rows)}")
        print("  " + " ".join(f"{m}:{v/1e6:.1f}M" for m, v in sorted(by.items())))
