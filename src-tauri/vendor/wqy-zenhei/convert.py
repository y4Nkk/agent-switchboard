"""Generate the WebView WOFF2 or derive the installer TrueType from it."""

from argparse import ArgumentParser
from io import BytesIO
from pathlib import Path
from tarfile import open as open_tar

from fontTools import subset
from fontTools.ttLib import TTFont


def subset_for_installer(font):
    """Keep Latin-1 and the characters in the GB 2312 two-byte rows."""
    codepoints = set(range(0x20, 0x100))
    for row in range(0xA1, 0xF8):
        for cell in range(0xA1, 0xFF):
            codepoints.update(map(ord, bytes((row, cell)).decode("gb2312", errors="ignore")))

    options = subset.Options()
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.drop_tables += ["BDF", "FFTM"]
    selector = subset.Subsetter(options=options)
    selector.populate(unicodes=codepoints)
    selector.subset(font)


def read_upstream_face():
    source = Path(__file__).with_name("fonts-wqy-zenhei_0.9.45.orig.tar.gz")
    with open_tar(source) as archive:
        with archive.extractfile("wqy-zenhei/wqy-zenhei.ttc") as collection:
            return TTFont(BytesIO(collection.read()), fontNumber=0, recalcTimestamp=False)


parser = ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path)
parser.add_argument("--web-font", type=Path, help="WebView WOFF2 input for an installer .ttf output")
args = parser.parse_args()
format_suffix = args.output.suffix.lower()
if format_suffix == ".ttf" and args.web_font:
    input_font = TTFont(args.web_font, recalcBBoxes=False, recalcTimestamp=False)
elif format_suffix == ".woff2" and args.web_font is None:
    input_font = read_upstream_face()
else:
    parser.error("choose a .woff2 output or a .ttf output with --web-font")

with input_font as font:
    if font["name"].getDebugName(6) != "WenQuanYiZenHei":
        raise ValueError("Expected the proportional WenQuanYi Zen Hei face")
    if format_suffix == ".woff2":
        font.flavor = "woff2"
    else:
        subset_for_installer(font)
        font.flavor = None
    font.save(args.output)
