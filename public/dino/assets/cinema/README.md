# Opening cinematic assets

Provenance status: **not recorded**. No file in this folder records the tool, prompt, date or source that made the six image files. Measured from the files on 2026-12-14:

- No image contains EXIF, XMP, ICC or text metadata chunks. The PNG has only `IHDR`, `IDAT` and `IEND`; the WebPs have only `VP8X`/`ALPH`/`VP8 ` or `VP8 ` chunks.
- Git history for the images starts with the initial master-copy commit `598ad6d` on 2026-11-13 ("Dino Universe: first commit of the master copy (includes edits newer than the Flagship copy)"). That commit message does not identify how the images were made.
- `PUBLISHING.md` notes that the image sizes match earlier documented image generations (1536×1024 and 1792×1024). That is a size match, not a record of origin.
- The repository has `tools/recode-webp.py` (convert PNG to WebP at identical pixel size) and `tools/cutout.py`, but no log or manifest shows either was run on these files. `brachiosaurus-step.png` and `brachiosaurus-step.webp` are both present at identical dimensions; which one was derived from the other is not recorded.

Anything not listed here is unknown, not assumed. A new or replaced image should record tool, date, prompt/source and changes beside it.

## Files (measured from headers, 2026-12-14)

Six image files, 2,898,122 bytes total:

| File | Format | Pixels | Alpha | Bytes |
| --- | --- | --- | --- | --- |
| `brachiosaurus-step.png` | PNG | 1536×1024 | yes | 1,572,988 |
| `brachiosaurus-step.webp` | WEBP | 1536×1024 | yes | 95,872 |
| `lagoon-home.webp` | WEBP | 1792×1024 | no | 499,022 |
| `rex-mist.webp` | WEBP | 1792×1024 | no | 201,268 |
| `star-seeds.webp` | WEBP | 1792×1024 | no | 205,882 |
| `valley-dawn.webp` | WEBP | 1792×1024 | no | 323,090 |

`script.json` (2,576 bytes) is hand-written text for the opening: title "The First Morning", subtitle "How the Dinosaur Universe began", voices `narrator` = `en-US-AndrewMultilingualNeural` and `rex` = `en-US-BrianMultilingualNeural`, and 12 beats. The beats name four scenes: `star-seeds` (b01, b02, b09, b10, b11), `valley-dawn` (b03–b05), `rex-mist` (b06, b07) and `lagoon-home` (b08, b12). The files are used by `fx/du-intro.js` and `fx/du-world.js`.

`voice/` holds 12 narration MP3s and `index.json`; see `voice/README.md`.
