#!/usr/bin/env python3
"""Собирает шрифты сайта (assets/fonts/*.woff2) из Source Sans 3 и Source Serif 4 с Google Fonts.

Нужен редко: только если в текстах появились буквы, которых нет в наборах ниже
(такая буква рисуется системным шрифтом). Запуск, из корня репозитория:

  python3 -m venv /tmp/fontenv && /tmp/fontenv/bin/pip install fonttools brotli
  /tmp/fontenv/bin/python tools/make-fonts.py
  node tools/build.js

Скрипт печатает unicode-range каждого файла — их нужно перенести в @font-face в начале assets/style.css.
"""
import io
import os
import re
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "fonts")
CSS = "https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;600;700&family=Source+Serif+4:opsz,wght@8..60,600;8..60,700"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

LATIN = (
    set(range(0x20, 0x7F))
    | set(map(ord, "\u00a0§©«®°±²³´µ¶·¸¹º»¼½¾×÷ÄÅÉÖØÜßàáâäåæçèéêëíîïñóôöøùúûü"))
    | set(map(ord, "–—‘’‚“”„•…′″‹›€™↑↓−"))
)
# в заголовках — почти без латиницы с надстрочными знаками: файл легче на четверть
LATIN_SERIF = set(range(0x20, 0x7F)) | set(map(ord, "\u00a0«°±²·»×äéöü–—‘’“”„…↑↓−"))
CYRILLIC = {0x301, 0x401, 0x451, 0x2116} | set(range(0x410, 0x450))
GREEK = set(range(0x391, 0x3CA)) - {0x3A2}

# файл: (семейство, набор Google, буквы, оси). Заголовки на сайте только жирные (700) и 18–32 px — остальное отрезаем;
# у Sans насыщенность не трогаем: выигрыш меньше 1 КБ, а ширина букв из-за округления чуть меняется
FONTS = {
    "sans-latin": ("Source Sans 3", "latin", LATIN, None),
    "sans-cyrillic": ("Source Sans 3", "cyrillic", CYRILLIC, None),
    "sans-greek": ("Source Sans 3", "greek", GREEK, None),
    "serif-latin": ("Source Serif 4", "latin", LATIN_SERIF, {"wght": 700, "opsz": (16, 32)}),
    "serif-greek": ("Source Serif 4", "greek", set(range(0x3B1, 0x3CA)), {"wght": 700, "opsz": (16, 32)}),
    "serif-cyrillic": ("Source Serif 4", "cyrillic", CYRILLIC, {"wght": 700, "opsz": (16, 32)}),
}
FEATURES = ["kern", "mark", "mkmk", "ccmp", "locl", "liga", "tnum", "numr", "dnom", "frac"]


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA})).read()


def ranges(codes):
    codes, out = sorted(codes), []
    for c in codes:
        if out and out[-1][1] == c - 1:
            out[-1][1] = c
        else:
            out.append([c, c])
    return ", ".join("U+%04X" % a if a == b else "U+%04X-%04X" % (a, b) for a, b in out)


def main():
    css = get(CSS).decode()
    url = {}
    for name, body in re.findall(r"/\* ([\w-]+) \*/\s*@font-face \{(.*?)\}", css, re.S):
        fam = re.search(r"font-family: '([^']+)'", body).group(1)
        url[fam, name] = re.search(r"url\(([^)]+)\)", body).group(1)
    for file, (family, part, codes, axes) in FONTS.items():
        font = TTFont(io.BytesIO(get(url[family, part])))
        opt = subset.Options()
        opt.layout_features = FEATURES
        opt.glyph_names = True  # без имён знаков Chrome на обычном экране сглаживает буквы иначе
        opt.notdef_outline = True
        opt.name_IDs = ["*"]
        s = subset.Subsetter(opt)
        s.populate(unicodes=codes)
        s.subset(font)
        if axes:
            instancer.instantiateVariableFont(font, axes, inplace=True)
        # по лицензии OFL изменённый шрифт не должен называться «Source»
        new = "Patan " + ("Sans" if "Sans" in family else "Serif")
        for rec in font["name"].names:
            if rec.nameID in (1, 3, 4, 6, 16, 25):
                rec.string = new.replace(" ", "") if rec.nameID in (6, 25) else new
        font.flavor = "woff2"
        path = os.path.join(OUT, file + ".woff2")
        font.save(path)
        have = font.getBestCmap()
        print("%s  %d КБ  нет в шрифте: %s\n  unicode-range: %s;" % (
            file, round(os.path.getsize(path) / 1024), "".join(chr(c) for c in sorted(codes) if c not in have) or "—", ranges(have)))


main()
