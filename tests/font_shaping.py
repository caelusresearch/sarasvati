#!/usr/bin/env python3
"""Shaping regression test for Sarasvati Kannada.

Our changes to Noto Serif Kannada are to glyph shapes only, so every Kannada syllable must
still shape to exactly the same glyphs as in the original. This test shapes about 21,000
syllables (every consonant with every vowel sign, two-consonant conjuncts, reph, three-consonant
stacks and some words) with HarfBuzz, the engine of Android, Linux and Chrome, at weights 100,
400 and 900, and compares the result with Noto Serif Kannada built from font/upstream/.
It also checks that no valid syllable needs a dotted circle or a missing glyph, and that the
Latin letters are present.

Run after `npm run build:font`:  .venv/bin/python tests/font_shaping.py
The reference font is built once into build/font-work/reference/.
"""
import subprocess
import sys
import unicodedata
from pathlib import Path

import uharfbuzz as hb

ROOT = Path(__file__).resolve().parent.parent
FONT = ROOT / "build" / "font" / "SarasvatiKannada[wght].ttf"
REFERENCE = ROOT / "build" / "font-work" / "reference" / "NotoSerifKannada[wght].ttf"
UPSTREAM = ROOT / "font" / "upstream" / "NotoSerifKannada.glyphs"
WEIGHTS = (100, 400, 900)

HALANT = "್"
CONSONANTS = [chr(c) for c in range(0x0C95, 0x0CBA) if unicodedata.name(chr(c), "")] + ["ೞ"]
SIGNS = [""] + [chr(c) for c in (0x0CBE, 0x0CBF, 0x0CC0, 0x0CC1, 0x0CC2, 0x0CC3, 0x0CC4,
                                 0x0CC6, 0x0CC7, 0x0CC8, 0x0CCA, 0x0CCB, 0x0CCC)]
VOWELS = [chr(c) for c in range(0x0C85, 0x0C95) if unicodedata.name(chr(c), "")] + ["ೠ", "ೡ"]
WORDS = ["ಕ್ಷ್ಮ್ಯೈ", "ಸ್ತ್ರೀ", "ಪೂರ್ಣೇಂದು", "ಶ್ರೀ", "ಜ಼ಾ", "ಕ‍್", "ಕ‌್ಷ", "ೞೊ", "ಱಾ",
         "ಕನ್ನಡ ಭಾಷೆ", "ಸರಸ್ವತಿ", "ಜ್ಞಾನ", "ಕಾರ್ತ್ಸ್ನ್ಯ", "ಅಂಃ", "೦೧೨೩೪೫೬೭೮೯", "ಽ", "ೱ ೲ", "ೝ", "ಕೳ",
         "ಕನ್ನಡ ಭಾಷೆ, “ಸರಸ್ವತಿ” (೧೯೪೭)!"]
MIXED = "ಕನ್ನಡ Kannada ಭಾಷೆ, “ಸರಸ್ವತಿ” (೧೯೪೭)!"  # Noto has no Latin: checked on its own


def corpus():
    words = set(WORDS) | set(VOWELS) | {v + "ಂ" for v in VOWELS}
    for c in CONSONANTS:
        for s in SIGNS:
            words |= {c + s, c + s + "ಂ", c + s + "ಃ", "ರ" + HALANT + c + s}
            words |= {c + HALANT + d + s for d in CONSONANTS}
        words.add(c + HALANT)
        words |= {c + HALANT + d + HALANT + "ಯ" + "ೀ" for d in CONSONANTS[:20]}
        words |= {c + HALANT + d + HALANT + "ರ" + "ಾ" for d in CONSONANTS[:20]}
    return sorted(words)


def load(path):
    return hb.Font(hb.Face(hb.Blob.from_file_path(str(path))))


def shape(font, text, weight):
    font.set_variations({"wght": weight})
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font, buf)
    return [font.glyph_to_string(info.codepoint) for info in buf.glyph_infos]


def main():
    if not FONT.exists():
        sys.exit(f"{FONT.relative_to(ROOT)} is missing: run npm run build:font first")
    if not REFERENCE.exists():
        print("Building the Noto Serif Kannada reference font (once)...")
        subprocess.run([sys.executable, "-m", "fontmake", "-g", str(UPSTREAM), "-o", "variable",
                        "--output-path", str(REFERENCE), "--flatten-components"],
                       check=True, capture_output=True)
    ours, ref = load(FONT), load(REFERENCE)
    texts = corpus()
    failures = []
    for weight in WEIGHTS:
        for text in texts:
            got = shape(ours, text, weight)
            if any(g in (".notdef", "uni25CC") for g in got):
                failures.append(f"wght {weight}: {text!r} needs a dotted circle or missing glyph: {got}")
            want = shape(ref, text, weight)
            if got != want:
                failures.append(f"wght {weight}: {text!r} shapes to {got}, Noto gives {want}")
    for text in ("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz", MIXED):
        if any(g in (".notdef", "uni25CC") for g in shape(ours, text, 400)):
            failures.append(f"{text!r} needs a dotted circle or missing glyph")

    for line in failures[:40]:
        print(line)
    print(f"{len(texts)} texts x {len(WEIGHTS)} weights: {len(failures)} failures")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
