#!/usr/bin/env python3
"""Lay out both keyboards as the Keyman keyboard repository (keymanapp/keyboards) wants them.

Copies the sources from keyboards/<id>/ into dist/keyman-submission/release/<letter>/<id>/,
without build output, and makes the help.keyman.com page (source/help/<id>.php) from the body of
welcome.htm. Sharada is listed there as Sharada Kannada (see LISTING), because Sharada is also the
name of a script. Run ./build.sh first: the .kmn, .kvks and .ico files are generated.

Usage: python3 scripts/keyman_submission.py
"""
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "keyman-submission"

# Our id -> (id, name) in Keyman's repository.
LISTING = {
    "bharati": ("bharati", "Bharati"),
    "sharada": ("sharada_kannada", "Sharada Kannada"),
}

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


def relist(text: str, kid: str, new_id: str, new_name: str) -> str:
    """Give a file the listing's id and name, leaving descriptive prose alone."""
    name = kid.capitalize()
    text = re.sub(rf"\b{kid}(?=\.(?:kmn|kvks|ico|kps|kpj|kmx|kvk)\b)", new_id, text)
    for old, new in (
        (f"<ID>{kid}</ID>", f"<ID>{new_id}</ID>"),
        (f"<kbdname>{kid}</kbdname>", f"<kbdname>{new_id}</kbdname>"),
        (f'<Name URL="">{name}</Name>', f'<Name URL="">{new_name}</Name>'),
        (f"store(&NAME) '{name}'", f"store(&NAME) '{new_name}'"),
        (f"<title>{name}</title>", f"<title>{new_name}</title>"),
        (f"<h1>{name}</h1>", f"<h1>{new_name}</h1>"),
        (f"Start Using {name}<", f"Start Using {new_name}<"),
        (f"<p>{name} types", f"<p>{new_name} types"),
        (f"  {name} types", f"  {new_name} types"),
    ):
        text = text.replace(old, new)
    # Markdown titles, with the underline matched to the new length.
    return re.sub(rf"\A{name} (keyboard|Change History)\n=+",
                  lambda m: f"{new_name} {m[1]}\n" + "=" * len(f"{new_name} {m[1]}"), text)


def export(kid: str) -> None:
    new_id, new_name = LISTING[kid]
    src = ROOT / "keyboards" / kid
    dst = OUT / "release" / new_id[0] / new_id
    files = [f"{kid}.kpj", "README.md", "HISTORY.md", "LICENSE.md"]
    files += [f"source/{f}" for f in (f"{kid}.kmn", f"{kid}.kvks", f"{kid}.ico", f"{kid}.kps",
                                      "readme.htm", "welcome.htm")]
    missing = [f for f in files if not (src / f).is_file()]
    if missing:
        sys.exit(f"{kid}: missing {', '.join(missing)}. Run ./build.sh first.")
    for f in files:
        out = dst / f.replace(f"{kid}.", f"{new_id}.")
        out.parent.mkdir(parents=True, exist_ok=True)
        data = (src / f).read_bytes()
        if not f.endswith(".ico"):
            text = relist(data.decode("utf-8"), kid, new_id, new_name)
            # Keyman's reviewers want the copyright year in LICENSE.md only, under its full title.
            if f == "LICENSE.md":
                text = re.sub(r"\AMIT License\n", "The MIT License (MIT)\n", text)
            else:
                text = re.sub(r"© \d{4} ", "© ", text)
            if f.endswith(".kmn"):
                text = re.sub(r"[ \t]+c[ \t]*$", "", text, flags=re.M)  # drop empty comments
            data = text.encode("utf-8")
        out.write_bytes(data)

    welcome = (dst / "source/welcome.htm").read_text(encoding="utf-8")
    body = re.search(r"<body>\s*(.*?)</body>", welcome, re.S).group(1)
    body = re.sub(r"<h1>.*?</h1>\s*", "", body, count=1)  # the site prints the page title
    page = dst / "source/help" / f"{new_id}.php"
    page.parent.mkdir(exist_ok=True)
    page.write_text(HELP.format(name=new_name, body=body), encoding="utf-8")
    print(dst.relative_to(ROOT))


if __name__ == "__main__":
    shutil.rmtree(OUT, ignore_errors=True)
    for keyboard in LISTING:
        export(keyboard)
