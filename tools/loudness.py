#!/usr/bin/env python3
"""Measure how loud every song is, for the light and the slider in the scene.

    python3 tools/loudness.py

Run this after adding or replacing a song in assets/audio and listing it in
assets/js/songs.js. It rewrites assets/js/loudness.json and needs ffmpeg.

Each song becomes a line of digits, two for every second, each from 0 (silent)
to z (as loud as that song gets).
"""
import array
import json
import math
import pathlib
import re
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
RATE = 8000
DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'


def songs():
    """The id and file of each song in the catalogue."""
    catalogue = (ROOT / 'assets/js/songs.js').read_text(encoding='utf-8')
    return re.findall(r"\{ id: '(\w+)',.*?src: '([^']+)'", catalogue)


def samples(path):
    sound = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(RATE), '-f', 's16le', '-'],
        check=True, capture_output=True).stdout
    return array.array('h', sound)


def readings(sound):
    """Average strength of each half second."""
    half = RATE // 2
    parts = (sound[i:i + half] for i in range(0, len(sound), half))
    return [math.sqrt(sum(s * s for s in part) / len(part)) for part in parts]


def digits(strengths):
    # Measure against a near-peak, so one loud knock does not flatten the rest.
    peak = sorted(strengths)[int(len(strengths) * 0.985)] or 1
    return ''.join(DIGITS[round(35 * min(s / peak, 1) ** 0.8)] for s in strengths)


def main():
    found = {song: digits(readings(samples(ROOT / src))) for song, src in songs()}
    (ROOT / 'assets/js/loudness.json').write_text(json.dumps(found, separators=(',', ':')), encoding='utf-8')
    for song, line in found.items():
        print(f'{song}: {len(line) / 2:.0f} seconds')


if __name__ == '__main__':
    main()
