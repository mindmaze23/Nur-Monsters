"""The text each monster records for the writing notebook (book.html), and how its letters are spelled out.

Run from the repository root:  python tools/write/script.py            prints the texts as JSON
One recording per monster: its name, then each letter of the name with a long pause between them, then the closing
line. tools/write/cues.py cuts it at those pauses. Letter names are written in Latin letters where Hebrew could be
read another way (docs/ar-monsters.md, the spelling rule): Álef, not אלף (a thousand); Bet, not בית (a house).
"""
import json
import re

LETTERS = {
    "א": "Álef", "ב": "Bet", "ג": "Gímel", "ד": "Dálet", "ה": "He", "ו": "Vav", "ז": "Záyin", "ח": "Khet",
    "ט": "Tet", "י": "Yud", "כ": "Kaf", "ך": "Kaf sofít", "ל": "Lámed", "מ": "Mem", "ם": "Mem sofít",
    "נ": "Nun", "ן": "Nun sofít", "ס": "Sámekh", "ע": "Áyin", "פ": "Pe", "ף": "Pe sofít", "צ": "Tsádi",
    "ץ": "Tsádi sofít", "ק": "Kuf", "ר": "Resh", "ש": "Shin", "ת": "Tav",
}
# How each monster says its own name, as in its AR monologue (media/ar/monsters.js).
SAYS = {
    "02": "Shpitz", "06": "Lórdi", "08": "Tafrón", "09": "Kotsník", "10": "Núrik", "11": "Shimshón",
    "13": "Gaashón", "16": "Yaarúl", "19": "רב־יד", "22": "Zardí", "23": "Tziutzít", "24": "Svachón",
    "25": "Tzlalí", "26": "Keshtón", "28": "Pás-pás", "29": "Shrirón", "30": "Kubík", "32": "Nitsóts",
    "34": "Givolón", "35": "Kochavúsh", "36": "Ponponít", "37": "Élef-áyin", "39": "Tamnúni",
    "43": "Raamón", "45": "Selkótz",
    "01": "Kvárto", "03": "Teivón", "04": "Kartúsha", "05": "Mezigón", "07": "Briliánt", "12": "Rashrúsh",
    "14": "Béigele", "15": "Gezerón", "17": "Levavón", "18": "Rivóni", "20": "Ananón", "21": "Gilufón",
    "27": "Zachlíl", "31": "Kochaví", "33": "Tatspitán", "38": "Píksel", "40": "Shlúk", "41": "Karchón",
    "42": "Ptilón", "44": "Migdalóni", "46": "Garbonít",
}
CLOSING = "אני מקווה שעזרתי לך ללמוד לכתוב!"


def letters(name):
    return [c for c in name if c in LETTERS]


def text(nn, name):
    parts = [f"השם שלי הוא {SAYS[nn]}, וככה כותבים את השם שלי:"]
    parts += [f"[long pause] {LETTERS[c]}." for c in letters(name)]
    parts.append(f"[long pause] {CLOSING}")
    return " ".join(parts)


if __name__ == "__main__":
    source = open("kids/data.js", encoding="utf-8").read()
    monsters = {f"{m['id']:02d}": m for m in json.loads(re.search(r"const MONSTERS = (\[.*?\]);", source, re.S).group(1))}
    ar = open("media/ar/monsters.js", encoding="utf-8").read()
    out = {}
    for nn in SAYS:
        voice = re.search(rf'"{nn}": \{{\s*voice: "([^"]*)"', ar).group(1)
        out[nn] = {"voice": voice, "name": monsters[nn]["name"], "text": text(nn, monsters[nn]["name"])}
    print(json.dumps(out, ensure_ascii=False, indent=1))
