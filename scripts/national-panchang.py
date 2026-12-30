"""Run with Python, PyMuPDF and the two local NPNS PDFs in order (2082, 2083).
The PDFs have outlined glyphs. This decoder is specific to these two editions.
"""
import hashlib
import json
from pathlib import Path
import re
import sys

import pymupdf

EDITIONS = [
    (2082, 18, 'e0b9aad80b85a8863daba0b5cc20150dca483df90365fc6d93cdafcdd3dd2848'),
    (2083, 1, 'e7615a149018edd41e6239f7d0ed0c513f94e0566277dca7af41347c62713bde'),
]
# Number of segments in each contour of the Nepali digit glyph.
DIGITS = {(8,8): '0', (10,7): '1', (18,): '2', (26,): '3', (16,6): '4',
          (17,): '5', (30,): '6', (14,5): '7', (13,): '8', (14,7): '9',
          (1,1): ':', (4,4): ':'}


def decode(items):
    groups = []
    for item in items:
        if item[0] == 're' or not groups or groups[-1][-1][-1] != item[1]:
            groups.append([])
        groups[-1].append(item)
    counts = tuple(map(len, groups))
    if counts[:4] == (36, 28, 8, 4):  # अहोरात्र
        return ''
    value = ''
    while counts:
        for pattern, digit in DIGITS.items():
            if counts[:len(pattern)] == pattern:
                value += digit
                counts = counts[len(pattern):]
                break
        else:
            raise ValueError(counts)
    return value


def minutes(value):
    h, m = map(int, value.split(':'))
    assert 0 <= m < 60 and 0 <= h < 31
    return 60 * h + m


def read_page(page, year):
    paths = page.get_drawings()
    grid = sorted({round(r.x0) for path in paths if (r := path['rect']).width < .1
                   and 12 < r.height < 26 and r.y0 < (55 if year == 2082 else 65) and r.x0 < 510})
    columns = {i: [] for i in (2, 4, 7, 13, 17, 18)}
    for path in paths:
        r = path['rect']
        x, y = round((r.x0+r.x1)/2, 1), round((r.y0+r.y1)/2, 1)
        if r.y0 < 60 or r.x0 > 490 or len(path['items']) < 6:
            continue
        if (65 if year == 2082 else 76) < y < 303:
            for i in columns:
                if grid[i] < x < grid[i+1]:
                    columns[i].append((y, path['items']))
    # One sunrise per row. Stacked numbers in the other columns are separate ends.
    for y, items in sorted(columns[17], key=lambda cell: cell[0]):
        try:
            rise = decode(items)
        except ValueError:  # footer outside the table
            continue
        if not re.fullmatch('[567]:[0-9]+', rise):
            continue
        def values(i):
            return [decode(g) for h, g in sorted(columns[i], key=lambda cell: cell[0]) if abs(h-y) < 5.8]
        tithi, = map(int, values(2))
        if page.number % 2 and tithi != 30:
            tithi += 15
        sunset, = map(minutes, values(18))
        yield [minutes(rise), sunset, tithi-1, *[[minutes(v) for v in values(i) if v] for i in (4, 7, 13)]]


days = []
for filename, (year, start, digest) in zip(sys.argv[1:], EDITIONS, strict=True):
    assert hashlib.sha256(Path(filename).read_bytes()).hexdigest() == digest
    with pymupdf.open(filename) as pdf:
        for page in range(start, len(pdf)):
            days.extend(read_page(pdf[page], year))
    assert len(days) == (115 if year == 2082 else 480)

# Some adjacent rows both print the same half-tithi near sunrise with
# different times. Keep the printed candidate nearest the tithi midpoint.
ends = [i*1440+m for i, day in enumerate(days) for m in day[3]]
candidates = [i*1440+m for i, day in enumerate(days) for m in day[5]]
halves = []
for a, b in zip(ends, ends[1:]):
    assert 1200 < b-a < 1620
    mid = min(candidates, key=lambda m: abs(m-(a+b)/2))
    assert abs(mid-(a+b)/2) < 5
    halves.append(mid)
halves.append(candidates[-1])

rows = []
star = 18  # Mula on 20 December 2025
for i, (rise, setting, tithi, times, stars, _) in enumerate(days):
    start = i*1440+rise
    stop = (i+1)*1440+(days[i+1][0] if i+1 < len(days) else 343)
    assert all(start <= i*1440+m < stop for m in times+stars)
    if i+1 < len(days):
        assert (tithi+len(times)) % 30 == days[i+1][2]
    if i >= 11:  # retain Dec 31 to supply the start of Jan 1's first tithi
        second = int(sum(m < start for m in halves) == sum(m < start for m in ends))
        rows.append([rise, setting, tithi, times, star, stars, second,
                     [m-i*1440 for m in halves if start <= m < stop]])
    star = (star+len(stars)) % 27

target = Path(__file__).resolve().parents[1] / 'src/lib/nationalPanchang.json'
target.write_text('[\n'+',\n'.join('  '+json.dumps(r, separators=(',', ':')) for r in rows)+'\n]\n')
