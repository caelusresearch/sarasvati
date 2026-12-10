#!/usr/bin/env bash
# Regenerate Keyman sources from the macOS layouts and compile the .kmp packages.
set -euo pipefail
cd "$(dirname "$0")"

python3 converter/to_keyman.py bharati.keylayout bharati \
  keyboards/bharati/source/bharati.kmn keyboards/bharati/source/bharati.kvks \
  "Bharati" "Nirmala UI" "Devanagari layout. Source: bharati.keylayout (macOS)."

# Sharada is generated from Bharati (Kannada letters on Bharati's keys; short e/o on E/O).
python3 converter/bharati_to_sharada.py bharati.keylayout sharada.keylayout

python3 converter/to_keyman.py sharada.keylayout sharada \
  keyboards/sharada/source/sharada.kmn keyboards/sharada/source/sharada.kvks \
  "Sharada" "Nirmala UI" "Kannada layout with Bharati's keys. Source: sharada.keylayout, generated from bharati.keylayout." \
  "Derived from the Bharati layout by the same author."

# Windows (Keyman) icons, drawn like the Mac ones.
iconbin=tools/build/icon
if [[ ! -x "$iconbin" || converter/icon.swift -nt "$iconbin" ]]; then
  mkdir -p tools/build && swiftc -O -o "$iconbin" converter/icon.swift
fi
"$iconbin" ico "भा" TiroDevaSanskrit keyboards/bharati/source/bharati.ico
"$iconbin" ico "ಶಾ" NotoSansKannada-Bold keyboards/sharada/source/sharada.ico

(cd tools && npx kmc --no-error-reporting build ../keyboards/bharati/bharati.kpj ../keyboards/sharada/sharada.kpj)

mkdir -p dist
cp keyboards/bharati/build/bharati.kmp keyboards/sharada/build/sharada.kmp dist/

# macOS keyboard-layout bundles (install into ~/Library/Keyboard Layouts/)
mkdir -p dist/mac
# Mac icon style: "square" = white letter on a black square (the user's choice, 2026-12-09); "none" = invisible icon (name only).
MAC_ICON=${MAC_ICON:-square}
converter/mac_bundle.sh bharati.keylayout "भा" TiroDevaSanskrit Bharati sa dist/mac "$MAC_ICON"
converter/mac_bundle.sh sharada.keylayout "ಶಾ" NotoSansKannada-Bold Sharada kn dist/mac "$MAC_ICON"

ls -l dist dist/mac
