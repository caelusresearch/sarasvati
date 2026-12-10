"""Convert a macOS .keylayout into Keyman source (.kmn rules + .kvks visual keyboard).

Model
-----
macOS keeps a hidden dead-key *state* and prints the state's terminator only
when the next key does not continue it. Keyman can do better: we print the
terminator immediately and leave an invisible deadkey marker after it. A
following key that continues the state matches `terminator dk(state)` and
replaces it. So on Windows you see स as soon as you type it, and the
next vowel key turns it into सा, exactly as on the Mac.

Usage: python3 to_keyman.py <in.keylayout> <id> <out.kmn> <out.kvks> <name> <font> <note> [copyright]
"""

from __future__ import annotations

import sys
from dataclasses import dataclass
from xml.sax.saxutils import escape

import keylayout as KL

# macOS ANSI virtual key code -> Keyman virtual key (US positional)
MAC_TO_VK = {
    0: "K_A", 1: "K_S", 2: "K_D", 3: "K_F", 4: "K_H", 5: "K_G", 6: "K_Z",
    7: "K_X", 8: "K_C", 9: "K_V", 10: "K_oE2", 11: "K_B", 12: "K_Q",
    13: "K_W", 14: "K_E", 15: "K_R", 16: "K_Y", 17: "K_T", 18: "K_1",
    19: "K_2", 20: "K_3", 21: "K_4", 22: "K_6", 23: "K_5", 24: "K_EQUAL",
    25: "K_9", 26: "K_7", 27: "K_HYPHEN", 28: "K_8", 29: "K_0",
    30: "K_RBRKT", 31: "K_O", 32: "K_U", 33: "K_LBRKT", 34: "K_I",
    35: "K_P", 37: "K_L", 38: "K_J", 39: "K_QUOTE", 40: "K_K",
    41: "K_COLON", 42: "K_BKSLASH", 43: "K_COMMA", 44: "K_SLASH",
    45: "K_N", 46: "K_M", 47: "K_PERIOD", 49: "K_SPACE", 50: "K_BKQUOTE",
    65: "K_NPDOT", 67: "K_NPSTAR", 69: "K_NPPLUS", 75: "K_NPSLASH",
    78: "K_NPMINUS", 82: "K_NP0", 83: "K_NP1", 84: "K_NP2", 85: "K_NP3",
    86: "K_NP4", 87: "K_NP5", 88: "K_NP6", 89: "K_NP7", 91: "K_NP8",
    92: "K_NP9",
}

# Keyman modifier set -> (shift, option). Mac Option becomes Windows AltGr.
MODS = [
    ((), False, False),
    (("SHIFT",), True, False),
    (("RALT",), False, True),
    (("SHIFT", "RALT"), True, True),
]

KVKS_SHIFT = {(): "", ("SHIFT",): "S", ("RALT",): "RA", ("SHIFT", "RALT"): "SRA"}


# Marker left by keys that type nothing. macOS ends any pending state on such a
# key; in Keyman the previous marker would otherwise stay next to the caret.
BREAK = "__break__"


def printable(s: str) -> bool:
    return bool(s) and all(ord(c) >= 0x20 and ord(c) != 0x7F for c in s)


@dataclass(frozen=True)
class Rule:
    mods: tuple[str, ...]     # includes CAPS / NCAPS when relevant
    vkey: str
    state: str | None         # context state (None = no context)
    ctx_text: str             # visible text the context must end with
    out_text: str
    out_state: str | None     # deadkey left after the output


def build_rules(kb: KL.Keyboard) -> list[Rule]:
    term = lambda s: kb.terminators.get(s, "") if s and s != "none" else ""
    rules: list[Rule] = []

    def rules_for(entry, mods, vkey):
        kind, val = entry
        # An empty Mac output means "type nothing": emit `> nul` so Keyman does
        # not pass the underlying US character through. Control characters
        # (Return, Tab, ...) are left to Windows.
        if kind == "output" or val not in kb.actions:
            if val == "":
                rules.append(Rule(mods, vkey, None, "", "", BREAK))
            elif printable(val):
                rules.append(Rule(mods, vkey, None, "", val, None))
            return
        action = kb.actions[val]
        if "none" not in action:
            rules.append(Rule(mods, vkey, None, "", "", BREAK))
        for st, w in action.items():
            nxt = w.next if w.next and w.next != "none" else None
            out = (w.output or "") + term(nxt)
            if st == "none":
                if w.output and not printable(w.output):
                    continue
                rules.append(Rule(mods, vkey, None, "", out, nxt or (None if out else BREAK)))
            else:
                rules.append(Rule(mods, vkey, st, term(st), out, nxt))

    def entry(code, shift, caps, opt):
        return kb.keymaps.get(kb.map_index(shift, caps, opt), {}).get(code)

    for code, vkey in MAC_TO_VK.items():
        # Keyman requires every rule for a key to carry CAPS/NCAPS once any does.
        caps_matters = any(entry(code, s, False, o) != entry(code, s, True, o)
                           for _, s, o in MODS)
        for kmods, shift, opt in MODS:
            e_off = entry(code, shift, False, opt)
            e_on = entry(code, shift, True, opt)
            if not caps_matters:
                if e_off:
                    rules_for(e_off, kmods, vkey)
            else:
                if e_off:
                    rules_for(e_off, kmods + ("NCAPS",), vkey)
                if e_on:
                    rules_for(e_on, kmods + ("CAPS",), vkey)
    return rules


