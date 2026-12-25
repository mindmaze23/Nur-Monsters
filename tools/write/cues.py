"""Cut each writing-notebook recording into its pieces: the introduction, one piece per letter, the closing line.

Run from the repository root:  python tools/write/cues.py 23 19 ...
The text (tools/write/script.py) puts a long pause before every letter and before the closing line, so a recording of
a name with n letters has n + 1 long pauses: those are the n + 1 longest silences ffmpeg finds in media/write/NN.mp3.
Writes WRITE_CUES["NN"] = { pieces: [[from, to], ...] } to media/write/cues.js (others already there are kept), and
prints the pieces to check. Needs ffmpeg.
"""
import json
import re
import subprocess
import sys

sys.path.insert(0, "tools/write")
from script import letters  # noqa: E402

OUT = "media/write/cues.js"


def silences(path):
    log = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", "silencedetect=noise=-32dB:d=0.18",
                          "-f", "null", "-"], capture_output=True, text=True).stderr
    h, m, s = re.search(r"Duration: (\d+):(\d+):([\d.]+)", log).groups()
    duration = int(h) * 3600 + int(m) * 60 + float(s)
    starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    return list(zip(starts, ends + [duration] * (len(starts) - len(ends)))), duration


def load():
    try:
        return json.loads(re.search(r"WRITE_CUES = (\{.*\});", open(OUT, encoding="utf-8").read(), re.S).group(1))
    except (OSError, AttributeError):
        return {}


source = open("kids/data.js", encoding="utf-8").read()
names = {f"{m['id']:02d}": m["name"] for m in json.loads(re.search(r"const MONSTERS = (\[.*?\]);", source, re.S).group(1))}
cues = load()
for nn in sys.argv[1:]:
    gaps, duration = silences(f"media/write/{nn}.mp3")
    n = len(letters(names[nn]))
    # Speech starts after a leading silence and ends before a trailing one.
    begin = gaps[0][1] if gaps and gaps[0][0] <= 0.05 else 0.0
    finish = gaps[-1][0] if gaps and gaps[-1][1] >= duration - 0.05 else duration
    inner = [g for g in gaps if g[0] > begin and g[1] < finish]
    cut = sorted(sorted(inner, key=lambda g: g[1] - g[0], reverse=True)[:n + 1])
    if len(cut) < n + 1:
        print(f"{nn}: only {len(cut)} pauses for {n} letters, check the recording")
        continue
    edges = [begin] + [x for g in cut for x in g] + [finish]
    pieces = [[round(edges[i] - (0.04 if i else 0), 2), round(edges[i + 1] + 0.06, 2)] for i in range(0, len(edges), 2)]
    cues[nn] = {"pieces": pieces}
    print(nn, names[nn], pieces)

body = ",\n".join(f'  "{k}": {json.dumps(v)}' for k, v in sorted(cues.items()))
with open(OUT, "w", encoding="utf-8", newline="\n") as f:
    f.write('"use strict";\n\n'
            "// Where each piece of a writing-notebook recording starts and ends, in seconds (tools/write/cues.py):\n"
            "// the introduction, one piece per letter of the name, and the closing line.\n"
            f"const WRITE_CUES = {{\n{body}\n}};\n")
print("wrote", OUT)
