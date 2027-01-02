# Sarasvati

> दे॒वो वः॑ सवि॒ता हिर॑ण्यपाणिः॒ प्रति॑ गृह्णातु।
>
> *devo vaḥ savitā hiraṇyapāṇiḥ prati gṛhṇātu*
>
> May the god Savitṛ, the golden-handed, receive you.
>
> — Taittirīya Saṃhitā 1.1.5

Keyboard layouts for **Devanagari** (Bharati) and **Kannada** (Sharada), for macOS, Windows and Chrome.
Made by Vivekanand Pujar and published by [Caelus Research](https://caelusresearch.io/).

Sharada is generated from Bharati: every key types the Kannada partner of what it types in
Bharati. One set of typing habits serves both scripts.

| | Bharati | Sharada |
| --- | --- | --- |
| Script | Devanagari (Sanskrit, Hindi, Marathi, …) | Kannada |
| macOS | native keyboard layout | native keyboard layout |
| Windows | [Keyman](https://keyman.com) keyboard | [Keyman](https://keyman.com) keyboard |
| Chrome | [extension](https://chromewebstore.google.com/detail/sarasvati-devanagari-and/dcfpebebcglcpebpdhgomhclipojajmg) | the same extension |

## Features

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

## Installing

Download the files from the [latest release](https://github.com/caelusresearch/sarasvati/releases/latest),
or [build them yourself](#building); the build puts them in `dist/`.

### macOS

1. Unzip the Mac keyboards and copy `Bharati.bundle` and `Sharada.bundle` into
   `~/Library/Keyboard Layouts/` (in Finder: **Go ▸ Go to Folder…**).
2. Log out and back in.
3. Open **System Settings ▸ Keyboard ▸ Text Input ▸ Edit… ▸ +**. Bharati is listed under
   Sanskrit and Sharada under Kannada.

### Windows 10 and 11

1. Install **Keyman for Windows** (free) from <https://keyman.com/windows/>.
2. Double-click each `.kmp` file (one for Bharati, one for Sharada), and choose **Install**.
3. Switch keyboards with **Win + Space**, or from the Keyman icon in the system tray.
   The tray menu also has an on-screen keyboard.

To update, install the new `.kmp`. If Keyman doesn't offer to replace the old version,
uninstall it first in **Keyman Configuration**.

### Browser extension

It types straight into web pages on any computer, with nothing else to install.

1. Add it to Chrome from the [Chrome Web Store](https://chromewebstore.google.com/detail/sarasvati-devanagari-and/dcfpebebcglcpebpdhgomhclipojajmg). Or build it yourself
   (`npm run build:extension`, which needs only Python and npm) and load it:
   - In Chrome, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and
     choose `build/extension/`.
   - In Firefox (140 or later), open `about:debugging#/runtime/this-firefox`, click **Load Temporary
     Add-on…** and choose `build/sarasvati-extension-firefox.zip`. It stays until Firefox closes.
2. Click a text box on a website, then the Sarasvati button (it may be under the puzzle piece),
   and pick Bharati or Sharada. Alt+Shift+K (Option+Shift+K on a Mac) turns it on and off.

It is on only in tabs where you turn it on, until that tab goes to another site, and sends nothing
anywhere. Firefox allows it one page at a time, so there turn it on again after following a link.
Password, e-mail and number boxes keep your ordinary keyboard.

### Differences on Windows

- **Option on the Mac is AltGr (right Alt) on Windows.** In both layouts Option types the
  ASCII digits 0–9 on the number row, and Shift+Option the extra characters (₹, and in
  Sharada ಱ ೞ ಼ ZWNJ ZWJ).
- **You see the consonant immediately.** The Mac holds back the consonant until the next key;
  Keyman shows it at once and turns it into consonant + vowel sign when you press the vowel.
- **Backspace** deletes one character, not a whole cluster: backspacing क्ष leaves क्.
- With **Shift and Caps Lock** both on, the Mac types nothing; Windows types English letters.

## Sharada compared with Bharati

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

## Building

Requirements: macOS with the Xcode command-line tools (`swiftc`, `iconutil`), Python 3, and
Node.js. The fonts used for the icons (Tiro Devanagari Sanskrit, Noto Sans Kannada) must be
installed. `npm test` needs only Python 3 and npm, so it also runs on Windows and Linux.

```bash
npm install        # installs the Keyman compiler (kmc) locally
npm run build      # or ./build.sh: builds everything into dist/
npm test           # checks that the Windows keyboards behave like the Mac layouts
npm run build:online   # builds the online typing page into build/online/ (needs only Python and npm)
```

The build never sends data to keyman.com (`kmc --no-error-reporting`).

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
| `scripts/build_online.py` | Builds the online typing page into `build/online/` |
| `scripts/build_pdfs.js` | Makes the PDFs offered on the online page: both layouts and the sample words |
| `scripts/build-web.sh` | Builds the keyboards for KeymanWeb, for browser testing |
| `online/` | The [online typing page](https://sarasvati.caelusresearch.io) and its typing engine |
| `keyboards/` | Keyman projects: package metadata, readme and welcome pages |
| `tests/verify.py` | Compares Mac and Keyman behaviour on random key sequences |
| `tests/online.js` | Compares the online page's typing engine with the Mac layouts |
| `tests/web/` | Browser tests running the keyboards in the real KeymanWeb engine |
| `docs/` | [How it works](docs/how-it-works.md) and [macOS notes](docs/macos-notes.md) |
| `archive/chintamani/` | Bharati's predecessor, Chintamani, kept for history |
| `build/`, `dist/` | Build output (not in version control) |

## History

Bharati began as **Chintamani**, a Devanagari layout for macOS made in Ukelele. See the
[changelog](CHANGELOG.md).

## Suggestions and contributions

Suggestions are very welcome. If something is missing, awkward or wrong, please open an issue.
See [CONTRIBUTING.md](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md). Please
report security problems [by email](SECURITY.md).

## Licence

[MIT](LICENSE) © 2026 Caelus Research. You may use, change and share these keyboards for any
purpose, including commercial ones, as long as the copyright and licence notice comes with
them. They are provided as is, without warranty of any kind.

The layouts, scripts and icons are original work. The icons are drawn from letters in two fonts
under the SIL Open Font License, Tiro Devanagari Sanskrit and Noto Sans Kannada; the fonts
themselves aren't included. [Keyman](https://keyman.com), which runs the Windows keyboards, is a
separate project.