def u(s: str) -> str:
    return " ".join(f"U+{ord(c):04X}" for c in s)


def comment_text(s: str) -> str:
    # Show the text in comments; keep combining marks readable.
    return s.replace("\n", " ")


def write_kmn(kb: KL.Keyboard, rules: list[Rule], kid: str, name: str,
              path: str, header_note: str, copyright: str) -> dict[str, str]:
    states = sorted({r.state for r in rules if r.state} |
                    {r.out_state for r in rules if r.out_state})
    dk = {s: f"s{i:03d}" for i, s in enumerate(s for s in states if s != BREAK)}
    dk[BREAK] = "brk"

    lines = [
        f"c {name} keyboard for Keyman.",
        f"c {header_note}",
        "c Generated by scripts/to_keyman.py from the macOS layout. Regenerate rather than edit by hand.",
        "",
        f"store(&NAME) '{name}'",
        f"store(&VERSION) '10.0'",
        f"store(&KEYBOARDVERSION) '1.1'",
        f"store(&TARGETS) 'windows macosx linux'",
        f"store(&BITMAP) '{kid}.ico'",
        f"store(&VISUALKEYBOARD) '{kid}.kvks'",
        f"store(&COPYRIGHT) '{copyright}'",
        "",
        "begin Unicode > use(main)",
        "",
        "group(main) using keys",
        "",
        "c ---- Deadkey states (name in the macOS layout -> marker) ----",
    ]
    lines.append("c   brk = ends a pending state on keys that type nothing")
    for s in states:
        if s == BREAK:
            continue
        t = kb.terminators.get(s, "")
        lines.append(f"c   {dk[s]} = {s!r}  terminator {comment_text(t)!r}")
    lines.append("")

    def key(r: Rule) -> str:
        return "[" + " ".join(r.mods + (r.vkey,)) + "]"

    def out(r: Rule) -> str:
        parts = []
        if r.out_text:
            parts.append(u(r.out_text))
        if r.out_state:
            parts.append(f"dk({dk[r.out_state]})")
        return " ".join(parts) if parts else "nul"

    lines.append("c ---- Keys continuing a state ----")
    for r in sorted((r for r in rules if r.state), key=lambda r: (dk[r.state], r.vkey, r.mods)):
        ctx = (u(r.ctx_text) + " " if r.ctx_text else "") + f"dk({dk[r.state]})"
        lines.append(f"{ctx} + {key(r)} > {out(r)}   c {comment_text(r.ctx_text)} -> {comment_text(r.out_text)}")
    lines.append("")
    lines.append("c ---- Keys with no prior state ----")
    for r in sorted((r for r in rules if not r.state), key=lambda r: (r.vkey, r.mods)):
        lines.append(f"+ {key(r)} > {out(r)}   c {comment_text(r.out_text)}")
    lines.append("")

    with open(path, "w", encoding="utf-8-sig") as f:
        f.write("\n".join(lines))
    return dk


def write_kvks(rules: list[Rule], kid: str, path: str, font: str) -> None:
    layers: dict[str, dict[str, str]] = {}
    for r in rules:
        if r.state or "CAPS" in r.mods:
            continue
        base = tuple(m for m in r.mods if m != "NCAPS")
        shift = KVKS_SHIFT[base]
        if r.out_text:
            layers.setdefault(shift, {})[r.vkey] = r.out_text
    out = ['<?xml version="1.0" encoding="utf-8"?>', "<visualkeyboard>", "  <header>",
           "    <version>10.0</version>", f"    <kbdname>{kid}</kbdname>",
           "    <flags>", "      <key102/>", "      <displayunderlying/>", "    </flags>",
           "  </header>",
           f'  <encoding name="unicode" fontname="{font}" fontsize="-12">']
    for shift in ["", "S", "RA", "SRA"]:
        if shift not in layers:
            continue
        out.append(f'    <layer shift="{shift}">')
        for vk, text in sorted(layers[shift].items()):
            out.append(f'      <key vkey="{vk}">{escape(text)}</key>')
        out.append("    </layer>")
    out += ["  </encoding>", "</visualkeyboard>", ""]
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(out))


def main(argv: list[str]) -> None:
    src, kid, kmn, kvks, name, font, note = argv[1:8]
    copyright = argv[8] if len(argv) > 8 else name
    kb = KL.load(src)
    rules = build_rules(kb)
    write_kmn(kb, rules, kid, name, kmn, note, copyright)
    write_kvks(rules, kid, kvks, font)
    print(f"{kid}: {len(rules)} rules, "
          f"{len({r.state for r in rules if r.state})} states")


if __name__ == "__main__":
    main(sys.argv)
