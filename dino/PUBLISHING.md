# Publishing Dinosaur Universe

This folder (`D:/Games/dino-universe`) is the **single master copy** of
Dinosaur Universe. Make every game change here, never in the website repo.
It is one of the games under `D:/Games`; `D:/FlagshipUI` is a separate model
and inference-engine project and must never hold game files.

The live game is <https://jasperfish.com/dino/>, served by GitHub Pages from
the `jasperfishy/jasperfishy.github.io` repo (`main` branch). That repo keeps:

- `public/dino/`: an exact copy of this folder, minus `tests/`, plus its own
  legacy `games/` folder (old links that its root `public/sw.js` still serves).
- `dino/`: the published, release-stamped copy built from `public/dino/`.

## Release steps

1. Commit and push this repo, after `node tests/hub-integration.cjs` passes.
   Three sweeps are cheap and each has caught a real defect, so run them first:
   `node tests/surface-audit.cjs --strict` (a glyph drawn where no layer can
   swap it), `node tests/claim-audit.cjs --strict` (a typed glyph no layer
   claims) and `node tests/dom-text-audit.cjs --strict` (logic deciding from DOM
   text that the object layer has already turned into a photograph; it also
   re-proves the retired defects with `--selftest`).
   When `update-manager.js` or `sw.js` changes, also run
   `node tests/update-panel.cjs` (about three minutes: Chromium leaves a minute
   between being asked for an update and asking the host, so the gate waits it
   out twice rather than pretending the panel is quick).
2. In a clone of `jasperfishy/jasperfishy.github.io` (with `core.autocrlf false`):
   Build from `origin/main` in a fresh worktree
   (`git worktree add -f -B publish-live <path> origin/main`) — the clone's local
   `main` may have no merge base with the remote, so a pull there is not safe.
   - Replace `public/dino/` with this folder, except `tests/`, and keep
     `public/dino/games/`. Skip build droppings too — `__pycache__`, `*.pyc`,
     `node_modules` — because the copy is a directory walk, not a mirror, and
     anything it writes is served to players. A `.pyc` once reached the live
     site at `/dino/tools/__pycache__/`.
   - Convert text files to LF line endings (the website repo stores LF).
3. `npm ci && npm run build:pages`. This stamps every file with a
   `du-<hash>` release and writes `dino/`.
4. The build also rebuilds the landing page. Restore anything outside `dino/`
   and `public/dino/` (`git checkout -- assets fonts index.html src` and
   delete any new `assets/index-*.js`) so a game release does not touch it.
   Then check `git status` for leftovers *inside* `dino/`: the build only
   overwrites files that still exist in `public/dino/`, so anything deleted
   there — or dropped from the folder between releases — survives in `dino/`
   untouched. `git rm -r --cached` and delete those before committing.
5. Test the built copy:
   `DINO_UNIVERSE_ROOT=<clone>/dino node tests/hub-integration.cjs`
6. Commit both `dino/` and `public/dino/`, then push `main`. Pages deploys in
   about a minute. Check `https://jasperfish.com/dino/version.json` shows the
   new revision.

## Rules the website build depends on

- `sw.js` must keep `const VERSION = "...";` with double quotes, and
  `chapters/adventures/sw.js` must keep `const CACHE_NAME = "...";`, so the
  build can stamp them.
- `update-manager.js` registers the service worker. New releases wait until
  the player applies them (`DU_SKIP_WAITING`), and `version.json` is always
  fetched fresh.
- Load assets with relative URLs, so the build can add `?v=<release>`.
- The scripts in `tests/` launch Chrome with `--mute-audio` so test runs are
  quiet. Muting isn't required, so remove the flag if you want to hear the game.

## Artwork, sound and attribution

Every release republishes 113 MB of media to a public URL, so what each file
may be used for has to be written down somewhere. It lives beside the files,
not in a single credits page: a README in the folder that holds the asset, or
a manifest field the build tool writes.

| Library | Provenance recorded | Where |
| --- | --- | --- |
| `assets/audio` | yes — rendered locally | `index.json` declares `"generated": "tools/build-audio.py"`; the score and effects come from the offline model in that script, so nothing is licensed in |
| `assets/rex` | yes | `README.md`: photograph generated with the built-in image tool; `rex-roar.mp3` is SFXMint *Deep Bellow Dinosaur Roar 02*, CC0 1.0, with source and adaptation noted |
| `assets/prehistoric` | yes | `README.md`: generated with OpenAI image generation, 2026-11-12, with each file's generation id |
| `assets/cinema/voice` | **partly** | 12 narration MP3s rendered by `tools/build-intro-audio.py` through `edge-tts` (Microsoft neural voices, e.g. `en-US-AndrewMultilingualNeural`, named in `index.json`) — see the open question below |
| `assets/cinema` | **not recorded** | image sizes match the documented generations (1536×1024, 1792×1024) |
| `assets/objects` | **not recorded** | 96 files, all 256×256 RGBA |
| `assets/props` | **not recorded** | sizes match the documented generations |
| `assets/environments` | **not recorded** | 17 files |
| `assets/vehicles` | **not recorded** | 6 files at 1774×887 — the same size as the documented `rex-photoreal.png` |

Two rules follow from this, and neither depends on the gaps being closed:

- A new asset arrives with its provenance in the same commit. The format of
  `assets/prehistoric/README.md` is the template: what made it, when, from
  which source, and what was changed afterwards. Third-party files need the
  licence name and a link; anything generated needs the tool and date.
- `assets/audio/index.json` is written by `tools/build-audio.py`, so edit the
  script rather than the manifest.

### Open question before the next publish

`edge-tts` reaches Microsoft's online neural-voice service, and Microsoft's
services terms govern what may be done with the audio it returns. The 12
narration files are the only audio on the site that is not made locally, and
they are the only ones whose right to be redistributed has not been established.
Either confirm that the recorded narration is a permitted use, or re-render
`assets/cinema/voice` with a voice whose licence allows it. A re-render is not
a blocking change: `fx/du-intro.js` treats narration as an enhancement, so a
file that will not play is caught at line 203 and the captions carry on with
the beat's own timing.

Unrecorded folders are a documentation gap, not evidence of a problem;
`assets/rex` and `assets/prehistoric` set the pattern for closing them.
