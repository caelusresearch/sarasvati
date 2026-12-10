#!/usr/bin/env bash
# Compile both keyboards for KeymanWeb and generate test vectors, into webtest/build/.
# Then serve:  python3 -m http.server 8765 --bind 127.0.0.1 --directory webtest
# and open http://localhost:8765/try.html (manual) or autotest.html (automated).
set -euo pipefail
cd "$(dirname "$0")/.."
B=webtest/build
mkdir -p $B/src
for k in bharati sharada; do
  cp keyboards/$k/source/$k.{kmn,ico,kvks} $B/src/
  sed -i '' "s/store(&TARGETS) 'windows macosx linux'/store(\&TARGETS) 'web'/" $B/src/$k.kmn
done
(cd tools && for k in bharati sharada; do npx kmc --no-error-reporting build ../$B/src/$k.kmn -o ../$B/$k.js; done)
python3 webtest/mkvectors.py "$PWD/$B"
