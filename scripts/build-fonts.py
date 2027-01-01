"""Rebuild public/fonts from the upstream Google Fonts sources.

Variable fonts are pinned to static instances because PDF embedding needs a
single fixed outline per face. Requires: pip install fonttools brotli
Usage: python scripts/build-fonts.py
"""

import io
import urllib.parse
import urllib.request
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

BASE = "https://raw.githubusercontent.com/google/fonts/main/ofl"
OUT = Path(__file__).resolve().parent.parent / "public" / "fonts"

# output name -> (family directory, source file, pinned axes)
FACES = {
    "CormorantGaramond-Medium": ("cormorantgaramond", "CormorantGaramond[wght].ttf", {"wght": 500}),
    "CormorantGaramond-SemiBold": ("cormorantgaramond", "CormorantGaramond[wght].ttf", {"wght": 600}),
    "CormorantGaramond-MediumItalic": ("cormorantgaramond", "CormorantGaramond-Italic[wght].ttf", {"wght": 500}),
    "EBGaramond-Regular": ("ebgaramond", "EBGaramond[wght].ttf", {"wght": 400}),
    "EBGaramond-SemiBold": ("ebgaramond", "EBGaramond[wght].ttf", {"wght": 600}),
    "EBGaramond-Italic": ("ebgaramond", "EBGaramond-Italic[wght].ttf", {"wght": 400}),
    "UncialAntiqua-Regular": ("uncialantiqua", "UncialAntiqua-Regular.ttf", None),
    "Cinzel-Medium": ("cinzel", "Cinzel[wght].ttf", {"wght": 500}),
    "IMFellEnglish-Regular": ("imfellenglish", "IMFeENrm28P.ttf", None),
    "IMFellEnglish-Italic": ("imfellenglish", "IMFeENit28P.ttf", None),
    "LibreCaslonText-Regular": ("librecaslontext", "LibreCaslonText[wght].ttf", {"wght": 400}),
    "LibreCaslonText-Italic": ("librecaslontext", "LibreCaslonText-Italic[wght].ttf", {"wght": 400}),
    "LibreCaslonDisplay-Regular": ("librecaslondisplay", "LibreCaslonDisplay-Regular.ttf", None),
    "Marcellus-Regular": ("marcellus", "Marcellus-Regular.ttf", None),
    "Jost-Light": ("jost", "Jost[wght].ttf", {"wght": 300}),
    "Jost-Regular": ("jost", "Jost[wght].ttf", {"wght": 400}),
    "InstrumentSans-Regular": ("instrumentsans", "InstrumentSans[wdth,wght].ttf", {"wght": 400, "wdth": 100}),
    "InstrumentSans-SemiBold": ("instrumentsans", "InstrumentSans[wdth,wght].ttf", {"wght": 600, "wdth": 100}),
}

# Families whose licence reserves no font name may be trimmed. The rest ship
# exactly as published. Letters kept: Latin (with Vietnamese), Greek, Cyrillic.
TRIM = {"cormorantgaramond", "ebgaramond", "librecaslontext"}
RANGES = [(0x20, 0x24F), (0x250, 0x2AF), (0x2B0, 0x36F), (0x370, 0x3FF), (0x400, 0x52F),
          (0x1E00, 0x1EFF), (0x1F00, 0x1FFF), (0x2010, 0x2044), (0x20A0, 0x20BF), (0x2116, 0x2122)]
FEATURES = ["kern", "liga", "ccmp", "locl", "mark", "mkmk", "rlig", "calt"]

# Small WOFF2 files for the website itself.
WEB = {
    "display": "CormorantGaramond-Medium",
    "display-italic": "CormorantGaramond-MediumItalic",
    "sans": "InstrumentSans-Regular",
    "sans-semibold": "InstrumentSans-SemiBold",
}
WEB_RANGES = [(0x20, 0x17F), (0x218, 0x21B), (0x1E80, 0x1EF9), (0x2010, 0x2026), (0x2190, 0x2193), (0x20AC, 0x20AC), (0x2122, 0x2122), (0xD7, 0xD7)]


def trim(font: TTFont, ranges, features) -> None:
    options = subset.Options()
    options.layout_features = features
    options.name_IDs = ["*"]
    options.notdef_outline = True
    options.hinting = False
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=[c for a, b in ranges for c in range(a, b + 1)])
    cutter.subset(font)


PROBES = {
    "western": "éèêëñöüçßøåÅÆœ",
    "central": "łŁőűčřšžąęńśźżťďůĐđ",
    "baltic/turkish": "āēīūģķļņşğıİ",
    "greek": "αβγδΩ",
    "cyrillic": "абвгдЖЯ",
    "punct": "–—’“”·",
}


def fetch(family: str, name: str) -> bytes:
    with urllib.request.urlopen(f"{BASE}/{family}/{urllib.parse.quote(name)}") as response:
        return response.read()


def main() -> None:
    (OUT / "licences").mkdir(parents=True, exist_ok=True)
    cache: dict[tuple[str, str], bytes] = {}
    for output, (family, source, axes) in FACES.items():
        data = cache.setdefault((family, source), b"") or fetch(family, source)
        cache[(family, source)] = data
        font = TTFont(io.BytesIO(data))
        if axes:
            font = instancer.instantiateVariableFont(font, axes, inplace=False, updateFontNames=False)
            if family in TRIM:
                trim(font, RANGES, FEATURES)
            font.save(OUT / f"{output}.ttf")
        else:
            (OUT / f"{output}.ttf").write_bytes(data)  # unmodified upstream file
        cmap = font.getBestCmap()
        gaps = {k: "".join(c for c in v if ord(c) not in cmap) for k, v in PROBES.items()}
        size = (OUT / f"{output}.ttf").stat().st_size // 1024
        print(f"{output:34}{size:5} KB  missing:", {k: v for k, v in gaps.items() if v} or "none")
        licence = OUT / "licences" / f"{family}-OFL.txt"
        if not licence.exists():
            licence.write_bytes(fetch(family, "OFL.txt"))
            first = licence.read_text(encoding="utf-8").splitlines()[0]
            print("   licence:", first)

    (OUT / "web").mkdir(exist_ok=True)
    for name, source in WEB.items():
        family, upstream, axes = FACES[source]
        font = TTFont(io.BytesIO(cache[(family, upstream)]))
        font = instancer.instantiateVariableFont(font, axes, inplace=False, updateFontNames=False)
        trim(font, WEB_RANGES, [*FEATURES, "lnum"])
        font.flavor = "woff2"
        font.save(OUT / "web" / f"{name}.woff2")
        print(f"web/{name}", (OUT / "web" / f"{name}.woff2").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
