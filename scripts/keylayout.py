"""Parser and reference simulator for macOS .keylayout files.

Reads the XML (including the XML 1.1 control-character references Ukelele
writes), resolves the modifier maps, and exposes the keyboard as a state
machine that can be simulated exactly as macOS does.
"""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field

_CTRL_REF = re.compile(r"&#(x[0-9A-Fa-f]+|[0-9]+);")


def _protect_char_refs(text: str) -> str:
    """XML 1.0 forbids &#x0001; etc. Swap every numeric ref for a token."""

    def repl(m: re.Match) -> str:
        v = m.group(1)
        code = int(v[1:], 16) if v[0] in "xX" else int(v)
        return f"@@U{code:X}@@"

    text = text.replace('<?xml version="1.1"', '<?xml version="1.0"')
    return _CTRL_REF.sub(repl, text)


_TOKEN = re.compile(r"@@U([0-9A-F]+)@@")


def _restore(s: str | None) -> str | None:
    if s is None:
        return None
    return _TOKEN.sub(lambda m: chr(int(m.group(1), 16)), s)


@dataclass
class When:
    state: str
    output: str | None = None
    next: str | None = None
    # range/multiplier attributes are not used by these layouts


@dataclass
class Keyboard:
    name: str
    # map index -> keycode -> ("output", text) | ("action", id)
    keymaps: dict[int, dict[int, tuple[str, str]]]
    actions: dict[str, dict[str, When]]  # action id -> state -> When
    terminators: dict[str, str]
    # list of (map index, [modifier key specs]) in document order
    modifier_selects: list[tuple[int, list[str]]]
    default_index: int
    states: set[str] = field(default_factory=set)

    # ---- modifiers -------------------------------------------------------
    def map_index(self, shift: bool, caps: bool, option: bool,
                  command: bool = False, control: bool = False) -> int:
        pressed = {"shift": shift, "caps": caps, "option": option,
                   "command": command, "control": control}
        for idx, specs in self.modifier_selects:
            for spec in specs:
                if _spec_matches(spec, pressed):
                    return idx
        return self.default_index

    # ---- simulation ------------------------------------------------------
    def press(self, state: str, code: int, map_idx: int) -> tuple[str, str]:
        """Apply one key press. Returns (text emitted, new state)."""
        entry = self.keymaps.get(map_idx, {}).get(code)
        if entry is None:
            # Key not in this map: macOS terminates the dead state.
            return (self.terminators.get(state, "") if state != "none" else ""), "none"
        kind, val = entry
        if kind == "output":
            pre = self.terminators.get(state, "") if state != "none" else ""
            return pre + val, "none"
        action = self.actions.get(val)
        if action is None:
            # Ukelele sometimes uses an action id that equals its output.
            pre = self.terminators.get(state, "") if state != "none" else ""
            return pre + val, "none"
        if state != "none" and state in action:
            w = action[state]
            return (w.output or ""), (w.next or "none")
        pre = self.terminators.get(state, "") if state != "none" else ""
        w = action.get("none")
        if w is None:
            return pre, "none"
        return pre + (w.output or ""), (w.next or "none")


def _spec_matches(spec: str, pressed: dict[str, bool]) -> bool:
    required: dict[str, bool | None] = {k: False for k in pressed}
    for tok in spec.split():
        optional = tok.endswith("?")
        tok = tok.rstrip("?")
        base = {"anyShift": "shift", "rightShift": "shift", "shift": "shift",
                "anyOption": "option", "rightOption": "option", "option": "option",
                "anyControl": "control", "rightControl": "control", "control": "control",
                "command": "command", "caps": "caps"}[tok]
        required[base] = None if optional else True
    for k, need in required.items():
        if need is None:
            continue
        if pressed[k] != need:
            return False
    return True


def load(path: str) -> Keyboard:
    with open(path, encoding="utf-8") as f:
        raw = f.read()
    root = ET.fromstring(_protect_char_refs(raw).encode("utf-8"))
    name = root.get("name")

    first_layout = root.find("layouts/layout")
    map_set_id = first_layout.get("mapSet")
    modifiers_id = first_layout.get("modifiers")

    mod = next(m for m in root.iter("modifierMap") if m.get("id") == modifiers_id)
    selects = []
    for sel in mod.findall("keyMapSelect"):
        selects.append((int(sel.get("mapIndex")),
                        [m.get("keys", "") for m in sel.findall("modifier")]))

    keymapsets = {ks.get("id"): ks for ks in root.iter("keyMapSet")}

    def read_map(set_id: str, index: int) -> dict[int, tuple[str, str]]:
        ks = keymapsets[set_id]
        km = next(k for k in ks.findall("keyMap") if int(k.get("index")) == index)
        result: dict[int, tuple[str, str]] = {}
        if km.get("baseMapSet"):
            result.update(read_map(km.get("baseMapSet"), int(km.get("baseIndex"))))
        for key in km.findall("key"):
            code = int(key.get("code"))
            if key.get("action") is not None:
                result[code] = ("action", _restore(key.get("action")))
            elif key.get("output") is not None:
                result[code] = ("output", _restore(key.get("output")))
        return result

    keymaps = {}
    for km in keymapsets[map_set_id].findall("keyMap"):
        idx = int(km.get("index"))
        keymaps[idx] = read_map(map_set_id, idx)

    actions: dict[str, dict[str, When]] = {}
    states: set[str] = set()
    for a in root.iter("action"):
        aid = _restore(a.get("id"))
        table = {}
        for w in a.findall("when"):
            st = _restore(w.get("state"))
            table[st] = When(st, _restore(w.get("output")), _restore(w.get("next")))
            if st != "none":
                states.add(st)
            if w.get("next"):
                states.add(_restore(w.get("next")))
        actions[aid] = table

    terminators = {}
    term = root.find("terminators")
    if term is not None:
        for w in term.findall("when"):
            terminators[_restore(w.get("state"))] = _restore(w.get("output")) or ""

    return Keyboard(name, keymaps, actions, terminators, selects,
                    int(mod.get("defaultIndex", "0")), states)
