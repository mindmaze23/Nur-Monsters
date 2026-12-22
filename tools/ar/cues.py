"""Find when each sentence of an AR monologue starts, so kids/act.js can time the monster's moves to its words.

Run from the repository root:  python tools/ar/cues.py 32 35 30
With --emil it times the Emil recordings instead (media/ar/emil/NN.mp3, the `emil` text), as AR_CUES["NN-emil"].
For each monster it splits the monologue in media/ar/monsters.js into sentences, estimates when each one starts
from its length (the voice speaks at a steady pace), and snaps each estimate to the nearest real pause that
ffmpeg's silencedetect finds in media/ar/NN.mp3. The result, one start time in seconds per sentence, goes to
media/ar/cues.js as AR_CUES["NN"]; other monsters already there are kept. media/ar/acts.js refers to sentences
by their index. It prints the sentences with their times, to check and to help write the acts. Needs ffmpeg.
"""
import json
import re
import subprocess
import sys

OUT = "media/ar/cues.js"
NOISE, PAUSE = "-28dB", 0.12   # quieter than NOISE for at least PAUSE seconds counts as a pause
SNAP = 0.8                     # an estimate moves to a real pause only if one is this close (seconds)
POINTS = re.compile("[֑-ׇ]")


def listen(path):
    """Starts of the spoken stretches, and where the speech ends."""
    log = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", f"silencedetect=noise={NOISE}:d={PAUSE}",
                          "-f", "null", "-"], capture_output=True, text=True).stderr
    h, m, s = re.search(r"Duration: (\d+):(\d+):([\d.]+)", log).groups()
    duration = int(h) * 3600 + int(m) * 60 + float(s)
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    begin = ends[0] if starts and starts[0] < 0.05 else 0.0
    finish = starts[-1] if starts and starts[-1] > duration - 1.5 and starts[-1] > begin else duration
    return [begin] + [t for t in ends if begin < t < finish], begin, finish


def weight(sentence):
    # Letters take the time; a trailing "..." is a held pause worth a few letters.
    return len(re.sub(r"[^\w]", "", POINTS.sub("", sentence))) + (4 if sentence.endswith("...") else 1)


def load():
    try:
        return json.loads(re.search(r"AR_CUES = (\{.*\});", open(OUT, encoding="utf-8").read(), re.S).group(1))
    except (OSError, AttributeError):
        return {}


monologues = open("media/ar/monsters.js", encoding="utf-8").read()
cues = load()
emil = "--emil" in sys.argv
for mid in [a for a in sys.argv[1:] if a != "--emil"]:
    entry = re.search(rf'"{mid}": \{{\s*voice: "[^"]*",\s*monologue: "([^"]*)"(?:,\s*emil: "([^"]*)")?', monologues)
    text = entry.group(2) if emil else entry.group(1)
    sentences = [s.strip() for s in re.split(r"(?<=[.!?…])\s+", text) if s.strip()]
    pauses, begin, finish = listen(f"media/ar/emil/{mid}.mp3" if emil else f"media/ar/{mid}.mp3")
    weights = [weight(s) for s in sentences]
    total, done, times = sum(weights), 0, []
    for w in weights:
        guess = begin + (finish - begin) * done / total
        after = times[-1] + 0.15 if times else -1
        later = [p for p in pauses if p > after] or [after]
        near = min(later, key=lambda p: abs(p - guess))
        t = near if abs(near - guess) <= SNAP else max(guess, after)
        times.append(round(t, 2))
        done += w
    cues[f"{mid}-emil" if emil else mid] = times
    print(f"\n{mid}: speech {begin:.2f}-{finish:.2f}s, {len(pauses)} pauses")
    for i, (t, s) in enumerate(zip(times, sentences)):
        print(f"  [{i}] {t:6.2f}s  {s}")

body = ",\n".join(f'  "{k}": {json.dumps(v)}' for k, v in sorted(cues.items()))
with open(OUT, "w", encoding="utf-8", newline="\n") as f:
    f.write('"use strict";\n\n'
            "// When each sentence of an AR monologue starts, in seconds (tools/ar/cues.py).\n"
            "// media/ar/acts.js times a monster's moves by the index of a sentence here.\n"
            f"const AR_CUES = {{\n{body}\n}};\n")
print("\nwrote", OUT)
