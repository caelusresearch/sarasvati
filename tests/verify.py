"""Check the generated Keyman rules against the macOS layout.

Types random key sequences into two simulators: macOS dead-key semantics read
straight from the .keylayout, and Keyman rule matching (longest context wins)
over the rules the converter generates. Then it compares the visible text.
"""

from __future__ import annotations

import os
import random
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))

import keylayout as KL
import to_keyman as TK


def mac_type(kb: KL.Keyboard, seq) -> str:
    state, text = "none", ""
    for code, shift, caps, opt in seq:
        out, state = kb.press(state, code, kb.map_index(shift, caps, opt))
        text += out
    if state != "none":
        text += kb.terminators.get(state, "")
    return text


def keyman_type(rules: list[TK.Rule], seq) -> str:
    text: list[tuple[str, str]] = []  # ('c', ch) or ('d', state)
    for code, shift, caps, opt in seq:
        vkey = TK.MAC_TO_VK[code]
        best = None
        for r in rules:
            if r.vkey != vkey:
                continue
            if ("SHIFT" in r.mods) != shift or ("RALT" in r.mods) != opt:
                continue
            if "CAPS" in r.mods and not caps:
                continue
            if "NCAPS" in r.mods and caps:
                continue
            ctx = [("c", c) for c in r.ctx_text] + ([("d", r.state)] if r.state else [])
            if ctx and text[-len(ctx):] != ctx:
                continue
            if best is None or len(ctx) > best[1]:
                best = (r, len(ctx))
        if best is None:
            # No rule: Keyman passes the US character through. Mark it so the
            # comparison fails unless macOS also had nothing defined here.
            text.append(("c", "�"))
            continue
        r, n = best
        if n:
            del text[-n:]
        text += [("c", c) for c in r.out_text]
        if r.out_state:
            text.append(("d", r.out_state))
    return "".join(v for k, v in text if k == "c")


def main(path: str, trials: int = 20000, seed: int = 1) -> int:
    kb = KL.load(path)
    rules = TK.build_rules(kb)
    rng = random.Random(seed)
    codes = sorted(TK.MAC_TO_VK)
    # Restrict to keys that have a printable/actionable mapping somewhere
    mods = [(s, c, o) for s in (False, True) for c in (False, True) for o in (False, True)]
    weights = [8 if not c and not o else 1 for s, c, o in mods]
    fails = 0
    for i in range(trials):
        seq = []
        for _ in range(rng.randint(1, 8)):
            s, c, o = rng.choices(mods, weights)[0]
            seq.append((rng.choice(codes), s, c, o))
        # Skip sequences containing keys Keyman would pass through
        if any(_unmapped(kb, rules, k) for k in seq):
            continue
        a, b = mac_type(kb, seq), keyman_type(rules, seq)
        if a != b:
            fails += 1
            if fails <= 10:
                print("MISMATCH", seq, repr(a), repr(b))
    print(f"{path}: {trials} sequences, {fails} mismatches")
    return fails


def _unmapped(kb, rules, k) -> bool:
    code, shift, caps, opt = k
    e = kb.keymaps.get(kb.map_index(shift, caps, opt), {}).get(code)
    if e is None:
        return True
    kind, val = e
    if kind == "output" or val not in kb.actions:
        return val != "" and not TK.printable(val)
    w = kb.actions[val].get("none")
    if w is None:
        return False
    return bool(w.output) and not TK.printable(w.output)


if __name__ == "__main__":
    total = sum(main(p) for p in sys.argv[1:])
    sys.exit(1 if total else 0)
