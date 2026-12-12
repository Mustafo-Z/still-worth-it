"""Build data/places/<slug>.json for FIX Dessert Chocolatier, Dubai Miracle Garden and Ain Dubai.

Same shape as data/places/kagura.json. Only videos about the place in Dubai are kept (ids listed
below, picked by reading every caption). Videos from the last 60 days come from Oriane's default
projection (with transcripts); older ones keep the basic rows already in data/candidates.
FIX rows come from data/sourced (verdicts branch), minus the ones flagged offTopic there.
"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_places import KEEP, MEDIA_KEEP, video_url

def shape(x):
    r = {k: x.get(k) for k in KEEP}
    r["media"] = [{k: m.get(k) for k in MEDIA_KEEP} for m in (x.get("media") or [])]
    r["videoUrl"] = x.get("videoUrl") or video_url(x)
    return r

def write(slug, name, source, rows):
    rows = [shape(x) for x in rows if x.get("viewsCount") is not None and x.get("publishedAt")]
    rows.sort(key=lambda r: r["publishedAt"])
    json.dump({"slug": slug, "name": name, "source": source, "fetchedAt": "2026-12-12", "videos": rows},
              open(f"data/places/{slug}.json", "w"), ensure_ascii=False, indent=1)
    print(slug, len(rows))

OLDER = {
 "dubai-miracle-garden": "2c17ad dca00a 8cece7 e1d854 8ed325 0d4b40 ad6d50 f092af 307ba6 b2f156 c75cd5 997416 632ca5 7c4d3c 287bdb 8592d3 2a9fba",
 "ain-dubai": "d8829d 5b2448 ae0133 20e4b9 8f57af 1e0713 c71c50 7f29df",
}
NAMES = {"dubai-miracle-garden": "Dubai Miracle Garden", "ain-dubai": "Ain Dubai"}
for slug, keep in OLDER.items():
    keep = keep.split()
    older = [r for r in json.load(open(f"data/candidates/{slug}.json")) if r["id"][-6:] in keep]
    assert len(older) == len(keep), (slug, len(older))
    recent = json.load(open(f"data/raw/places/{slug}_default_ids.json"))["data"]["results"]
    write(slug, NAMES[slug], "Oriane search_contents: default projection for the last 60 days, basic for older videos", older + recent)

src = json.loads(subprocess.run(["git", "show", "origin/verdicts:data/sourced/places/fix-dessert-chocolatier.json"],
                                capture_output=True, text=True, check=True).stdout)
write("fix-dessert-chocolatier", "FIX Dessert Chocolatier", "Oriane search_contents via data/sourced (verdicts branch), on-topic rows only",
      [v for v in src["videos"] if not v.get("offTopic")])
