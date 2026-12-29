"""Cut one narrator recording into its lines, at the long pauses between them.

Run from the repository root:  python3 tools/results/cut.py RECORDING.mp3 hide-00 hide-01 ...
The recording says the named lines in order with [long pause] between them. Writes media/results/NAME.mp3. Needs ffmpeg.
"""
import os
import re
import subprocess
import sys

src, names = sys.argv[1], sys.argv[2:]
log = subprocess.run(["ffmpeg", "-hide_banner", "-i", src, "-af", "silencedetect=noise=-32dB:d=0.8", "-f", "null", "-"],
                     capture_output=True, text=True).stderr
h, m, s = re.search(r"Duration: (\d+):(\d+):([\d.]+)", log).groups()
duration = int(h) * 3600 + int(m) * 60 + float(s)
gaps = list(zip(map(float, re.findall(r"silence_start: (-?[\d.]+)", log)), map(float, re.findall(r"silence_end: ([\d.]+)", log))))
gaps = [g for g in gaps if g[0] > .05 and g[1] < duration - .05]
if len(gaps) != len(names) - 1:
    sys.exit(f"{len(gaps)} long pauses for {len(names)} lines")
os.makedirs("media/results", exist_ok=True)
starts, ends = [0.0] + [b - .08 for _, b in gaps], [a + .15 for a, _ in gaps] + [duration]
for name, a, b in zip(names, starts, ends):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", src, "-ss", f"{a:.3f}", "-to", f"{b:.3f}", "-codec:a", "libmp3lame",
                    "-q:a", "4", f"media/results/{name}.mp3"], check=True)
    print(f"{name}  {b - a:.2f}s")
