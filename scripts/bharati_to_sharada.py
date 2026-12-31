#!/usr/bin/env python3
r"""Generate the Sharada (Kannada) layout from Bharati (Devanagari).

Sharada is Bharati with every Devanagari character replaced by its Kannada partner, so both
scripts share one set of key habits. Both layouts are the maintainer's own work (Bharati was made from
scratch, and Sharada is generated from it).

Sharada-specific changes (decided by the maintainer, 2026-12-10):
- E and O give the short vowels ಎ/ೆ and ಒ/ೊ; Shift+E and Shift+O give the long ಏ/ೇ and ಓ/ೋ.
  (In Bharati, E and Shift+E both give ए/े, and O and Shift+O both give ओ/ो.)
- Shift+L gives ಳ (already ळ in Bharati, so this comes for free).
- ಸ + Shift+X gives ಸಕ್ಷ, as स + Shift+X gives सक्ष in Bharati. (Bharati's Shift+X action has an
  entry giving ऽ for "Dead Key State 0", but no key leads to that state, so it never fires.)
- । and ॥ stay as they are: Unicode has no Kannada dandas; Kannada uses U+0964/U+0965.
- Punctuation (decided by the maintainer, 2026-12-10): . types a full stop (। in Bharati),
  \ types । (\ in Bharati), and Shift+\ types ॥ as in Bharati.
- Extra Kannada characters on Shift+Option (Shift+AltGr on Windows), added here because
  Bharati has no partner for them (decided by the maintainer, 2026-12-10):
    Shift+Option+R  ಱ  (behaves like ರ: takes vowel signs, ೃ, …)
    Shift+Option+L  ೞ  (behaves like ಳ)
    Shift+Option+.  ಼  nukta (after a consonant, the vowel signs still attach: ಜ಼ಾ)
    Shift+Option+N  ZWNJ
    Shift+Option+J  ZWJ
  ₹ on Shift+Option+4 comes from Bharati.

Usage: bharati_to_sharada.py <bharati.keylayout> <sharada.keylayout>
"""
import html
import os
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

    # 4. Sharada-only keys.
    text = add_extra_keys(text)
    text = set_punctuation(text)

    left = sorted({c for c in text if 0x0900 <= ord(c) <= 0x097F and ord(c) not in KEEP})
    if left:
        sys.exit(f"Devanagari left over: {left}")
    os.makedirs(os.path.dirname(dst) or ".", exist_ok=True)
    open(dst, "w", encoding="utf-8").write(text)


NUKTA = "\u0CBC"
CONSONANTS = {chr(c) for c in range(0x0C95, 0x0CBA)} | {"\u0CDE"}  # ಕ … ಹ, ೞ
SHIFT_OPTION_KEYS = {  # key code -> new action id, or output text
    15: "ಱ", 37: "ೞ", 47: NUKTA, 45: "&#x200C;", 38: "&#x200D;",
}


def attrs(tag):
    return dict(re.findall(r'(\w+)="([^"]*)"', tag))


def when_tag(d):
    order = ["state", "output", "next"]
    parts = [f'{k}="{d[k]}"' for k in order if k in d]
    return "<when " + " ".join(parts) + "/>"


def enc(t):
    return html.escape(t, quote=True)


