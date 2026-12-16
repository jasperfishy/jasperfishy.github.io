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

Raptor Valley is the online-only Godot world linked from `chapters.js`. Its
Web export is served from the Cloudflare R2 custom domain
`https://raptor-valley.jasperfish.com/`, because its current `index.pck` is
about 190 MB and cannot be committed as a regular Git file. Keep the R2 host
and the origin checks in `hub.js` and `D:/RaptorValley/HubBridge.gd` aligned.
Upload new Web exports with `D:/RaptorValley/deploy/Publish-WebExport.ps1`;
do not copy the `.pck` file into this Pages repository.

Two rulesets in the `jasperfish.com` zone (`b78fc767e9fcc3dab3dea1d5138ea319`)
hold that domain up, and neither is visible from any repository:

- Cache rule `Raptor Valley web export cache`
  (ruleset `1131e69490274b028b4b4a2fedbf3855`) caches every `/index.*` asset
  except `index.html` for 30 days at the edge and 24 hours in the browser,
  because R2 uploads carry no `Cache-Control` of their own. The publish script
  purges those URLs after each upload, so a new export still reaches players.
- Single redirect `raptor-valley-root-to-index` (ruleset
  `4d7237b8c42f42cca0b6d1489016ce68`) sends the bare subdomain to
  `/index.html`. R2 resolves URL paths to object keys and has no index
  document, so without it `https://raptor-valley.jasperfish.com/` answers 404.

Inspect them with `cf rulesets account-rulesets list -z <zone-id>` and
`cf rulesets account-rulesets get <ruleset-id> -z <zone-id>`.

## Running the tests

`node tests/run-all.cjs --list` prints the inventory: 30 test files, which four are the
always-on gate, which one is conditional, and which 25 are diagnostics run by hand.
`node tests/run-all.cjs` runs the four gates. `--tier=all` runs every test including the
slow playthroughs, `--only=<name>` runs named files, and `--timeout=<seconds>` overrides
the per-test bound. `tests/` is excluded from the published copy (see above), so none of
this is ever served to players.

This runner exists because the 25 diagnostics were run by **nothing**. There is no
`package.json` in this repo and no CI, so no process enumerated `tests/`; every reference
between test files is a comment. The repo already tracks `tests/last-run.txt`, a snapshot of
one `hub-integration` pass, so it has the habit of recording a gate result - but nothing
recorded the diagnostics, and `park-playthrough.cjs` had no recorded run anywhere. On 2026-12-14
its first recorded run found a renderer crash in the `feed` activity that no gate would ever
have surfaced. A test nobody runs is a claim of coverage that is never checked.

`run-all.cjs` excludes itself from its own inventory - it runs tests, it is not one - and
reports a test that cannot start, a test that times out, and a test that exits nonzero as
three different outcomes. None of them reads as a pass.

## Release steps

1. Commit and push this repo, after `node tests/run-all.cjs` passes. It runs the
   four gates in the mode this release requires, and that matters: the three sweeps
   below must carry `--strict`, because without it each prints its findings and
   exits 0 — a gate that cannot go red. Hand-running them is the version that
   misleads. Each sweep is cheap and each has caught a real defect:
   `surface-audit.cjs` (a glyph drawn where no layer can swap it),
   `claim-audit.cjs` (a typed glyph no layer claims) and `dom-text-audit.cjs`
   (logic deciding from DOM text that the object layer has already turned into a
   photograph; it also re-proves the retired defects with `--selftest`).
   When `update-manager.js` or `sw.js` changes, also run
   `node tests/run-all.cjs --only=update-panel` (about three minutes: Chromium
   leaves a minute between being asked for an update and asking the host, so the
   gate waits it out twice rather than pretending the panel is quick).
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

## When the deploy itself fails

`actions/deploy-pages@v4` can create the deployment and then report only
`Deployment failed, try again later.` with no reason. A successful deploy of
this site sits in `in_progress` for about a minute; a refused one dies in about
30 seconds. Four refusals in a row on 2026-12-13, on a commit whose artifact was
2.3 kB different from the one that deployed 90 minutes earlier, means the fault
was GitHub's, not the release's. Two traps turn that fault into a worse one:

- **Never `gh run rerun --failed` a Pages deploy.** Re-running the job re-uploads
  the artifact, and `deploy-pages` then aborts on `Multiple artifacts named
  "github-pages"` — the original failure becomes unrecoverable, so the run can
  never go green. Always start a fresh run on the same commit:
  `gh workflow run static-pages.yml --repo jasperfishy/jasperfishy.github.io --ref main`.
- **`concurrency.cancel-in-progress: true` on the `pages` group.** Pushing while a
  deploy is running cancels it, and a cancelled deploy also records a failure.
  Do not push `main` — including a workflow edit — to "check" on a stuck deploy;
  wait for it to finish, then dispatch a fresh run.

A refusal leaves `main` correct and the old release serving. Nothing about the
commit needs re-doing, and the site is not broken by retrying. If GitHub keeps
refusing, the game can be played from the same code on this machine with
`node D:/Jasperfish/WORK/scripts/serve-dino-local.cjs`; progress is stored per
website address, so that is a separate save, not the child's real progress.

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
