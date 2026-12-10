#!/usr/bin/env python3
# read aloud, after a build: the paragraphs the backend doesn't have yet are sent to it (the admin token, from
# ~/.idealistic-admin-token, never printed), then each is made in every voice now, so nobody waits for it. what's
# done is kept in speech_sent.json: the next build counts only what's new, and says what it costs
#   python3 speech_sync.py            send and make the new ones
#   python3 speech_sync.py --dry      only say how many, and what it would cost
import json, sys, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

API = "https://api.doremi.chat"
UA = {"user-agent": "idealistic-build"}  # cloudflare turns python's own away
HERE = Path(__file__).resolve().parent
VOICES = ["thalia", "luna", "helena", "apollo", "arcas", "orion"]  # as src/speech.ts and the build
PRICE = 0.03  # dollars per 1,000 characters

texts = json.loads((HERE / "speech.json").read_text(encoding="utf-8"))
sent_file = HERE / "speech_sent.json"
sent = set(json.loads(sent_file.read_text(encoding="utf-8"))) if sent_file.exists() else set()
new = {h: t for h, t in texts.items() if h not in sent}
chars = sum(len(t) for t in new.values())
print(f"{len(new)} new paragraphs, {chars:,} characters: ${chars / 1000 * PRICE * len(VOICES):.2f} for {len(VOICES)} voices")
if not new or "--dry" in sys.argv:
    sys.exit(0)

token = (Path.home() / ".idealistic-admin-token").read_text().strip()
items = list(new.items())
for i in range(0, len(items), 500):
    req = urllib.request.Request(API + "/admin/speech/texts", method="POST",
                                 data=json.dumps({"texts": dict(items[i:i + 500])}).encode(),
                                 headers={"authorization": "Bearer " + token, "content-type": "application/json", **UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        print("sent", json.loads(r.read()))


def make(job):
    voice, h = job
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(f"{API}/speech/{voice}/{h}.mp3", headers=UA), timeout=120) as r:
                r.read()
                return h, True
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return h, False
        except Exception:
            pass
        time.sleep(2 + attempt * 3)
    return h, False


jobs = [(v, h) for h in new for v in VOICES]
ok = {}
done = 0
with ThreadPoolExecutor(6) as pool:
    for h, good in pool.map(make, jobs):
        ok[h] = ok.get(h, 0) + (1 if good else 0)
        done += 1
        if done % 300 == 0:
            print(f"{done} of {len(jobs)}", flush=True)
finished = {h for h, n in ok.items() if n == len(VOICES)}
sent_file.write_text(json.dumps(sorted(sent | finished)), encoding="utf-8")
print(f"made: {len(finished)} of {len(new)} paragraphs in every voice; the rest go again next time")
