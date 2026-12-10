#!/usr/bin/env python3
"""Build Sarasvati Kannada from font/sources/SarasvatiKannada.glyphs.

The Kannada glyphs come from our source. The Latin (Google Fonts' GF_Latin_Core set: A-Z,
accented letters, punctuation) is merged in at build time from Noto Serif, pinned to a
release tag, exactly as Noto's own build adds Latin to Noto Serif Kannada. Glyphs our
source already has (digits, some punctuation) are kept as they are.

Output, in build/font/ (not tracked):
  SarasvatiKannada[wght].ttf     variable font, weights 100-900, unhinted (smart dropout on)
  static/SarasvatiKannada-*.ttf  nine static fonts, Thin to Black, hinted with ttfautohint
                                 (Kannada and Latin) for crisp small sizes on Windows
  web/*.woff2, web/sarasvati-kannada.css
                                 WOFF2 web fonts (variable and static) and @font-face rules
  OFL.txt                        the licence, which must ship with the fonts
Every font gets a 'meta' table naming Kannada as its script (and Latin as supported).

Needs fontmake and gftools (see font/requirements.txt), and network access the first
time, to download the pinned Noto Serif source into build/subset-cache/. Run it with the Python that has
fontmake installed, for example:  .venv/bin/python scripts/build_font.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

import glyphsLib
from fontTools.otlLib.builder import buildStatTable
from fontTools.ttLib import TTFont, newTable
from fontTools.ttLib.tables import ttProgram
from gftools.builder.autohint import autohint
from gftools.subsetmerger import SubsetMerger, open_ufo
from ufo2ft.instantiator import Instantiator

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "font" / "sources" / "SarasvatiKannada.glyphs"
OUT = ROOT / "build" / "font"
VARIABLE = OUT / "SarasvatiKannada[wght].ttf"
WORK = ROOT / "build" / "font-work"
CACHE = ROOT / "build" / "subset-cache"
LATIN = {"from": {"repo": "notofonts/latin-greek-cyrillic@NotoSerif-v2.015",
                  "path": "sources/NotoSerif.glyphspackage"},
         "name": "GF_Latin_Core"}

WEIGHTS = [(100, "Thin"), (200, "ExtraLight"), (300, "Light"), (400, "Regular"),
           (500, "Medium"), (600, "SemiBold"), (700, "Bold"), (800, "ExtraBold"),
           (900, "Black")]


class LatinMerger(SubsetMerger):
    """Picks the Noto Serif source for each of our masters by weight.

    gftools' own choice goes wrong for Noto Serif: its weight-700 master is a layer inside
    NotoSerif-Regular.ufo, which gftools opens as plain Regular; and an instance it
    interpolates instead is cached under the same file name as the Black master. So: use a
    full donor master when one sits at the weight, otherwise interpolate the donor's named
    instance in memory (sparse layers included)."""

    def find_source_for_location(self, donor_ds, input_descriptor, font_name):
        want = input_descriptor.userspace_location

        def at_weight(location):
            user = {a.tag: a.map_backward(location[a.name]) for a in donor_ds.axes}
            return all(user[t] == (want[t] if t in want else donor_ds.getAxisByTag(t).default)
                       for t in user)

        for source in donor_ds.sources:
            if not source.layerName and at_weight(source.location):
                return open_ufo(source.path)
        for instance in donor_ds.instances:
            if at_weight(instance.location):
                if not hasattr(self, "_instantiator"):
                    self._instantiator = Instantiator.from_designspace(donor_ds,
                                                                       round_geometry=True)
                return self._instantiator.generate_instance(instance)
        raise ValueError(f"no {font_name} source or instance at {want}")


def merged_designspace():
    """Our masters as UFOs, with Noto Serif's Latin merged into each one."""
    if WORK.exists():
        shutil.rmtree(WORK)
    WORK.mkdir(parents=True)
    masters = WORK / "master_ufo" / "SarasvatiKannada.designspace"
    full = WORK / "full" / "SarasvatiKannada.designspace"
    glyphsLib.build_masters(str(SOURCE), str(masters.parent), designspace_path=str(masters),
                            minimal=False)
    CACHE.mkdir(parents=True, exist_ok=True)
    LatinMerger(str(masters), str(full), [LATIN], cache=str(CACHE)).add_subsets()
    return full


