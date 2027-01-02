"""Build the browser extension and zip it for the stores.

  build/extension/          build/sarasvati-extension.zip          Chrome and Microsoft Edge
  build/extension-firefox/  build/sarasvati-extension-firefox.zip  Firefox

Copies extension/ and adds the online page's engine.js and layouts.js, so build the page first
(`npm run build:extension` does both). Only the manifest differs between the two.
"""

from __future__ import annotations

import json
import os
import shutil
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Firefox knows the extension by this name for good: never change it once it is published.
FIREFOX_ID = "sarasvati@caelusresearch.io"


def for_firefox(manifest: dict) -> dict:
    """Firefox runs background.js as a page's script, and wants an ID and a statement on data."""
    manifest = dict(manifest)
    del manifest["minimum_chrome_version"]
    manifest["background"] = {"scripts": [manifest["background"]["service_worker"]]}
    # Without this the button, and the letter on it, start out hidden under the puzzle piece.
    manifest["action"] = {**manifest["action"], "default_area": "navbar"}
    manifest["browser_specific_settings"] = {"gecko": {
        "id": FIREFOX_ID,
        "strict_min_version": "140.0",      # the first to show the statement on data
        "data_collection_permissions": {"required": ["none"]},
    }}
    return manifest


def build(name: str, change=None) -> None:
    out = os.path.join(ROOT, "build", name)
    shutil.rmtree(out, ignore_errors=True)
    shutil.copytree(os.path.join(ROOT, "extension"), out, ignore=shutil.ignore_patterns(".*"))
    for file in ("engine.js", "layouts.js"):
        shutil.copy(os.path.join(ROOT, "build", "online", file), out)
    shutil.copy(os.path.join(ROOT, "LICENSE"), out)
    path = os.path.join(out, "manifest.json")
    with open(path, encoding="utf-8") as f:
        manifest = json.load(f)
    if change:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(change(manifest), f, indent=2, ensure_ascii=False)
            f.write("\n")
    package = os.path.join(ROOT, "build", f"sarasvati-{name}.zip")
    with zipfile.ZipFile(package, "w", zipfile.ZIP_DEFLATED) as z:
        for folder, _, names in sorted(os.walk(out)):
            for file in sorted(names):
                full = os.path.join(folder, file)
                z.write(full, os.path.relpath(full, out))
    print(f"{package}: version {manifest['version']}, {os.path.getsize(package) // 1024} KB")


if __name__ == "__main__":
    build("extension")
    build("extension-firefox", for_firefox)
