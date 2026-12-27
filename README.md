# Minifig Box Scanner

Scan the Data Matrix code on the bottom of a LEGO Collectible Minifigures box to see which figure is inside, without opening it.

Live at: https://littlegex.github.io/minifig-scanner/

## Features

- Live camera scanning (uses the browser's native `BarcodeDetector` where available, falls back to ZXing)
- Photo and manual-entry fallbacks
- Want / have list per series, stored on the phone
- "This trip" log of every box scanned
- Unknown codes can be tagged once a box is opened, so the phone recognises them next time

Currently covers every boxed series from Series 26 onward:

| Series | Set |
|---|---|
| Series 30 (EU codes only so far) | 71054 |
| Shrek Series | 71053 |
| Series 29 | 71052 |
| Series 28: Animals | 71051 |
| Spider-Man: Across the Spider-Verse | 71050 |
| Series 27 | 71048 |
| Dungeons & Dragons (EU codes only) | 71047 |
| Series 26: Space | 71046 |

Series 25 (71045) is not included because many of its boxes carry the small code, which doesn't identify the figure. The F1 collectibles (71049) are race cars, not minifigures.

## Adding a series

Append an entry to `series.js`:

```js
{
  key: "s30",
  name: "Series 30",
  set: "710xx",
  source: "where the codes came from",
  checked: "YYYY-MM-DD",
  figures: [
    { id: "s30-1", name: "Figure name", extra: "accessory", codes: ["1234567", "7654321"] },
    // ...
  ]
}
```

Keep each figure's `id` stable once published: want/have marks are stored against it.

Only add codes that two independent sources agree on, and set `checked` to the date you verified them. Then run:

```
node scripts/validate.js
```

It fails on duplicate IDs, malformed codes, or the same code assigned to two figures.

To compare the list against the open data in [lego-scanner](https://github.com/le0pard/lego-scanner) (MIT), run:

```
node scripts/crosscheck.js                  # fetches its JSON from GitHub
node scripts/crosscheck.js ../lego-scanner  # or reads a local clone
```

It reports codes the two lists give to different figures (and exits 1 if there are any), codes lego-scanner has that we don't, and lego-scanner series we don't have yet. It counts as one source: a new code still needs a second, independent source before it goes in.

Only boxes from Series 25 onward carry the large Data Matrix code; the first 7 digits identify the figure. The fourth character of the second token tells the factory (`S` = Czech Republic, `R` = Mexico).

## Running locally

Any static server, e.g. `python3 -m http.server`. The camera needs HTTPS or `localhost`.

## Sources

The box codes are compiled and cross-checked from these community sites. Thanks to everyone who scans boxes and publishes what they find:

- [ColleX](https://www.collexstash.com/) code guides and collection pages
- [BrickNav](https://bricknav.com/)
- [Minifigure Scanner](https://minifigurescanner.com/)
- [lego-scanner](https://lego-scanner.leopard.in.ua/) ([source](https://github.com/le0pard/lego-scanner))
- [Jay's Brick Blog](https://jaysbrickblog.com/)
- [Brickbank](https://brickbank.app/)
- [brick'em](https://brickem.io/)
- [Honest Blocks](https://honest-blocks.com/)
- [arecenze.cz](https://www.arecenze.cz/)

Each series in `series.js` names the sources it was checked against. LEGO® is a trademark of the LEGO Group, which does not sponsor or endorse this project.

## Licence

Public domain under [the Unlicense](LICENSE): use the code and the box-code list however you like, no credit needed. The bundled ZXing library (`vendor/zxing.min.js`) keeps its own Apache 2.0 licence.
