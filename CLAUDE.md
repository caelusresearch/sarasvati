# Bharati and Sharada

Keyboard layouts for Devanagari (Bharati) and Kannada (Sharada), for macOS (native keyboard
layout bundles) and Windows (Keyman packages). See README.md for users and docs/ for details.

- **Bharati**: the Devanagari layout, `layouts/bharati.keylayout`, the **single source of
  truth**. Has avagraha ऽ on Shift+`.
- **Sharada**: **generated from Bharati** by `scripts/bharati_to_sharada.py`. Every Devanagari
  character becomes its Kannada partner (+0x380; । ॥ kept), E/O give short ಎ/ೆ ಒ/ೊ, Shift+E/O
  long ಏ/ೇ ಓ/ೋ, Shift+L ಳ, . full stop, \ ।, Shift+\ ॥ (Bharati: . ।).
  Sharada-only extras on Shift+Option (`add_extra_keys` in that script): R ಱ, L ೞ (cloned
  from the ರ and ಳ states, so vowel signs attach), . nukta (every single-consonant state gets
  a "C ಼" clone), N ZWNJ, J ZWJ. ₹ is on Shift+Option+4 in Bharati,
  so both layouts have it.

Don't add third-party layout files, icons or other copied material to the project.
Key placement is decided by the maintainer: propose options with their trade-offs.

## Repository layout

- `layouts/bharati.keylayout`: change it (or `scripts/bharati_to_sharada.py` for Kannada-only
  differences), then run `./build.sh`.
- `online/`: the online typing page, https://sarasvati.caelusresearch.io (Cloudflare Pages);
  `scripts/build_online.py` adds the layouts and writes `build/online/`.
  Its PDFs are tracked: rerun `scripts/build_pdfs.js` after changing a layout or a sample word.
- `extension/`: the browser extension (Manifest V3) for Chrome and Edge; `scripts/build_extension.py` adapts
  its manifest for Firefox. `npm run build:extension` adds the online page's
  `engine.js` and `layouts.js`. Keep its permissions to `activeTab`, `scripting` and `storage`.
- `icons/`: the Sarasvati lotus as SVG. `scripts/extension_icons.js` draws the extension's icons from it.
- `scripts/`: generators and build helpers. `tests/`: model test and browser tests.
- `keyboards/<id>/`: Keyman projects. Only the metadata (`.kpj`, `.kps`, readme/welcome pages,
  README, HISTORY, LICENSE) is tracked.
- **Generated, not tracked** (`.gitignore`): `build/` (sharada.keylayout, icon binary, web
  build), `dist/` (.kmp and Mac bundles), `keyboards/*/source/*.kmn|kvks|ico`,
  `keyboards/*/build/`. Never hand-edit generated files.
- `archive/chintamani/`: Bharati's predecessor, for reference only. Don't install it.
- `docs/how-it-works.md` (conversion and tests), `docs/macos-notes.md` (bundles, caching,
  icon limits). Keep them current when behaviour changes.

## Commands

```bash
npm install          # Keyman compiler (kmc 18), once
npm run build        # = ./build.sh: everything into build/ and dist/
npm test             # tests/verify.py: Mac vs Keyman model, 20k sequences per layout
npm run build:online # online typing page into build/online/
npm run test:online  # builds it, then its engine vs the Mac model: 800 sequences per layout
npm run build:extension # extension into build/extension/ and build/extension-firefox/, each with a .zip for the store
npm run test:extension  # the same, then types in a real Chromium (needs playwright)
npm run test:extension:firefox # the same in a real Firefox (needs geckodriver); CI runs it
npm run build:web    # KeymanWeb build + 800 test vectors per keyboard into build/web/
npm run serve        # serves the repository at http://localhost:8765 for the browser tests
```

Always pass `--no-error-reporting` to `kmc` (the scripts do), so nothing is sent to keyman.com.

## macOS essentials (details in docs/macos-notes.md)

- Internal IDs: Bharati -20484, Sharada -21318 (Chintamani -10484). Languages `sa`, `kn`.
- To reinstall: copy `dist/mac/*.bundle` into `~/Library/Keyboard Layouts/`, enable with
  `TISEnableInputSource` or System Settings. **Icon changes need a logout** for the Ctrl+Space
  switcher; bump `CFBundleVersion` in `scripts/mac_bundle.sh` and delete
  `$(getconf DARWIN_USER_CACHE_DIR)com.apple.IntlDataCache.le*`.
- macOS silently refuses to enable a layout with a `<when>` holding both `output` and `next`,
  or a malformed reference like `&x200c;`. Check for both after any hand edit.
- The Option layer (map 2) works only with Caps Lock off; the Shift+Option layer (map 3) works
  either way. Put new keys on Shift+Option.
- Icons: क in Tiro Devanagari Sanskrit and ಕ in Noto Sans Kannada Medium, white on a full,
  sharp-cornered black 16 pt square. Ink fills at most 58% of the height and 72% of the width;
  the letter is centred by its exact outline, then nudged per pixel size until its margins are
  equal (`render` in `scripts/icon.swift`). The same design is used for the Windows `.ico`.
- **The 16 pt square is the ceiling** for third-party icons, and template icons vanish in the
  Ctrl+Space switcher. Every route to Apple's wide box was tested and failed; don't retry them.

## Conversion (scripts/to_keyman.py)

Mac consonant keys are dead-key states; Keyman types the terminator at once plus `dk(state)`,
and a continuing key replaces `terminator dk(state)`. Keys that type nothing emit `dk(brk)`.
Option → RALT. If Caps Lock changes any layer of a key, every rule for it gets CAPS/NCAPS.
Full description in docs/how-it-works.md.

## Testing

1. `npm test`: both layouts must report 0 mismatches. It generates Sharada first, so it needs no build.
   `.github/workflows/ci.yml` runs it and a full macOS build on every pull request.
2. Real engine: `npm run build:web` and `npm run serve`, open `/tests/web/autotest.html`,
   **click the text box**, then run `runTests('bharati','sa')` and `runTests('sharada','kn')`
   in the console: 800/800 each.
3. To check how a font orders marks, use `hb-shape --no-positions <font> <text>`; don't judge
   from screenshots.

Kannada rendering: Sharada types the standard Unicode sequences. Don't add ZWJ tricks to change
how fonts draw the arka; that depends on the font, not the keyboard.
