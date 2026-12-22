#!/usr/bin/env python3
"""Set the version stamp on every page's style and script links.

    python3 tools/stamp.py 20270115

Returning visitors keep old copies of the styles and scripts until the stamp
changes, so run this whenever anything in assets/css or assets/js changes. Use
the date, and add -2, -3 and so on for a second change on the same day.

Only links to .css and .js files are touched. Do not do this with find and
replace: YouTube addresses contain "?v=" too.
"""
import pathlib
import re
import sys

LINK = re.compile(r'((?:href|src)="/?assets/(?:css|js)/[\w.-]+\.(?:css|js))(?:\?v=[\w.-]*)?"')


def stamp(html, version):
    return LINK.subn(lambda m: f'{m.group(1)}?v={version}"', html)


def main():
    if len(sys.argv) != 2 or not re.fullmatch(r'[\w.-]+', sys.argv[1]):
        sys.exit(__doc__)
    for page in sorted(pathlib.Path(__file__).resolve().parent.parent.glob('*.html')):
        html, links = stamp(page.read_text(encoding='utf-8'), sys.argv[1])
        page.write_text(html, encoding='utf-8')
        print(f'{page.name}: {links} links')


if __name__ == '__main__':
    main()