def fontmake(designspace, *args):
    # Flipped or scaled components break hinting: draw those as outlines.
    subprocess.run([sys.executable, "-m", "fontmake", "-m", str(designspace),
                    "--flatten-components", "--filter", "DecomposeTransformedComponentsFilter",
                    *args], check=True)


def add_smart_dropout(font):
    """The fonts are unhinted: switch on smart dropout control so that thin
    strokes don't vanish at small sizes on Windows (as gftools fix-unhinted)."""
    gasp = newTable("gasp")
    gasp.version = 1
    gasp.gaspRange = {0xFFFF: 0x000F}
    font["gasp"] = gasp
    prep = newTable("prep")
    prep.program = ttProgram.Program()
    prep.program.fromAssembly(["PUSHW[]", "511", "SCANCTRL[]", "PUSHB[]", "4", "SCANTYPE[]"])
    font["prep"] = prep


def add_meta(font):
    """Tell apps which scripts the font is designed for (dlng) and supports (slng)."""
    meta = newTable("meta")
    meta.data = {"dlng": "Knda", "slng": "Knda, Latn"}
    font["meta"] = meta


CSS_FACE = """@font-face {{
  font-family: "Sarasvati Kannada";
  src: url("{file}") format("woff2");
  font-weight: {weight};
  font-style: normal;
  font-display: swap;
}}
"""


def web_fonts(statics):
    """WOFF2 copies and a stylesheet: the variable font first, then each static weight."""
    web = OUT / "web"
    web.mkdir()
    css = ["/* Sarasvati Kannada. SIL Open Font License 1.1: see OFL.txt. */\n",
           "/* Variable font: one file, every weight from 100 to 900. */\n"]
    for path in [VARIABLE, *statics]:
        font = TTFont(path)
        font.flavor = "woff2"
        font.save(web / (path.stem + ".woff2"))
    css.append(CSS_FACE.format(file=VARIABLE.stem + ".woff2", weight="100 900"))
    css.append("\n/* Static fonts, for browsers without variable-font support:\n")
    for (value, name) in WEIGHTS:
        css.append(CSS_FACE.format(file=f"SarasvatiKannada-{name}.woff2", weight=value))
    css.append("*/\n")
    (web / "sarasvati-kannada.css").write_text("".join(css))


def add_stat(font):
    """Name every weight in STAT, so it matches the fvar instances."""
    values = []
    for value, name in WEIGHTS:
        v = {"value": value, "name": name}
        if value == 400:
            v.update(flags=0x2, linkedValue=700)  # Regular is elidable; Bold is its bold
        values.append(v)
    buildStatTable(font, [{"tag": "wght", "name": "Weight", "values": values}],
                   elidedFallbackName="Regular", macNames=False)


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    (OUT / "static").mkdir(parents=True)
    ds = merged_designspace()
    fontmake(ds, "-o", "variable", "--output-path", str(VARIABLE))
    fontmake(ds, "-i", "-o", "ttf", "--output-dir", str(OUT / "static"))

    statics = sorted((OUT / "static").glob("*.ttf"))
    for path in [VARIABLE, *statics]:
        font = TTFont(path)
        add_meta(font)
        if "fvar" in font:
            add_stat(font)
            add_smart_dropout(font)
        font.save(path)
        if "fvar" not in font:
            autohint(str(path), str(path) + ".hinted", add_script="auto", discount_latin=True)
            Path(str(path) + ".hinted").replace(path)
            hinted = TTFont(path)
            hinted["head"].flags |= 1 << 3  # hinted fonts must round ppem to integers
            hinted.save(path)

    web_fonts(statics)

    shutil.copy(ROOT / "font" / "OFL.txt", OUT / "OFL.txt")
    print(f"Built {VARIABLE.relative_to(ROOT)}, {len(WEIGHTS)} hinted static fonts "
          f"and WOFF2 web fonts")


if __name__ == "__main__":
    main()
