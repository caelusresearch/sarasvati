#!/usr/bin/env python3
"""Generate the Sharada (Kannada) layout from Bharati (Devanagari).

Sharada is Bharati with every Devanagari character replaced by its Kannada partner, so both
scripts share one set of key habits. Both layouts are the user's own work (Bharati was made from
scratch, and Sharada is generated from it).

Sharada-specific changes (decided by the user, 2026-12-10):
- E and O give the short vowels ಎ/ೆ and ಒ/ೊ; Shift+E and Shift+O give the long ಏ/ೇ and ಓ/ೋ.
  (In Bharati, E and Shift+E both give ए/े, and O and Shift+O both give ओ/ो.)
- Shift+L gives ಳ (already ळ in Bharati, so this comes for free).
- ಸ + Shift+X gives ಸಕ್ಷ, as स + Shift+X gives सक्ष in Bharati. (Bharati's Shift+X action has an
  entry giving ऽ for "Dead Key State 0", but no key leads to that state, so it never fires.)
- । and ॥ stay as they are: Unicode has no Kannada dandas; Kannada uses U+0964/U+0965.

Usage: bharati_to_sharada.py <bharati.keylayout> <sharada.keylayout>
"""
import re
import sys

DEVA_TO_KNDA = 0x0C80 - 0x0900
KEEP = {0x0964, 0x0965}  # danda, double danda

# The unshifted E/O actions in Bharati (map 0; Shift uses "े 1" / "ो 1").
SHORT = {
    "े": {"ए": "ऎ", "े": "ॆ"},
    "ो": {"ओ": "ऒ", "ो": "ॊ"},
}


def action_span(text, action_id):
    start = text.index(f'<action id="{action_id}">')
    end = text.index("</action>", start) + len("</action>")
    return start, end


def to_kannada_char(ch):
    cp = ord(ch)
    if 0x0900 <= cp <= 0x097F and cp not in KEEP:
        k = chr(cp + DEVA_TO_KNDA)
        import unicodedata
        if not unicodedata.name(k, ""):
            sys.exit(f"no Kannada partner for U+{cp:04X} {ch}")
        return k
    return ch


def main(src, dst):
    text = open(src, encoding="utf-8").read()

    # 1. Short e/o on the unshifted keys (still in Devanagari; step 2 converts them).
    for action_id, swaps in SHORT.items():
        a, b = action_span(text, action_id)
        body = text[a:b]
        head, rest = body.split(">", 1)          # keep the action id itself unchanged here
        for old, new in swaps.items():
            rest = rest.replace(old, new)
        text = text[:a] + head + ">" + rest + text[b:]

    # 2. Devanagari -> Kannada, in literal characters and in numeric references.
    text = re.sub(r"&#x(09[0-7][0-9A-Fa-f]);",
                  lambda m: to_kannada_char(chr(int(m.group(1), 16))), text)
    text = "".join(to_kannada_char(c) for c in text)

    # 3. Name and internal ID.
    text, n = re.subn(r'<keyboard group="126" id="-?\d+" name="Bharati"',
                      '<keyboard group="126" id="-21318" name="Sharada"', text)
    if n != 1:
        sys.exit("could not find Bharati's <keyboard> header")

    left = sorted({c for c in text if 0x0900 <= ord(c) <= 0x097F and ord(c) not in KEEP})
    if left:
        sys.exit(f"Devanagari left over: {left}")
    open(dst, "w", encoding="utf-8").write(text)


if __name__ == "__main__":
    main(*sys.argv[1:3])
