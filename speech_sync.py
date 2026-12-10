#!/usr/bin/env python3
# read aloud, after a build: the paragraphs the backend doesn't have yet are sent to it (the admin token, from
# ~/.idealistic-admin-token, never printed), and its scheduler is told to make what the site has now, in every voice. what's sent is kept in
# speech_sent.json: the next build counts only what's new, and says what it costs
#   python3 speech_sync.py            send the new ones
#   python3 speech_sync.py --dry      only say how many, and what it would cost
import json, sys, urllib.request
from pathlib import Path

API = "https://api.doremi.chat"
UA = {"user-agent": "idealistic-build"}  # cloudflare turns python's own away
HERE = Path(__file__).resolve().parent
VOICES = ["thalia", "luna", "helena", "apollo", "arcas", "orion", "asteria"]  # as src/speech.ts and the build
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
for i in range(0, len(items), 100):
    req = urllib.request.Request(API + "/admin/speech/texts", method="POST",
                                 data=json.dumps({"texts": dict(items[i:i + 100])}).encode(),
                                 headers={"authorization": "Bearer " + token, "content-type": "application/json", **UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        print("sent", json.loads(r.read()))

# the scheduler's list becomes just what the website has now, in the build's order (older wording isn't made)
req = urllib.request.Request(API + "/admin/speech/queue", method="POST", data=json.dumps({"hashes": list(texts)}).encode(),
                             headers={"authorization": "Bearer " + token, "content-type": "application/json", **UA})
with urllib.request.urlopen(req, timeout=120) as r:
    print("waiting to be made", json.loads(r.read())["waiting"])

# made by the backend's scheduler from here (every 15 minutes), and on the spot when someone listens first
sent_file.write_text(json.dumps(sorted(sent | set(new))), encoding="utf-8")
print("sent: the scheduler makes them in every voice, within a few hours")
