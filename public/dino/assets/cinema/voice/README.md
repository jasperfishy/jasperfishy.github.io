# Cinematic narration (12 MP3 files)

What is recorded and measurable, checked 2026-12-14 without re-rendering anything:

- 12 files, `b01.mp3`–`b12.mp3`, 437,472 bytes total. Every file is `mp3`, 24,000 Hz, mono, 48,000 bit/s, and has no ID3 tags; each contains a `LAME` marker. ffprobe's reported durations match `index.json` exactly.
- `tools/build-intro-audio.py` renders each beat with `edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")` and writes the returned audio bytes directly to `assets/cinema/voice/<beat id>.mp3`. The script's requirements line says: `pip install edge-tts   (Microsoft's neural voices, no key needed)`. It also records the word timestamps in `index.json` and uses `ffprobe` for duration.
- `assets/cinema/script.json` and `voice/index.json` name the two voices and their settings:
  - `narrator` — `en-US-AndrewMultilingualNeural`, rate `-8%`, pitch `-2Hz`: b01, b02, b03, b04, b05, b06, b08, b09, b10, b11.
  - `rex` — `en-US-BrianMultilingualNeural`, rate `-4%`, pitch `+8Hz`: b07, b12.
- `voice/index.json` records each beat's speaker, voice, rate, pitch, duration and word timings (used for captions by `fx/du-intro.js`).
- Git history for the folder starts with the initial master-copy commit `598ad6d` on 2026-11-13 ("Dino Universe: first commit of the master copy (includes edits newer than the Flagship copy)"). The render date is not recorded in the files or manifests; no ID3 date/encoder tag is present beyond the LAME marker.

## Files

| File | Speaker | Voice | Rate / pitch | Duration (s) | Bytes |
| --- | --- | --- | --- | --- | --- |
| `b01.mp3` | narrator | en-US-AndrewMultilingualNeural | -8% / -2Hz | 8.304 | 49,824 |
| `b02.mp3` | narrator | en-US-AndrewMultilingualNeural | -8% / -2Hz | 6.456 | 38,736 |
| `b03.mp3` | narrator | en-US-AndrewMultilingualNeural | -8% / -2Hz | 5.376 | 32,256 |
| `b04.mp3` | narrator | en-US-AndrewMultilingualNeural | -8% / -2Hz | 5.112 | 30,672 |
| `b05.mp3` | narrator | en-US-AndrewMultilingualNeural | -8% / -2Hz | 7.176 | 43,056 |
| `b06.mp3` | narrator | en-US-AndrewMultilingualNeural | -8% / -2Hz | 3.912 | 23,472 |
| `b07.mp3` | rex | en-US-BrianMultilingualNeural | -4% / +8Hz | 5.232 | 31,392 |
| `b08.mp3` | narrator | en-US-AndrewMultilingualNeural | -8% / -2Hz | 8.520 | 51,120 |
| `b09.mp3` | narrator | en-US-AndrewMultilingualNeural | -8% / -2Hz | 3.264 | 19,584 |
| `b10.mp3` | narrator | en-US-AndrewMultilingualNeural | -8% / -2Hz | 5.664 | 33,984 |
| `b11.mp3` | narrator | en-US-AndrewMultilingualNeural | -8% / -2Hz | 6.792 | 40,752 |
| `b12.mp3` | rex | en-US-BrianMultilingualNeural | -4% / +8Hz | 7.104 | 42,624 |

## Rights status

**Unconfirmed.** `edge-tts` calls Microsoft's online neural-voice service, and Microsoft's services terms govern what may be done with the returned audio. These 12 files are the only audio on the site not made locally, and their right to be redistributed has not been established. `PUBLISHING.md` keeps this as an open question before the next publish: either confirm that the recorded narration is a permitted use, or re-render with a voice whose licence allows redistribution. A re-render was deliberately not performed here. If narration files are later replaced, `fx/du-intro.js` treats a missing/unplayable voice as an enhancement failure and captions still run on beat timing.
