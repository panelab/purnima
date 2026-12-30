# Updating Purnima’s calendar and Panchang

**Next review — 4 January 2027.** The next edition is **2084 BS**, starting **14 April 2027** according to the app’s current date table. The bundled national timings cover 31 December 2025 through the sunrise day of **13 April 2027**, inclusive. Later tithi times are calculated.

## When to check

These are recommended maintenance dates in Nepal time. The committee sets its own publication schedule.

| When | What to do |
| --- | --- |
| January and February, every Monday | Check the [Nepal Panchanga Nirnayak Samitee](https://npns.gov.np/) for the next year’s राष्ट्रिय पञ्चाङ्ग and corrections. Search by BS year in Nepali digits, e.g. २०८४ सालको पञ्चाङ्ग. |
| March through Baisakh 1, every Monday and Thursday | Check for the final daily tables. Prepare the app and server release. Aim to ship at least two weeks before New Year if the verified edition is available. |
| When the final edition appears | Download it, verify provenance, import and test immediately. If it arrives after New Year, continue weekly checks until it appears and ship as soon as verified. Keep the calculated label until then. |
| Monthly throughout the year and before major festivals | Check for revised PDFs, errata, festival decisions and government holiday notices. Review corrections as soon as reported. |

Repeat each year. After each release, update the review date, covered range, source links and checks below. These checks are manual.

## Which sources count

Use the committee’s **final national Panchang for the correct BS year** for Nepal’s printed sunrise tithi and end times. Follow the link from the government site and confirm the year, Kathmandu/Nepal time basis, daily rows, and any later correction. As of 30 December 2026, I found a [2084 publication notice](https://npns.gov.np/content/18/notice-regarding-publication-of-panchang/) requesting submissions. It contains no daily timing table.

| Data | Source and use |
| --- | --- |
| 2082 BS | [Committee page](https://npns.gov.np/pages/the-year-of-2082-bs-3/) · [PDF](https://giwmscdnone.gov.np/media/pages/files/npnbs_2082_ussfian.pdf) · PDF pages 19–26 |
| 2083 BS | [Committee page](https://npns.gov.np/pages/panchanga-of-the-year-2083-5/) · [PDF](https://giwmscdnone.gov.np/media/pages/files/FORMAT-2083-A_7f75xmb.pdf) · PDF pages 2–27 |
| Missing publication | Keep [NASA/JPL DE440s](https://ssd.jpl.nasa.gov/ftp/eph/planets/bsp/de440s.bsp) crossings and Kathmandu sunrise. Display **Calculated**. Other calendars can help investigate discrepancies. Never shift a whole year by a fixed offset. |
| Festival observances and public holidays | Check the committee’s dated festival decisions and the applicable [Ministry of Home Affairs](https://moha.gov.np/) or [Nepal Gazette](https://rajpatra.dop.gov.np/) notice separately. A tithi alone cannot establish a holiday. |

Record the issuing body, BS edition, landing page, PDF URL, retrieval date, page range, SHA-256 and any errata in [coverage notes](server/core/COVERAGE.md). Keep the original files outside the app bundle. A hash identifies the reviewed file. If it changes, compare the editions before accepting a new hash.

## Reproduce the existing import

Run from the repository root with Bun and Python 3.10+ available. This example regenerates the **current two editions** in a temporary directory and compares them with the bundled JSON. It leaves the working table untouched.

```bash
set -eu
work=$(mktemp -d)
mkdir -p "$work/scripts" "$work/src/lib"
cp scripts/national-panchang.py "$work/scripts/"
curl -fLsS https://giwmscdnone.gov.np/media/pages/files/npnbs_2082_ussfian.pdf -o "$work/2082.pdf"
curl -fLsS https://giwmscdnone.gov.np/media/pages/files/FORMAT-2083-A_7f75xmb.pdf -o "$work/2083.pdf"
sha256sum "$work/2082.pdf" "$work/2083.pdf"  # macOS can use shasum -a 256
python3 -m venv "$work/venv"
"$work/venv/bin/python" -m pip install PyMuPDF
"$work/venv/bin/python" "$work/scripts/national-panchang.py" "$work/2082.pdf" "$work/2083.pdf"
cmp src/lib/nationalPanchang.json "$work/src/lib/nationalPanchang.json"
```

The [extractor](scripts/national-panchang.py) checks the two pinned hashes. Use normal Python with assertions enabled. If the file is unavailable or validation fails, preserve the last verified table and investigate.

## Add a year or correct an edition

1. **Verify the civil dates first.** Compare Baisakh 1, all 12 month lengths, month boundaries and the next Baisakh 1 against the publication. Check [bs.ts](src/lib/bs.ts). In [core.json](server/core/core.json), `bsYears` accepts 12 lengths in BS order, each 29–32 and totaling 365 or 366. Keep years contiguous. Verify offline conversion too. A changed month shifts all later dates.
2. **Adapt the extractor.** It currently accepts exactly two PDFs. For 2084, add the verified digest and zero-based starting page to `EDITIONS`, replace the two-edition cumulative counts with verified counts per edition, and pass all three PDFs chronologically. Check page layout, digit outlines, column positions, paksha order, first nakshatra and date anchors. Replace the hard-coded final sunrise assumption with a verified next sunrise or a documented calculation. A third filename alone will fail.
3. **Regenerate in staging.** Keep the 31 December 2025 anchor in [national.ts](src/lib/national.ts) and the earlier extraction rows used to initialize the sequence. Check the old prefix against the previous table, reviewing every change. Verify one row per Nepal date with no duplicated or missing days. The JSON has no date keys, so one bad row shifts the rest. Copy the reviewed result to [nationalPanchang.json](src/lib/nationalPanchang.json).
4. **Check each sunrise day.** Store printed clock minutes from Nepal midnight, including hours above 24. The day includes its opening sunrise and excludes the next. Zero ends means अहोरात्र and the same tithi at both sunrises (वृद्धि). One end gives the next tithi. Two ends retain the intervening क्षय tithi even though it has no sunrise label. Verify `(sunriseTithi + numberOfEnds) % 30` against the next sunrise. Check both sides of the year boundary. Never average or interpolate missing tithi times.
5. **Keep related data consistent.** The row schema in [national.ts](src/lib/national.ts) includes sunrise, sunset, tithi, tithi ends, nakshatra, nakshatra ends, half-tithi flag and intermediate karana ends. Check [panchangTimes.ts](src/lib/panchangTimes.ts) and [the schedule](src/ui/PanchangSchedule.tsx). Yoga currently uses a calculation. Label any fallback accurately.
6. **Update sync and source labels.** Review `tithis` and `events` in [core.json](server/core/core.json) for other clients. Keys use `bs:YYYY-MM-DD` or `ad:YYYY-MM-DD`. Tithis use 0–29, with Purnima 14 and Aunsi 29. The mobile national row takes precedence over a synced label. A label edit cannot repair a wrong end time. Increment [CORE_EDITION](shared/api.ts) when changing the bundled core baseline. Advance [PUBLISHED.last](server/src/mcp-public.ts) only after the full year’s labels are verified. Update [English and Nepali coverage text](src/lib/i18n.ts) and the coverage notes.

## Verify and release

Extend [the date-range tests](test/panchang-times.test.ts) to the new coverage boundary and the next projected year. Derive expected counts from the reviewed tables. Preserve the existing regression cases and add examples from the new PDF.

- **24 December 2026** — Purnima ends at 08:00. Krishna Pratipada ends at 29:39, meaning 05:39 on 25 December. Both transitions belong to the 24 December sunrise day.
- **10–11 January 2027** — Tritiya spans both sunrises and ends at 07:10 on 11 January.
- Compare the first and last days of each month, every zero-end or two-end row, midnight crossings, changes close to sunrise and the last published day against the PDF. Verify both BS and AD views, both languages, reminders, and offline and synced results.

```bash
bun run typecheck
bun test ./test/
(cd server && bun run core:check)
git diff --check
```

**New timing tables require a mobile app release.** Server sync distributes BS month lengths, tithi labels and events. Follow the [app release guide](README.md) and [server guide](server/README.md). Deploy the calendar and public MCP workers together when their shared data changes. Confirm the installed build shows the right source and timings offline. If an edition proves incorrect, restore the last verified inputs and regenerate, then release the correction. Keep the core edition increasing when republishing corrected core data.
