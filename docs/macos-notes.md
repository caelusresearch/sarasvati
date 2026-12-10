# macOS notes

Lessons from installing and testing the layouts on a real Mac. Most of this is undocumented
by Apple.

## Bundles

`scripts/mac_bundle.sh` packages a layout as `<Name>.bundle`:

```
Bharati.bundle/Contents/
  Info.plist                 bundle ID local.indickeyboards.keyboardlayout.bharati
  Resources/Bharati.keylayout
  Resources/Bharati.icns
  Resources/en.lproj/InfoPlist.strings
```

`Info.plist` has a `KLInfo_<Name>` dictionary with the input source ID and language (`sa` for
Bharati, `kn` for Sharada), so System Settings lists each under the right language. The
layout's `name` attribute must match `<Name>`.

Bharati and Sharada use internal IDs -20484 and -21318, different from the predecessor
Chintamani (-10484), so old and new can be installed side by side.

## Layouts macOS silently refuses

macOS registers the layout but won't enable it: `TISEnableInputSource` does nothing, and the
input source ID falls back to `<bundle id>.keylayout.<Name>`. Apple's DTD check catches neither
cause:

1. A `<when>` with both `output` and `next`. Use the terminator fallback instead: leave out the
   `when` for that state, and macOS types the state's terminator and then runs the `none` entry.
2. A malformed character reference, such as `&x200c;` (missing `#`).

Apple's DTD also complains about Ukelele-style action IDs with spaces and about `baseMapSet`.
macOS accepts both, so those warnings can be ignored.

## Installing and refreshing

- Copy the bundles to `~/Library/Keyboard Layouts/`. A new layout registers without logging
  out, and can be enabled in System Settings or with `TISEnableInputSource`.
- When the **icon** changes, raise `CFBundleVersion` in `scripts/mac_bundle.sh` and delete
  `$(getconf DARWIN_USER_CACHE_DIR)com.apple.IntlDataCache.le*`. The menu bar
  (`TextInputMenuAgent`) refreshes after `killall TextInputMenuAgent`.
- The Ctrl+Space switcher (`TextInputSwitcher`) and the indicator under the text cursor
  (`CursorUIViewService`) keep the icons they loaded at login. They ignore `SIGTERM` and are
  protected by System Integrity Protection, so **log out and back in** to refresh them.

## Icons

`scripts/icon.swift` draws a white letter on a black 16 pt square: क in Tiro Devanagari
Sanskrit for Bharati, ಕ in Noto Sans Kannada Medium for Sharada. The letter fills at most 58%
of the height and 72% of the width. It is centred as one graphic: by its exact glyph outline,
then measured at each pixel size and nudged until its margins are equal. Centring by Core
Text's line bounds left letters up to 1 px low at menu sizes.

`MAC_ICON=none ./build.sh` builds an invisible icon instead, so the menu shows only the name.

### Why not template icons?

Template icons (`TISIconIsTemplate`, black on transparent) are tinted correctly in the menu bar
and the dropdown, but **vanish in the Ctrl+Space switcher** when selected: there macOS keeps
only the light parts of the icon, white on the accent colour. A solid icon with a white letter
survives.

### Why not Apple's wide lettered box?

Apple's own layouts show a letter in a 22×16 pt rounded box (for example "A" for U.S.). Third-
party layouts can't get it; their icon is capped at a 16 pt square. Tested on macOS 27:

- Apple's built-in layouts are compiled into one binary,
  `/System/Library/Keyboard Layouts/AppleKeyboardLayouts.bundle/Contents/Resources/AppleKeyboardLayouts-L.dat`.
  Each embeds icon settings: `Primary`, `Secondary`, `CustomIcon`, `FontFamilyName`,
  `FontWeight`, `SmallPadding`.
- In a third-party bundle, `TISIconLabels` → `Primary` (a text label) is ignored, with or
  without an `.icns`. With no `.icns`, the menu shows a blank grey bar.
- `TISIconLabels` → `CustomIcon` (a glyph PDF) with `TISIconIsTemplate` inside
  `KLInfo_<Name>` is read, but the result is capped at 16 pt wide: a 54×36 PDF became a blank
  16×8 pt bar. Putting these keys at the bundle's top level, as Apple's input methods do,
  makes macOS refuse to enable the layout.

The only untested route is a full input-method app, which would be a much bigger project.
Users of [Ukelele](https://software.sil.org/ukelele/) report the same limits.
