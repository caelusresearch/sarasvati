# Changelog

## Unreleased

- Added a browser extension (`extension/`): it types Bharati and Sharada straight into web pages, only
  in the tabs where it is turned on. It is in the [Chrome Web Store](https://chromewebstore.google.com/detail/sarasvati-devanagari-and/dcfpebebcglcpebpdhgomhclipojajmg)
  since 2 January 2027.
  The same package works in Microsoft Edge, so its messages don't name a browser. Firefox has a
  package of its own, built from the same files.
  Its privacy policy is at <https://sarasvati.caelusresearch.io/extension-privacy>.
- Added an online typing page for both keyboards (`online/`), at
  <https://sarasvati.caelusresearch.io>, with PDFs to download: the Bharati layout, the
  Sharada layout, and 30 sample words with their keys. It has the header, menu and footer of caelusresearch.io.
- Removed the Sarasvati Kannada font. The project is now only the Bharati and Sharada keyboards.
- Added a code of conduct, a security policy, issue and pull request templates, and automatic
  tests and builds on GitHub.
- `npm test` generates the Sharada layout itself, so it no longer needs a build first.

## 1.1 (2026-12-10)

### Keyboards

- Both: ₹ on Shift+Option+4 (Shift+AltGr+4 on Windows).
- Sharada: ಱ (Shift+Option+R) and ೞ (Shift+Option+L), which behave like ರ and ಳ; the nukta ಼
  (Shift+Option+.), after which vowel signs still attach; ZWNJ (Shift+Option+N) and ZWJ
  (Shift+Option+J).
- Sharada: . types a full stop, \ types the danda । and Shift+\ the double danda ॥ (in
  Bharati, . types । as before).

### Font

- First preview of **Sarasvati Kannada** (version 0.001): a Kannada typeface based on Noto
  Serif Kannada, with Latin from Noto Serif, in nine weights.

## 1.0 (2026-12-10)

First release of Bharati and Sharada for macOS and Windows.

### Bharati

- The Devanagari layout formerly called **Chintamani**, renamed Bharati. It has a new internal
  ID, so it can be installed alongside Chintamani.
- New icon: क in Tiro Devanagari Sanskrit, white on a black square.
- Windows support through Keyman, with the same behaviour as on the Mac.

### Sharada

- New Kannada layout, generated from Bharati: every key types the Kannada partner of its
  Bharati character.
- E and O type the short vowels ಎ/ೆ and ಒ/ೊ; Shift+E and Shift+O type the long ಏ/ೇ and ಓ/ೋ.
- Shift+L types ಳ.
- Icon: ಕ in Noto Sans Kannada Medium, white on a black square.

## Chintamani

Bharati's predecessor, a Devanagari layout for macOS made in Ukelele. Kept in
`archive/chintamani/`.
