"""Build data/places/<slug>.json for the places found by the category discovery searches
(data/raw/discovery/). Same shape as data/places/kagura.json.

Per place: the 25 most-viewed matches (basic projection) plus the 4 most-viewed from the last
60 days (default projection, with transcripts). Rows read as passing mentions are listed in DROP.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_more_places import shape

PLACES = {
    "kite-beach": "Kite Beach", "the-beach-jbr": "The Beach, JBR", "palm-west-beach": "Palm West Beach",
    "j1-beach": "J1 Beach", "surf-club-dubai": "Surf Club", "dubai-festival-city-mall": "Dubai Festival City Mall",
    "ibn-battuta-mall": "Ibn Battuta Mall", "palm-jumeirah-mall": "Palm Jumeirah Mall",
    "mall-of-the-emirates": "Mall of the Emirates", "alserkal-avenue": "Alserkal Avenue", "marq-dubai": "MARQ Dubai",
    "cloud-22": "Cloud 22", "raspoutine-dubai": "Raspoutine",
}
# Passing mentions: store lists, city-wide round-ups, itineraries, a business "near" the place.
DROP = {
    # c4cc7e is a celebrity interview that only carries the #cloud22 tag.
    "cloud-22": "c4cc7e c95eb7 9c2d39 7049a0 fbe361 4121cc a64273 bd5e6b d7f430 a85e27",
    "kite-beach": "333ba8",
    "j1-beach": "8c0f55",
    "surf-club-dubai": "f7c922",
    "palm-west-beach": "26632a",
    "alserkal-avenue": "5de915 7177c5",
    "ibn-battuta-mall": "286cb8 86a0fa bc8159 9ec2a8 eba78d a64320",
    "palm-jumeirah-mall": "a5a57a 13274a 5b6c02 df6334 365f96 fe2c5a",
    "mall-of-the-emirates": "5ea399 45561d 211c12 28f629 800d34 9c873b 286cb8 7067f2 7fa031",
}

if __name__ == "__main__":
    for slug, name in PLACES.items():
        drop = DROP.get(slug, "").split()
        rows = {}
        for kind in ("top_basic", "last60_default"):  # default rows replace the basic copy of the same video
            for r in json.load(open(f"data/raw/places/{slug}_{kind}.json"))["data"]["results"]:
                if r["id"][-6:] in drop or r.get("viewsCount") is None or not r.get("publishedAt"): continue
                rows[r["id"]] = shape(r)
        rows = sorted(rows.values(), key=lambda r: r["publishedAt"])
        json.dump({"slug": slug, "name": name, "fetchedAt": "2026-12-12", "videos": rows,
                   "source": "Oriane search_contents: 25 most-viewed (basic) plus the 4 most-viewed of the last 60 days (default)"},
                  open(f"data/places/{slug}.json", "w"), ensure_ascii=False, indent=1)
        print(slug, len(rows))
