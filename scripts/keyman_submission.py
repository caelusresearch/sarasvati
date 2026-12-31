#!/usr/bin/env python3
"""Lay out both keyboards as the Keyman keyboard repository (keymanapp/keyboards) wants them.

Copies the sources from keyboards/<id>/ into dist/keyman-submission/release/<letter>/<id>/,
without build output, and makes the help.keyman.com page (source/help/<id>.php) from the body of
welcome.htm. Run ./build.sh first: the .kmn, .kvks and .ico files are generated.

Usage: python3 scripts/keyman_submission.py
"""
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "keyman-submission"

HELP = """<?php
  $pagename = '{name} Keyboard Help';
  $pagetitle = $pagename;
  require_once('header.php');
?>

{body}
<h2>Keyboard layout</h2>

<div id='osk' data-states='default shift rightalt rightalt-shift'>
</div>
"""


def export(kid: str) -> None:
    src = ROOT / "keyboards" / kid
    dst = OUT / "release" / kid[0] / kid
    files = [f"{kid}.kpj", "README.md", "HISTORY.md", "LICENSE.md"]
    files += [f"source/{f}" for f in (f"{kid}.kmn", f"{kid}.kvks", f"{kid}.ico", f"{kid}.kps",
                                      "readme.htm", "welcome.htm")]
    missing = [f for f in files if not (src / f).is_file()]
    if missing:
        sys.exit(f"{kid}: missing {', '.join(missing)}. Run ./build.sh first.")
    for f in files:
        (dst / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src / f, dst / f)

    welcome = (src / "source/welcome.htm").read_text(encoding="utf-8")
    body = re.search(r"<body>\s*(.*?)</body>", welcome, re.S).group(1)
    body = re.sub(r"<h1>.*?</h1>\s*", "", body, count=1)  # the site prints the page title
    page = dst / "source/help" / f"{kid}.php"
    page.parent.mkdir(exist_ok=True)
    page.write_text(HELP.format(name=kid.capitalize(), body=body), encoding="utf-8")
    print(dst.relative_to(ROOT))


if __name__ == "__main__":
    shutil.rmtree(OUT, ignore_errors=True)
    for keyboard in ("bharati", "sharada"):
        export(keyboard)
