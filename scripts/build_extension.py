"""Build the Chrome extension into build/extension/ and zip it to build/sarasvati-extension.zip.

Copies extension/ and adds the online page's engine.js and layouts.js, so build the page first
(`npm run build:extension` does both).
"""

from __future__ import annotations

import json
import os
import shutil
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main() -> None:
    out = os.path.join(ROOT, "build", "extension")
    shutil.rmtree(out, ignore_errors=True)
    shutil.copytree(os.path.join(ROOT, "extension"), out, ignore=shutil.ignore_patterns(".*"))
    for name in ("engine.js", "layouts.js"):
        shutil.copy(os.path.join(ROOT, "build", "online", name), out)
    shutil.copy(os.path.join(ROOT, "LICENSE"), out)
    with open(os.path.join(out, "manifest.json"), encoding="utf-8") as f:
        version = json.load(f)["version"]
    path = os.path.join(ROOT, "build", "sarasvati-extension.zip")
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        for folder, _, names in sorted(os.walk(out)):
            for name in sorted(names):
                full = os.path.join(folder, name)
                z.write(full, os.path.relpath(full, out))
    print(f"{path}: version {version}, {os.path.getsize(path) // 1024} KB")


if __name__ == "__main__":
    main()
