"""Pick the monster for the next bedtime story.

Run from the repository root:  python tools/bedtime/pick.py 12,40,3
The argument is the monster ids of the latest stories, newest first (up to 19, from the nur_bedtime table). Prints one
JSON object: a random monster that is not among them, with its name, home, traits, Kolbo voice and AR monologue (the
monologue shows how the monster talks). No argument: any monster.
"""
import json
import random
import re
import sys
import unicodedata

sys.stdout.reconfigure(encoding="utf-8")


def js_value(path, name):
    text = open(path, encoding="utf-8").read()
    m = re.search(rf"const {name} = (\[.*?\]);\n", text, re.S)
    return json.loads(m.group(1))


def ar_monsters(path):
    text = open(path, encoding="utf-8").read()
    out = {}
    for nn, body in re.findall(r'"(\d\d)": \{(.*?)\n  \}', text, re.S):
        voice = re.search(r'voice: "([^"]+)"', body)
        mono = re.search(r'monologue: "([^"]*)"', body)
        out[int(nn)] = {"voice": voice and voice.group(1), "monologue": mono and mono.group(1)}
    return out


def plain(s):
    return "".join(c for c in unicodedata.normalize("NFD", s or "") if not unicodedata.combining(c))


monsters = js_value("kids/data.js", "MONSTERS")
voices = ar_monsters("media/ar/monsters.js")
recent = {int(x) for x in (sys.argv[1] if len(sys.argv) > 1 else "").split(",") if x.strip()}
pool = [m for m in monsters if m["id"] not in recent and voices.get(m["id"], {}).get("voice")]
m = random.choice(pool)
v = voices[m["id"]]
print(json.dumps({"id": m["id"], "name": m["name"], "where": m["where"], "traits": m["traits"],
                  "voice": v["voice"], "monologue": plain(v["monologue"])}, ensure_ascii=False, indent=1))
