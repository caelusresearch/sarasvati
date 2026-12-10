#!/usr/bin/env bash
# Compile both keyboards for KeymanWeb and generate test vectors into build/web/.
# Run ./build.sh first. Then serve the repository root:
#   python3 -m http.server 8765 --bind 127.0.0.1
# and open http://localhost:8765/tests/web/try.html (manual) or autotest.html (automated).
set -euo pipefail
cd "$(dirname "$0")/.."
B=build/web
mkdir -p "$B/src"
for k in bharati sharada; do
  cp keyboards/$k/source/$k.{kmn,ico,kvks} "$B/src/"
  sed -i '' "s/store(&TARGETS) 'windows macosx linux'/store(\&TARGETS) 'web'/" "$B/src/$k.kmn"
  npx --no-install kmc --no-error-reporting build "$B/src/$k.kmn" -o "$B/$k.js"
done
python3 tests/web/mkvectors.py "$B"
