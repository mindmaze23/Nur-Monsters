"""The shouts of hide and seek: every monster saying its own name, cut out of its writing-notebook recording.

Run from the repository root:  python tools/hide/names.py [NN ...]
Each media/write/NN.mp3 opens with "השם שלי הוא X, וככה כותבים...". A local Hebrew speech model (faster-whisper,
ivrit-ai/whisper-large-v3-turbo-ct2) finds X in it; the cut is moved to the quietest point before the name and to the
pause after it, and the piece goes, louder and even, to media/hide/NN.mp3. Every piece is then read back by the model
and printed beside the name, to check. Costs no credits. Needs ffmpeg.
"""
import json
import re
import subprocess
import sys

import numpy as np
from faster_whisper import WhisperModel
from faster_whisper.audio import decode_audio

SR = 16000
# NN: (start, end) in seconds, set by hand where the cut found by itself lost a consonant or kept a bit of "הוא".
CUTS = {
    "02": (0.77, 1.33), "04": (0.65, 1.39), "08": (0.75, 1.34), "10": (0.79, 1.52), "12": (0.80, 1.53), "13": (0.79, 1.57),
    "14": (0.71, 1.22), "19": (0.69, 1.23), "21": (0.89, 1.65), "24": (0.76, 1.43), "27": (0.74, 1.44), "30": (0.86, 1.38),
    "32": (0.75, 1.45), "36": (0.79, 1.58), "41": (0.0, 0.83), "43": (0.75, 1.33), "45": (0.95, 1.73),
}
# Recorded for the shout itself: in the notebook this name comes out wrong ("Karchón" is read "kar-tch-on").
SOURCES = {"41": "tools/hide/41.mp3"}
LOUD = 0.2   # every shout gets the same average level


def model():
    name = "ivrit-ai/whisper-large-v3-turbo-ct2"
    try:
        m = WhisperModel(name, device="cuda", compute_type="float16")
        list(m.transcribe(np.zeros(SR, np.float32), language="he")[0])
        return m
    except (RuntimeError, ValueError):
        return WhisperModel(name, device="cpu", compute_type="int8")


def level(a, frame=0.01):
    n = int(SR * frame)
    return np.array([np.sqrt((a[i:i + n] ** 2).mean() + 1e-12) for i in range(0, len(a) - n, n)])


def find(m, nn, intro):
    a = decode_audio(f"media/write/{nn}.mp3", sampling_rate=SR)[:int(intro * SR)]
    segments, _ = m.transcribe(a, language="he", word_timestamps=True, initial_prompt="השם שלי הוא נוריק, וככה כותבים את השם שלי:")
    words = [(w.word.strip(), w.start, w.end) for s in segments for w in s.words]
    hu = next(i for i, w in enumerate(words) if w[0].startswith("הוא"))
    so = next(i for i, w in enumerate(words) if w[0].startswith("וככה"))
    lv, at = level(a), words[hu][2]
    lo, hi = int((at - 0.06) * 100), int((at + 0.06) * 100)
    start = (lo + int(np.argmin(lv[lo:hi]))) / 100
    # The longest quiet stretch between the name and "וככה" is the comma's pause; the name ends where it starts.
    lo, hi = int((words[so - 1][2] - 0.15) * 100), int((words[so][1] + 0.3) * 100)
    best, run = (0, lo), 0
    for i in range(lo, min(hi, len(lv))):
        run = run + 1 if lv[i] < 0.02 else 0
        best = max(best, (run, i - run + 1))
    return start, (best[1] / 100 + 0.05) if best[0] >= 4 else words[so][1]


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    grab = lambda path, name: json.loads(re.search(rf"{name} = ([\[{{].*?[\]}}]);", open(path, encoding="utf-8").read(), re.S).group(1))
    cues = grab("media/write/cues.js", "WRITE_CUES")
    names = {f"{m['id']:02d}": m["name"] for m in grab("kids/data.js", "const MONSTERS")}
    m = model()
    for nn in sys.argv[1:] or sorted(names):
        start, end = CUTS.get(nn) or find(m, nn, cues[nn]["pieces"][0][1])
        long, out = end - start, f"media/hide/{nn}.mp3"
        a = decode_audio(SOURCES.get(nn, f"media/write/{nn}.mp3"), sampling_rate=44100)[int(start * 44100):int(end * 44100)].copy()
        a[:220] *= np.linspace(0, 1, 220)
        a[-1764:] *= np.linspace(1, 0, 1764)
        a = np.tanh(a * LOUD / np.sqrt((a ** 2).mean())) * 0.95   # a soft ceiling, so the loud moments do not crackle
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", "44100", "-ac", "1", "-i", "-", "-b:a", "96k", out],
                       input=a.astype(np.float32).tobytes(), check=True)
        a = decode_audio(out, sampling_rate=SR)
        heard = " ".join(s.text.strip() for s in m.transcribe(np.pad(a, SR // 2), language="he")[0])
        print(f"{nn} {names[nn]:<10} {start:.2f}-{end:.2f} ({long:.2f}s) rms {np.sqrt((a ** 2).mean()):.3f} peak {abs(a).max():.2f} heard: {heard}")
