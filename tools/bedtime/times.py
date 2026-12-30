"""Find where a bedtime recording's two good-night endings start and end.

Run:  python tools/bedtime/times.py <audio URL or path>
A bedtime recording says the story, a long pause, the good night to Nur, a long pause, the good night to Emil. The two
longest silences inside it are those pauses. Prints the JSON the nur_bedtime row needs: body_end, nur_start, nur_end,
emil_start, emil_end (seconds). The site plays the story up to body_end, then the chosen kid's ending. Needs ffmpeg.
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request

src = sys.argv[1]
if src.startswith("http"):
    fd, path = tempfile.mkstemp(suffix=".mp3")
    os.close(fd)
    urllib.request.urlretrieve(src, path)
else:
    path = src
log = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", "silencedetect=noise=-32dB:d=0.3", "-f", "null", "-"],
                     capture_output=True, text=True).stderr
h, m, s = re.search(r"Duration: (\d+):(\d+):([\d.]+)", log).groups()
duration = int(h) * 3600 + int(m) * 60 + float(s)
starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", log)]
ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
gaps = [g for g in zip(starts, ends) if g[0] > 0.5 and g[1] < duration - 0.3]
if len(gaps) < 2:
    sys.exit(f"found {len(gaps)} pauses, expected at least 2")
(a1, b1), (a2, b2) = sorted(sorted(gaps, key=lambda g: g[0] - g[1])[:2])
if a2 < duration * 0.5:
    sys.exit("the two longest pauses are not near the end: check the recording")
print(json.dumps({"body_end": round(a1 + 0.25, 2), "nur_start": round(max(b1 - 0.1, a1), 2), "nur_end": round(a2 + 0.25, 2),
                  "emil_start": round(max(b2 - 0.1, a2), 2), "emil_end": round(duration, 2), "duration": round(duration, 2)}))
