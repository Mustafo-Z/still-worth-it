"""Serve the app and store crowd flags in data/flags.json. Standard library only.

    python3 server.py            # http://localhost:8000
    PORT=9000 python3 server.py

GET  /api/flags   counts per video: {"<videoId>": {"ai": 2, "ad": 5, "offtopic": 0, "votes": 7}}
POST /api/flags   {"video": "<videoId>", "kind": "ai" | "ad" | "offtopic" | "none", "device": "<random id>"}

GET  /api/pops    visitor votes per place: {"<slug>": {"pop": 3, "keep": 1, "votes": 4}}
POST /api/pops    {"place": "<slug>", "kind": "pop" | "keep" | "none", "device": "<random id>"}
                  The app only shows the vote buttons after it found the place name on a receipt
                  photo, read on the phone. The server cannot re-check that; it enforces one vote
                  per device per place.

One vote per device per video: voting again replaces the old vote, "none" removes it.
Device ids are stored hashed. Only ids from public/data.json are accepted, and each IP
can post at most 30 times a minute. Everything else is served from public/.
"""
import hashlib, json, os, re, threading, time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(ROOT, "public")
FLAGS = os.path.join(ROOT, "data", "flags.json")
KINDS = ("ai", "ad", "offtopic")
POPS = os.path.join(ROOT, "data", "pops.json")
POP_KINDS = ("pop", "keep")
RATE = 30  # posts per IP per minute

lock = threading.Lock()
hits = {}

def load(path=FLAGS):
    try:
        with open(path) as f: return json.load(f)
    except FileNotFoundError:
        return {}

def save(flags, path=FLAGS):
    tmp = path + ".tmp"
    with open(tmp, "w") as f: json.dump(flags, f, indent=1, sort_keys=True)
    os.replace(tmp, path)

def counts(flags, kinds=KINDS):
    out = {}
    for vid, votes in flags.items():
        c = {k: 0 for k in kinds}
        for kind in votes.values(): c[kind] += 1
        c["votes"] = len(votes)
        out[vid] = c
    return out

def video_ids():
    with open(os.path.join(PUBLIC, "data.json")) as f:
        return {v["id"] for p in json.load(f)["places"] for v in p["videos"]}

IDS = video_ids()
with open(os.path.join(PUBLIC, "data.json")) as f: SLUGS = {p["slug"] for p in json.load(f)["places"]}

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=PUBLIC, **k)

    def send_json(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path.split("?")[0] == "/api/flags":
            with lock: return self.send_json(200, counts(load()))
        if self.path.split("?")[0] == "/api/pops":
            with lock: return self.send_json(200, counts(load(POPS), POP_KINDS))
        return super().do_GET()

    def do_POST(self):
        route = self.path.split("?")[0]
        if route not in ("/api/flags", "/api/pops"): return self.send_json(404, {"error": "not found"})
        pops = route == "/api/pops"
        path, kinds, key, ids = (POPS, POP_KINDS, "place", SLUGS) if pops else (FLAGS, KINDS, "video", IDS)
        ip, now = self.client_address[0], time.time()
        recent = [t for t in hits.get(ip, []) if now - t < 60]
        if len(recent) >= RATE: return self.send_json(429, {"error": "too many votes, try again in a minute"})
        hits[ip] = recent + [now]
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n > 1000: raise ValueError
            body = json.loads(self.rfile.read(n))
            vid, kind, device = body[key], body["kind"], body["device"]
            if vid not in ids or kind not in kinds + ("none",) or not re.fullmatch(r"[\w-]{8,64}", device): raise ValueError
        except (ValueError, KeyError, TypeError):
            return self.send_json(400, {"error": "bad vote"})
        who = hashlib.sha256(device.encode()).hexdigest()[:16]
        with lock:
            flags = load(path)
            votes = flags.setdefault(vid, {})
            if kind == "none": votes.pop(who, None)
            else: votes[who] = kind
            if not votes: flags.pop(vid)
            save(flags, path)
            c = counts(flags, kinds).get(vid, {k: 0 for k in kinds} | {"votes": 0})
        self.send_json(200, c)

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    print(f"Serving on http://localhost:{port}, flags in {os.path.relpath(FLAGS, ROOT)}")
    ThreadingHTTPServer(("", port), Handler).serve_forever()
