# Sarasvati Kannada

A Kannada typeface with a matching Latin, in nine weights from Thin to Black, as one variable
font and as static fonts.

Sarasvati Kannada is an openly acknowledged modified version of **Noto Serif Kannada**
(Universal Thirst, Indian Type Foundry and the Monotype Design Team). Its Latin letters are
taken unchanged from **Noto Serif** (Monotype Design Team). Both are released by the Noto
Project under the SIL Open Font License 1.1, and so is Sarasvati Kannada: see
[OFL.txt](OFL.txt). It is not affiliated with or endorsed by Google or the Noto Project.

## What is different from Noto Serif Kannada

Glyph shapes only; the shaping rules, spacing and metrics are Noto's. The changes so far:
the tail of ಇ (and ಞ), the talekattu of ಈ, the dot and talekattu of ಸ and its related forms,
the curl of the e and o signs (ೆ ೊ and every letter that carries them), and the vowel signs ಾ,
ೌ and ೕ. The contour of ೝ was also turned the right way round.

## Files

- `sources/SarasvatiKannada.glyphs`: the source, with four masters (Light, Regular, SemiBold,
  Bold, at weights 100, 400, 700 and 900). Edit it in Fontra or Glyphs.
- `upstream/`: the unmodified Noto Serif Kannada source and licence, for reference.
- `previews/`: before-and-after images of the changed glyphs.

## Building

```bash
python3 -m venv .venv && .venv/bin/pip install -r font/requirements.txt   # once
npm run build:font
```

`scripts/build_font.py` builds, into `build/font/`:

- `SarasvatiKannada[wght].ttf`: the variable font, weights 100 to 900;
- `static/`: nine static fonts, Thin to Black, hinted with ttfautohint for Windows;
- `web/`: WOFF2 copies of all of them and `sarasvati-kannada.css` with the `@font-face` rules;
- `OFL.txt`, which must travel with the fonts.

`npm run test:font` then shapes about 21,000 Kannada syllables at three weights and checks
that every one gives exactly the same glyphs as Noto Serif Kannada, with no dotted circles.
For the full release checks, run Font Bakery with Google's profile:
`.venv/bin/fontbakery check-googlefonts 'build/font/SarasvatiKannada[wght].ttf'`. The Latin (Google Fonts'
GF_Latin_Core set) is merged in from Noto Serif at build time, pinned to the release tag
`NotoSerif-v2.015` of [notofonts/latin-greek-cyrillic](https://github.com/notofonts/latin-greek-cyrillic),
which is downloaded once into `build/subset-cache/`.

To look at a build, run `npm run serve` and open http://localhost:8765/tests/font.html.
