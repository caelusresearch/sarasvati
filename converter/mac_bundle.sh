#!/usr/bin/env bash
# Package a .keylayout as a macOS keyboard-layout bundle, with an Apple-style icon
# drawn by icon.swift (black square, white label).
# Usage: mac_bundle.sh <layout.keylayout> <icon label> <icon font> <Name> <BCP-47 language> <out dir> [square|none]
# Install by copying <Name>.bundle into ~/Library/Keyboard Layouts/, then log out and in.
set -euo pipefail

layout=$1 label=$2 font=$3 name=$4 lang=$5 out=$6 style=${7:-square}
id=$(echo "$name" | tr '[:upper:]' '[:lower:]')
bundle="$out/$name.bundle"
bundle_id="local.indickeyboards.keyboardlayout.$id"

# The name inside the layout must match the KLInfo key below.
grep -q "name=\"$name\"" "$layout" || { echo "$layout: keyboard name is not \"$name\"" >&2; exit 1; }

rm -rf "$bundle"
mkdir -p "$bundle/Contents/Resources/en.lproj"
cp "$layout" "$bundle/Contents/Resources/$name.keylayout"
here=$(cd "$(dirname "$0")" && pwd)
iconbin="$here/../tools/build/icon"
if [[ ! -x "$iconbin" || "$here/icon.swift" -nt "$iconbin" ]]; then
  mkdir -p "$(dirname "$iconbin")"
  swiftc -O -o "$iconbin" "$here/icon.swift"
fi
tmp=$(mktemp -d)
"$iconbin" iconset "$label" "$font" "$tmp/$name.iconset" "$style"
iconutil -c icns -o "$bundle/Contents/Resources/$name.icns" "$tmp/$name.iconset"
rm -rf "$tmp"

cat > "$bundle/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleIdentifier</key>
	<string>$bundle_id</string>
	<key>CFBundleName</key>
	<string>$name</string>
	<key>CFBundleVersion</key>
	<string>2.0</string>
	<key>CFBundleShortVersionString</key>
	<string>2.0</string>
	<key>KLInfo_$name</key>
	<dict>
		<key>TICapsLockLanguageSwitchCapable</key>
		<false/>
		<key>TISInputSourceID</key>
		<string>$bundle_id.$id</string>
		<key>TISIntendedLanguage</key>
		<string>$lang</string>
	</dict>
</dict>
</plist>
EOF

printf '"%s" = "%s";\n' "$name" "$name" | iconv -f UTF-8 -t UTF-16 > "$bundle/Contents/Resources/en.lproj/InfoPlist.strings"

plutil -lint -s "$bundle/Contents/Info.plist"
echo "built $bundle"
