#!/usr/bin/env python3
# read aloud, after a build: the paragraphs the backend doesn't have yet are sent to it (the admin token, from
# ~/.idealistic-admin-token, never printed), and its scheduler is told to make what the site has now, in every voice. what's sent is kept in
# speech_sent.json: the next build counts only what's new, and says what it costs. the universe's tour lines go up
# too, but are made only in their guide's voice, right away
#   python3 speech_sync.py            send the new ones
#   python3 speech_sync.py --dry      only say how many, and what it would cost
#   python3 speech_sync.py --tour     only the tour's lines, in their one voice
import json, sys, time, urllib.request
from pathlib import Path

API = "https://api.doremi.chat"
UA = {"user-agent": "idealistic-build"}  # cloudflare turns python's own away
HERE = Path(__file__).resolve().parent
VOICES = ["thalia", "luna", "helena", "apollo", "arcas", "orion", "asteria"]  # as src/speech.ts and the build
PRICE = 0.03  # dollars per 1,000 characters

texts = json.loads((HERE / "speech.json").read_text(encoding="utf-8"))
sent_file = HERE / "speech_sent.json"
sent = set(json.loads(sent_file.read_text(encoding="utf-8"))) if sent_file.exists() else set()
new = {} if "--tour" in sys.argv else {h: t for h, t in texts.items() if h not in sent}
chars = sum(len(t) for t in new.values())
print(f"{len(new)} new paragraphs, {chars:,} characters: ${chars / 1000 * PRICE * len(VOICES):.2f} for {len(VOICES)} voices")
# the universe's tour: its guide's lines, in that helper's voice only (speech_tour.json, from the build)
tour_file = HERE / "speech_tour.json"
tour = json.loads(tour_file.read_text(encoding="utf-8")) if tour_file.exists() else {"voice": "", "texts": {}}
tour_new = {h: t for h, t in tour["texts"].items() if h not in sent}
tour_chars = sum(len(t) for t in tour_new.values())
if tour_new:
    print(f"the tour: {len(tour_new)} new lines, {tour_chars:,} characters: ${tour_chars / 1000 * PRICE:.2f} in {tour['voice']} only")
if not (new or tour_new) or "--dry" in sys.argv:
    sys.exit(0)

token = (Path.home() / ".idealistic-admin-token").read_text().strip()
# the tour's lines go up on their own, marked for their one voice: the backend never makes them in another
def send(items, voices=None):
    for i in range(0, len(items), 100):
        body = {"texts": dict(items[i:i + 100]), **({"voices": voices} if voices else {})}
        req = urllib.request.Request(API + "/admin/speech/texts", method="POST", data=json.dumps(body).encode(),
                                     headers={"authorization": "Bearer " + token, "content-type": "application/json", **UA})
        with urllib.request.urlopen(req, timeout=120) as r:
            print("sent", json.loads(r.read()))


if new:
    send(list(new.items()))
if tour_new:
    send(list(tour_new.items()), [tour["voice"]])

# the scheduler's list becomes just what the website has now, in the build's order (older wording isn't made).
# (not for the tour alone: the list stays as it was)
if "--tour" not in sys.argv:
    req = urllib.request.Request(API + "/admin/speech/queue", method="POST", data=json.dumps({"hashes": list(texts)}).encode(),
                                 headers={"authorization": "Bearer " + token, "content-type": "application/json", **UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        print("waiting to be made", json.loads(r.read())["waiting"])

# the tour's lines, made now in their one voice: asking for one makes it, and it's kept (a file from then on)
made = set()
for h in tour_new:
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(f"{API}/speech/{tour['voice']}/{h}.mp3", headers=UA), timeout=120) as r:
                if r.status == 200 and len(r.read()) > 200:
                    made.add(h)
                    break
        except Exception as e:  # 503: busy, again in a moment
            print("tour line", h, "not yet:", e)
            time.sleep(5)
if tour_new:
    print(f"the tour: {len(made)} of {len(tour_new)} lines made in {tour['voice']}")

# made by the backend's scheduler from here (every 15 minutes), and on the spot when someone listens first
sent_file.write_text(json.dumps(sorted(sent | set(new) | made)), encoding="utf-8")
if new:
    print("sent: the scheduler makes them in every voice, within a few hours")
