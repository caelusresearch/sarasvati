#!/usr/bin/env bash
# Build Bharati and Sharada for Windows (Keyman packages) and macOS (keyboard-layout bundles).
#
#   ./build.sh            build everything into dist/
#   MAC_ICON=none ./build.sh   macOS bundles with an invisible icon (name only in the menu)
#
# Requires: Python 3, Xcode command-line tools (swiftc, iconutil), Node.js (npm install first).
set -euo pipefail
cd "$(dirname "$0")"

BUILD=build
DIST=dist
mkdir -p "$BUILD" "$DIST/mac"

# Icon letters and fonts (macOS and Windows use the same design).
BHARATI_ICON=("क" TiroDevaSanskrit)
SHARADA_ICON=("ಕ" NotoSansKannada-Medium)
MAC_ICON=${MAC_ICON:-square}

echo "==> Generating Sharada from Bharati"
python3 scripts/bharati_to_sharada.py layouts/bharati.keylayout "$BUILD/sharada.keylayout"

echo "==> Generating Keyman sources"
python3 scripts/to_keyman.py layouts/bharati.keylayout bharati \
  keyboards/bharati/source/bharati.kmn keyboards/bharati/source/bharati.kvks \
  "Bharati" "Nirmala UI" "Bharati Devanagari layout. Generated from layouts/bharati.keylayout."
python3 scripts/to_keyman.py "$BUILD/sharada.keylayout" sharada \
  keyboards/sharada/source/sharada.kmn keyboards/sharada/source/sharada.kvks \
  "Sharada" "Nirmala UI" "Sharada Kannada layout. Generated from layouts/bharati.keylayout." \
  "Derived from the Bharati layout by the same author."

echo "==> Drawing icons"
iconbin="$BUILD/icon"
if [[ ! -x "$iconbin" || scripts/icon.swift -nt "$iconbin" ]]; then
  swiftc -O -o "$iconbin" scripts/icon.swift
fi
"$iconbin" ico "${BHARATI_ICON[@]}" keyboards/bharati/source/bharati.ico
"$iconbin" ico "${SHARADA_ICON[@]}" keyboards/sharada/source/sharada.ico

echo "==> Compiling Keyman packages"
npx --no-install kmc --no-error-reporting build \
  keyboards/bharati/bharati.kpj keyboards/sharada/sharada.kpj
cp keyboards/bharati/build/bharati.kmp keyboards/sharada/build/sharada.kmp "$DIST/"

echo "==> Building macOS bundles"
scripts/mac_bundle.sh layouts/bharati.keylayout "${BHARATI_ICON[@]}" Bharati sa "$DIST/mac" "$MAC_ICON"
scripts/mac_bundle.sh "$BUILD/sharada.keylayout" "${SHARADA_ICON[@]}" Sharada kn "$DIST/mac" "$MAC_ICON"

echo "==> Done"
ls -l "$DIST" "$DIST/mac"
