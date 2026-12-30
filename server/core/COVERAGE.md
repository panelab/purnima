# Calendar coverage

The mobile app bundles the dated corrections in [core.json](core.json) for offline use. A synced calendar of the same or newer edition supersedes those corrections, including withdrawals. Increment `CORE_EDITION` in [the shared API](../../shared/api.ts) when replacing the bundled baseline.

## Calendar labels

| BS years | Basis |
| --- | --- |
| 1970–2066 | Calculated at Kathmandu sunrise |
| 2067–2078 | 4,383 archived daily labels |
| 2079–2083 | 1,826 published daily labels |
| 2084–2090 | Projected at Kathmandu sunrise |

Two calendars differed on 42 labels in their overlapping year, 2079. We used the later series consistently for that year. Where a calendar shifts a printed label, the app preserves the underlying astronomical times. The baseline contains 550 daily label corrections.

The civil date audit covered 44,196 days. The festival list is partial. Calculated festivals do not establish historical or future legal holiday status. Future BS month lengths can change.

## Tithi times

[The generator](../../scripts/tithi-boundaries.py) uses Skyfield 1.55 and the DE440s ephemeris. It solves for each successive 12° of apparent geocentric Moon–Sun longitude difference and rounds to seconds. The app shows the nearest minute in Nepal time, using UTC+05:45 throughout. This does not reconstruct historical clock changes. Future leap seconds are unknown.

[The independent check](../../scripts/check-tithi-boundaries.py) compared 45,300 crossings with the Moshier calculation. The maximum time residual was 5.872 seconds. Published panchang times can differ by several minutes. Tithi intervals alone do not determine puja muhurta or parana. The calendar lists separate Smarta and Vaishnava observances where identified.

Run `bun test` at the repository root and `bun run core:check` in the server directory after changes.

## National Panchang time coverage

The app uses the Nepal Panchanga Nirnayak Samitee's [2082 PDF](https://giwmscdnone.gov.np/media/pages/files/npnbs_2082_ussfian.pdf) (PDF pages 19–26) and [2083 PDF](https://giwmscdnone.gov.np/media/pages/files/FORMAT-2083-A_7f75xmb.pdf) (PDF pages 2–27). The bundled table starts 31 December 2025 to cover the interval already in progress on 1 January 2026. The last published sunrise day is 13 April 2027. Published labels and timings take precedence together in this range. The underlying astronomical series remains separate.

To reproduce the offline table, install PyMuPDF in a Python environment and run `python3 scripts/national-panchang.py 2082.pdf 2083.pdf` from the repository root. The extractor checks the PDF hashes and reads the outlined Nepali numbers in the clock columns. The tithi column names the interval at sunrise. An ahoratra cell has no end during that sunrise day. Two stacked clock values record two successive ends. A time of 29:39 is 05:39 on the following date. On 24 December 2026 the two printed times are 08:00 and 29:39, so Krishna Pratipada occurs without touching sunrise.

Sunrise, sunset and nakshatra endings also follow the tables. Karana changes at tithi ends and at the printed intermediate crossings. When adjacent rows give two candidates for one intermediate crossing, the extractor chooses the printed time nearest the midpoint. Yoga uses the app's Lahiri calculation because several rows omit a second clock value.

For 2084 BS, the committee's [publication notice](https://npns.gov.np/content/18/notice-regarding-publication-of-panchang/) does not provide daily times. The app labels these tithi times as calculated using [NASA/JPL DE440s](https://ssd.jpl.nasa.gov/ftp/eph/planets/bsp/de440s.bsp). All 371 crossings in that BS year were checked with Skyfield against that file. These projections may differ from the future national edition.
