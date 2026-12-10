# Sarasvati

> दे॒वो वः॑ सवि॒ता हिर॑ण्यपाणिः॒ प्रति॑ गृह्णातु।
>
> *devo vaḥ savitā hiraṇyapāṇiḥ prati gṛhṇātu*
>
> May the god Savitṛ, the golden-handed, receive you.
>
> — Taittirīya Saṃhitā 1.1.5

Tools for writing Indian scripts, made by Vivekanand Pujar and published by
[Caelus Research](https://caelusresearch.io/):

- **Bharati** and **Sharada**: keyboard layouts for **Devanagari** and **Kannada**, for macOS
  and Windows.
- **Sarasvati Kannada**: a Kannada typeface with matching Latin, in nine weights, based on
  Noto Serif Kannada. See [font/README.md](font/README.md).

## Keyboards: Bharati and Sharada

Sharada is generated from Bharati: every key types the Kannada partner of what it types in
Bharati. One set of typing habits serves both scripts.

| | Bharati | Sharada |
| --- | --- | --- |
| Script | Devanagari (Sanskrit, Hindi, Marathi, …) | Kannada |
| macOS | native keyboard layout | native keyboard layout |
| Windows | [Keyman](https://keyman.com) keyboard | [Keyman](https://keyman.com) keyboard |

### Features

- **Consonant + vowel typing.** Type a consonant, then a vowel key, and the vowel attaches as
  a sign: क then आ gives का; ಕ then ಆ gives ಕಾ.
- **Sanskrit-ready.** Avagraha (ऽ, ಽ) on Shift+`` ` ``; danda and double danda (। ॥);
  vocalic ऋ and ॠ; क्ष on a single key (Shift+X).
- **Kannada short and long vowels.** E and O type the short ಎ/ೆ and ಒ/ೊ; Shift+E and Shift+O
  type the long ಏ/ೇ and ಓ/ೋ. Shift+L types ಳ.
- **Native digits.** The number row types Devanagari or Kannada digits; with Option (AltGr
  on Windows) it types ASCII digits.
- **Rupee sign.** Shift+Option+4 (Shift+AltGr+4 on Windows) types ₹ in both layouts.
- **The same behaviour on Mac and Windows**, checked by automated tests (see
  [How it works](docs/how-it-works.md)).

### Installing

Built packages are in `dist/` after running the build (see [Building](#building)).

#### macOS

1. Copy `dist/mac/Bharati.bundle` and `dist/mac/Sharada.bundle` into
   `~/Library/Keyboard Layouts/` (in Finder: **Go ▸ Go to Folder…**).
2. Log out and back in.
3. Open **System Settings ▸ Keyboard ▸ Text Input ▸ Edit… ▸ +**. Bharati is listed under
   Sanskrit and Sharada under Kannada.

#### Windows 10 and 11

1. Install **Keyman for Windows** (free) from <https://keyman.com/windows/>.
2. Double-click `dist/bharati.kmp` and `dist/sharada.kmp`, and choose **Install**.
3. Switch keyboards with **Win + Space**, or from the Keyman icon in the system tray.
   The tray menu also has an on-screen keyboard.

To update, install the new `.kmp`. If Keyman doesn't offer to replace the old version,
uninstall it first in **Keyman Configuration**.

#### Differences on Windows

- **Option on the Mac is AltGr (right Alt) on Windows.** In both layouts Option types the
  ASCII digits 0–9 on the number row, and Shift+Option the extra characters (₹, and in
  Sharada ಱ ೞ ಼ ZWNJ ZWJ).
- **You see the consonant immediately.** The Mac holds back the consonant until the next key;
  Keyman shows it at once and turns it into consonant + vowel sign when you press the vowel.
- **Backspace** deletes one character, not a whole cluster: backspacing क्ष leaves क्.
- With **Shift and Caps Lock** both on, the Mac types nothing; Windows types English letters.

### Sharada compared with Bharati

Sharada types the Kannada partner of each Devanagari character (ಕ for क, ಾ for ा, Kannada
digits for Devanagari digits, ಽ for ऽ). । and ॥ are the same in both, because Kannada uses the
Devanagari danda signs. The differences:

| Key | Bharati | Sharada |
| --- | --- | --- |
| E | ए / े | ಎ / ೆ (short e) |
| Shift + E | ए / े | ಏ / ೇ (long e) |
| O | ओ / ो | ಒ / ೊ (short o) |
| Shift + O | ओ / ो | ಓ / ೋ (long o) |
| Shift + L | ळ | ಳ |
| . | । | . (full stop) |
| \\ | \\ | । |

Sharada also has these on **Shift+Option** (Shift+AltGr on Windows):

| Keys | Types | Notes |
| --- | --- | --- |
| Shift+Option+R | ಱ | Behaves like ರ: takes vowel signs (ಱಾ) and the halant |
| Shift+Option+L | ೞ | Behaves like ಳ |
| Shift+Option+. | ಼ nukta | After a consonant, vowel signs still attach: ಜ಼ಾ |
| Shift+Option+N | ZWNJ | Stops a conjunct: ಕ್‌ಷ |
| Shift+Option+J | ZWJ | Joiner, for alternative forms such as ರ‍್ |

## Font: Sarasvati Kannada

A Kannada typeface with matching Latin letters, from Thin to Black, as one variable font, nine
static fonts (hinted for Windows) and WOFF2 web fonts. It is an openly acknowledged modified
version of Noto Serif Kannada, with its Latin from Noto Serif; see [font/README.md](font/README.md)
for what has changed and where everything comes from.

Install it by double-clicking `build/font/SarasvatiKannada[wght].ttf` (Mac, Windows, Linux).
Install either the variable font or the static fonts, not both.

## Building

Requirements: macOS with the Xcode command-line tools (`swiftc`, `iconutil`), Python 3, and
Node.js. The fonts used for the icons (Tiro Devanagari Sanskrit, Noto Sans Kannada) must be
installed.

```bash
npm install        # installs the Keyman compiler (kmc) locally
npm run build      # or ./build.sh: builds everything into dist/
npm test           # checks that the Windows keyboards behave like the Mac layouts
```

The build never sends data to keyman.com (`kmc --no-error-reporting`).

The font needs Python packages, installed once into `.venv`:

```bash
python3 -m venv .venv && .venv/bin/pip install -r font/requirements.txt
npm run build:font   # builds the font into build/font/
npm run test:font    # checks that Kannada shapes exactly as in Noto Serif Kannada
```

To change a layout, edit `layouts/bharati.keylayout` (for example in
[Ukelele](https://software.sil.org/ukelele/)) and rebuild. Sharada and the Keyman sources are
regenerated from it; don't edit the generated files. Kannada-only differences live in
`scripts/bharati_to_sharada.py`.

## Project structure

| Path | Contents |
| --- | --- |
| `layouts/bharati.keylayout` | The Bharati layout: the single source for both keyboards |
| `scripts/bharati_to_sharada.py` | Generates the Sharada layout from Bharati |
| `scripts/keylayout.py` | Reads `.keylayout` files and simulates macOS typing |
| `scripts/to_keyman.py` | Converts a layout into Keyman source (`.kmn`) and on-screen keyboard (`.kvks`) |
| `scripts/icon.swift` | Draws the icons for macOS (`.icns`) and Windows (`.ico`) |
| `scripts/mac_bundle.sh` | Packages a layout as a macOS keyboard-layout bundle |
| `scripts/build-web.sh` | Builds the keyboards for KeymanWeb, for browser testing |
| `keyboards/` | Keyman projects: package metadata, readme and welcome pages |
| `font/` | The font source, licence and notes ([font/README.md](font/README.md)) |
| `scripts/build_font.py` | Builds the font: variable, hinted static and web fonts |
| `tests/font_shaping.py`, `tests/font.html` | Font shaping test, and a page to view the build |
| `tests/verify.py` | Compares Mac and Keyman behaviour on random key sequences |
| `tests/web/` | Browser tests running the keyboards in the real KeymanWeb engine |
| `docs/` | [How it works](docs/how-it-works.md) and [macOS notes](docs/macos-notes.md) |
| `archive/chintamani/` | Bharati's predecessor, Chintamani, kept for history |
| `build/`, `dist/` | Build output (not in version control) |

## History

Bharati began as **Chintamani**, a Devanagari layout for macOS made in Ukelele. See the
[changelog](CHANGELOG.md).

## Suggestions and contributions

Suggestions are very welcome. If something is missing, awkward or wrong, please open an issue.
See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

- **Keyboards and code:** [MIT](LICENSE) © 2026 Caelus Research. You may use, change and
  share them for any purpose, including commercial ones, as long as the copyright and licence
  notice comes with them.
- **Font:** [SIL Open Font License 1.1](font/OFL.txt), © The Noto Project Authors and
  © 2026 Caelus Research. Free to use, embed and redistribute, including commercially; modified
  versions must keep the licence and use a different name.

Everything is provided as is, without warranty of any kind.
