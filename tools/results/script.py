"""The recordings the games need for results and for hide and seek, and the text of each.

Run from the repository root:  python3 tools/results/script.py            lists what is still missing
                               python3 tools/results/script.py --all      prints every line as JSON
media/results/NAME.mp3  the narrator (Shira) reading a result
media/hide/NN.mp3       the monster shouting its own name, in its own voice, when it is caught in the yard
Names that Hebrew could be read another way are in Latin letters, as in tools/write/script.py.
"""
import json
import os
import re
import sys

sys.path.insert(0, "tools/write")
from script import SAYS  # noqa: E402

ONES = ["", "אחת", "שתיים", "שלוש", "ארבע", "חמש", "שש", "שבע", "שמונה", "תשע"]
TENS = ["", "עשר", "עשרים", "שלושים", "ארבעים", "חמישים", "שישים"]
TOP = 60   # kids/hide.js says "hide-many" above this


def number(n):
    if n == 2:
        return "שתי"
    if n < 10:
        return ONES[n]
    if n < 20:
        return "עשר" if n == 10 else ("שתים" if n == 12 else ONES[n - 10]) + " עשרה"
    return TENS[n // 10] + (f" ו{ONES[n % 10]}" if n % 10 else "")


def narrator():
    out = {"hide-00": "המפלצות התחבאו טוב! בסיבוב הבא נתפוס אותן.", "hide-01": "תפסת מפלצת אחת!"}
    out |= {f"hide-{n:02d}": f"תפסת {number(n)} מפלצות!" for n in range(2, TOP + 1)}
    out |= {
        "hide-many": "וואו! תפסת יותר משישים מפלצות!",
        "record-nur": "שיא חדש לנור!", "record-emil": "שיא חדש לאמיל!",
        "race-1": "ניצחת! הגעת למקום הראשון!", "race-2": "הגעת למקום השני! כל הכבוד!",
        "race-3": "הגעת למקום השלישי! יופי!", "race-4": "הגעת למקום הרביעי! עוד מרוץ?",
        "cook-pancakes": "הכנת פנקייק! כל הכבוד!", "cook-fruitsalad": "הכנת סלט פירות! כל הכבוד!",
        "cook-cookies": "הכנת עוגיות שוקולד צ׳יפס! כל הכבוד!", "cook-pizza": "הכנת פיצה! כל הכבוד!",
        "cook-shake": "הכנת שייק בננה! כל הכבוד!",
        "visit-all": "מצאתם את כל המפלצות בבית!",
        "whois-5": "חמש מתוך חמש! זיהית את כולן!",
    }
    return out


def shouts():
    ar = open("media/ar/monsters.js", encoding="utf-8").read()
    return {nn: {"voice": re.search(rf'"{nn}": \{{\s*voice: "([^"]*)"', ar).group(1), "text": f"{SAYS[nn]}!"} for nn in sorted(SAYS)}


if __name__ == "__main__":
    lines, names = narrator(), shouts()
    if "--all" in sys.argv:
        print(json.dumps({"narrator": lines, "shouts": names}, ensure_ascii=False, indent=1))
    else:
        gone = [f"media/results/{k}.mp3" for k in lines] + [f"media/hide/{k}.mp3" for k in names]
        gone = [p for p in gone if not os.path.exists(p)]
        print(f"{len(lines)} narrator lines ({sum(map(len, lines.values()))} letters), {len(names)} shouts; missing {len(gone)}")
        print("\n".join(gone))
