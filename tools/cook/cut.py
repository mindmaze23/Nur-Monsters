"""Cut each of Rivoni's kitchen recordings into its lines, at the long pauses between them.

Run from the repository root:  python tools/cook/cut.py common 13  pancakes 11
Each recording (media/cook/NAME.mp3) says its lines with a long pause between every two, so a recording of n lines has
n - 1 long pauses: the n - 1 longest silences ffmpeg finds. Writes media/cook/NAME-00.mp3, NAME-01.mp3, ...
Needs ffmpeg.
"""
import re
import subprocess
import sys


def silences(path):
    log = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", "silencedetect=noise=-32dB:d=0.18",
                          "-f", "null", "-"], capture_output=True, text=True).stderr
    h, m, s = re.search(r"Duration: (\d+):(\d+):([\d.]+)", log).groups()
    duration = int(h) * 3600 + int(m) * 60 + float(s)
    starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    return list(zip(starts, ends + [duration] * (len(starts) - len(ends)))), duration


args = sys.argv[1:]
for name, n in zip(args[::2], map(int, args[1::2])):
    src = f"media/cook/{name}.mp3"
    gaps, duration = silences(src)
    inner = [g for g in gaps if g[0] > 0.05 and g[1] < duration - 0.05]
    cuts = sorted(sorted(inner, key=lambda g: g[0] - g[1])[: n - 1])
    if len(cuts) != n - 1:
        sys.exit(f"{name}: found {len(cuts)} long pauses, expected {n - 1}")
    bounds = [0.0] + [(a + b) / 2 for a, b in cuts] + [duration]
    for i in range(n):
        a, b = bounds[i], bounds[i + 1]
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", src, "-ss", f"{a:.3f}", "-to", f"{b:.3f}",
                        "-af", "silenceremove=start_periods=1:start_threshold=-40dB,areverse,silenceremove=start_periods=1:start_threshold=-40dB,areverse",
                        "-codec:a", "libmp3lame", "-q:a", "4", f"media/cook/{name}-{i:02d}.mp3"], check=True)
        print(f"{name}-{i:02d}  {a:6.2f} - {b:6.2f}")
