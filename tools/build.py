"""Bundle the game and its local assets as a single offline HTML file."""
from base64 import b64encode
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]


def data_url(name, mime="image/png"):
    data = (ROOT / "assets" / name).read_bytes()
    return f"data:{mime};base64," + b64encode(data).decode("ascii")


def inline_script(match):
    path = match.group(1)
    src = (ROOT / path).read_text(encoding="utf-8")
    if path == "js/art.js":
        sheets = {name: data_url(name + ".png") for name in
                  ("actors", "icons", "effects", "bosses", "fields", "weapons", "bolts", "monsters")}
        src = src.replace("'assets/'+name+'.png'", json.dumps(sheets) + "[name]")
    return "<script>" + src + "</script>"


def build():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    html = html.replace("assets/title.png", data_url("title.png"))
    html = re.sub(r'assets/([a-z]+\.mp3)', lambda match: data_url(match[1], "audio/mpeg"), html)
    html = re.sub(r'<script src="(js/[\w-]+\.js)"></script>', inline_script, html)
    if "assets/" in html or "<script src=" in html:
        raise ValueError("Unbundled dependency found")
    (ROOT / "Duskspire.html").write_text(html, encoding="utf-8")


if __name__ == "__main__":
    build()