def add_extra_keys(text):
    """Add ಱ, ೞ, nukta, ZWNJ and ZWJ on Shift+Option, cloning consonant states so that
    vowel signs attach to the new letters exactly as to ರ and ಳ."""
    actions = {m.group(1): [attrs(w) for w in re.findall(r"<when [^>]*>", m.group(2))]
               for m in re.finditer(r'<action id="([^"]*)">(.*?)</action>', text, re.S)}
    term_block = re.search(r"<terminators>(.*?)</terminators>", text, re.S)
    terms = {a["state"]: a.get("output", "") for a in map(attrs, re.findall(r"<when [^>]*>", term_block.group(1)))}
    states = {w["state"] for ws in actions.values() for w in ws} | {w["next"] for ws in actions.values() for w in ws if "next" in w}
    added = {}      # action id -> new <when> dicts
    new_terms = {}

    def clone(src, dst, f):
        if dst in new_terms or dst in states:
            if dst in states:
                sys.exit(f"state name {dst!r} already used")
            return
        src_term = terms[src] if src in terms else new_terms.get(src, "")
        new_terms[dst] = enc(f(html.unescape(src_term)))
        for aid in list(actions):
            for w in actions[aid] + list(added.get(aid, [])):
                if w["state"] != src:
                    continue
                n = {"state": dst}
                if "output" in w:
                    n["output"] = enc(f(html.unescape(w["output"])))
                if "next" in w:
                    nd = f"{dst} {w['next']}"
                    clone(w["next"], nd, f)
                    n["next"] = nd
                added.setdefault(aid, []).append(n)

    def none_next(action_id):
        return next(w["next"] for w in actions[action_id] if w["state"] == "none")

    def replace_first(old, new):
        return lambda t: new + t[1:] if t.startswith(old) else t

    # ಱ like ರ (the R key, map 0) and ೞ like ಳ (Shift+L, map 1).
    ra = none_next(key_action(text, 0, 15))
    lla = none_next(key_action(text, 1, 37))
    clone(ra, "ಱ", replace_first("ರ", "ಱ"))
    clone(lla, "ೞ", replace_first("ಳ", "ೞ"))
    for aid in ("ಱ", "ೞ", NUKTA):
        if aid in actions:
            sys.exit(f"action id {aid!r} already used")
    new_actions = {"ಱ": [{"state": "none", "next": "ಱ"}],
                   "ೞ": [{"state": "none", "next": "ೞ"}],
                   NUKTA: [{"state": "none", "output": NUKTA}]}

    # Nukta: every state showing a single consonant continues as consonant + nukta.
    all_terms = dict(terms, **{k: html.unescape(v) for k, v in new_terms.items()})
    for st, t in sorted(all_terms.items()):
        t = html.unescape(t)
        if len(t) == 1 and t in CONSONANTS | {"ಱ"}:
            dst = f"{st} {NUKTA}"
            clone(st, dst, lambda x, c=t: c + NUKTA + x[1:] if x.startswith(c) else x)
            new_actions[NUKTA].append({"state": st, "next": dst})

    # Write: new whens into existing actions, new actions, terminators, keys.
    for aid, ws in added.items():
        a = text.index(f'<action id="{aid}">')
        b = text.index("</action>", a)
        indent = "\n" + " " * 12
        text = text[:b] + "".join(indent + when_tag(w) for w in ws) + "\n" + " " * 8 + text[b:]
    block = "".join(f'        <action id="{aid}">\n' + "".join(" " * 12 + when_tag(w) + "\n" for w in ws) + "        </action>\n"
                    for aid, ws in new_actions.items())
    text = text.replace("    </actions>", block + "    </actions>", 1)
    tblock = "".join(f'        <when state="{st}" output="{t}"/>\n' for st, t in new_terms.items())
    text = text.replace("    </terminators>", tblock + "    </terminators>", 1)
    for code, what in SHIFT_OPTION_KEYS.items():
        new = f'action="{what}"' if what in new_actions else f'output="{what}"'
        text = set_key(text, 3, code, new)

    # maxout must cover the longest output.
    longest = max(len(html.unescape(v)) for v in re.findall(r'(?:output)="([^"]*)"', text))
    return re.sub(r'maxout="\d+"', f'maxout="{longest}"', text, count=1)


def set_punctuation(text):
    """Full stop on ., danda on \\ (map 0, no modifiers). Shift+\\ is already ॥."""
    for code, old, new in ((47, "।", "."), (42, "\\", "।")):
        a, b = keymap_span(text, 0)
        tag = f'<key code="{code}" output="{old}"/>'
        if text[a:b].count(tag) != 1:
            sys.exit(f"key {code} in Bharati no longer types {old}")
        text = text[:a] + text[a:b].replace(tag, f'<key code="{code}" output="{new}"/>') + text[b:]
    return text


def keymap_span(text, index):
    a = text.index('<keyMapSet id="ANSI">')
    a = text.index(f'<keyMap index="{index}">', a)
    return a, text.index("</keyMap>", a)


def key_action(text, index, code):
    a, b = keymap_span(text, index)
    return re.search(rf'<key code="{code}" action="([^"]*)"/>', text[a:b]).group(1)


def set_key(text, index, code, new):
    a, b = keymap_span(text, index)
    old = f'<key code="{code}" output=""/>'
    if text[a:b].count(old) != 1:
        sys.exit(f"Shift+Option key {code} is not empty in Bharati")
    return text[:a] + text[a:b].replace(old, f'<key code="{code}" {new}/>') + text[b:]


if __name__ == "__main__":
    main(*sys.argv[1:3])
