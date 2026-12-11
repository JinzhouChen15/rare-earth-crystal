"""Subset the HarmonyOS Sans SC fonts in 字体包/ for the exhibit.

The subset holds every character the exhibit shows plus all of GB2312 (6763 common hanzi and the
full-width symbols), so text typed into the on-site settings dialog (Ctrl+Alt+D) keeps the font.
Run after changing on-screen text that may use rarer characters:  python scripts/subset-fonts.py
Needs fontTools and brotli:  pip install fonttools brotli
"""

from pathlib import Path
import string

from fontTools import subset

ROOT = Path(__file__).resolve().parents[1]
SOURCES = [ROOT / 'src' / 'content.js', ROOT / 'src' / 'main.js', ROOT / 'index.html']
WEIGHTS = {'Regular': 'Regular', 'Bold': 'Bold', 'Black': 'Black'}

text = ''.join(path.read_text(encoding='utf-8') for path in SOURCES)


def gb2312():
    """Every character of GB2312: rows 0xA1-0xA9 (symbols) and 0xB0-0xF7 (hanzi)."""
    found = set()
    for high in list(range(0xA1, 0xAA)) + list(range(0xB0, 0xF8)):
        for low in range(0xA1, 0xFF):
            try:
                found.add(bytes([high, low]).decode('gb2312'))
            except UnicodeDecodeError:
                pass
    return found


chars = set(text) | set(string.printable) | set('，。、；：？！“”‘’《》（）—…·') | gb2312()
chars = ''.join(sorted(c for c in chars if c.isprintable()))

out_dir = ROOT / 'assets' / 'fonts'
out_dir.mkdir(parents=True, exist_ok=True)
for weight in WEIGHTS:
    source = ROOT / '字体包' / f'HarmonyOS_Sans_SC_{weight}.ttf'
    target = out_dir / f'HarmonyOS_Sans_SC_{weight}.woff2'
    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = ['*']
    options.name_IDs = ['*']
    font = subset.load_font(str(source), options)
    subsetter = subset.Subsetter(options)
    subsetter.populate(text=chars)
    subsetter.subset(font)
    subset.save_font(font, str(target), options)
    print(f'{target.relative_to(ROOT)}  {target.stat().st_size // 1024} KB')
