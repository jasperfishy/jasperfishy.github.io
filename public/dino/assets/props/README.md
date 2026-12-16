# Prop images

Provenance status: **not recorded**. Measured from the files on 2026-12-14:

- 15 files, all lossy WebP with alpha (RIFF `WEBP`, chunks `VP8X`, `ALPH`, `VP8 `), 6,454,690 bytes total.
- No file contains EXIF, XMP, ICC or text metadata chunks.
- Git history for the folder starts with the initial master-copy commit `598ad6d` on 2026-11-13 ("Dino Universe: first commit of the master copy (includes edits newer than the Flagship copy)").
- The repository has `tools/cutout.py` (flat-background to transparent cutout) and `tools/recode-webp.py` (PNG to WebP at identical pixels), but no log, manifest, prompt or generation id records whether or how they were used for these files. The varied non-standard sizes below do not by themselves identify a generation tool or date.

Anything not listed here is unknown, not assumed. A new or replaced prop should record tool, date, prompt/source and changes beside it.

## Files (measured from headers, 2026-12-14)

| File | Pixels | Bytes |
| --- | --- | --- |
| `balloon.webp` | 409×618 | 30,896 |
| `boulder.webp` | 1774×887 | 690,488 |
| `branch.webp` | 2172×724 | 378,204 |
| `cactus.webp` | 1024×1536 | 273,928 |
| `egg.webp` | 1086×1448 | 487,156 |
| `empty-nest.webp` | 1536×1024 | 567,988 |
| `fallen-log.webp` | 2172×724 | 453,238 |
| `fern.webp` | 1536×1024 | 695,426 |
| `flower.webp` | 1278×1230 | 476,654 |
| `kelp.webp` | 1024×1536 | 277,422 |
| `nest.webp` | 1536×1024 | 629,084 |
| `palm.webp` | 1024×1536 | 547,686 |
| `pine.webp` | 1024×1536 | 591,044 |
| `rock-spire.webp` | 490×1479 | 118,278 |
| `snowman.webp` | 1024×1536 | 237,198 |

All 15 have alpha. They are loaded by `photoreal-textures.js` and chapter code (for example `chapters/meadow/art.js` uses `flower.webp` and `chapters/sky-mail/atlas.js` loads props by name).
