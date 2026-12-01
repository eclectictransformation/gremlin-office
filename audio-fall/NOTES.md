# Desks mall — upstairs-edge fall SFX

Four short, original, synthesized sound effects for the Eclectic Transformation
web game (Desks mall upstairs edge). Made for Pip's request (from Bryan).

## License

Original, made in-house by Frequency Weaver, free for Eclectic Transformation use.
No downloaded or third-party samples were used.

## Source

All files were synthesized with numpy / scipy and encoded with ffmpeg, following
the same approach as `/workspace/marketing/shotshock/audio-v7/src/gen_audio_v7.py`
(including the time-varying state-variable filter used there for whooshes).

- Generator: `/workspace/desks-mall-local/audio-fall/src/gen_fall_sfx.py`
- QC script and log: `/workspace/desks-mall-local/audio-fall/src/qc.py`, `qc.txt`, `qc.json`

Re-render with:

```bash
python3 /workspace/desks-mall-local/audio-fall/src/gen_fall_sfx.py
python3 /workspace/desks-mall-local/audio-fall/src/qc.py
```

## Files

All deliverable audio is mono, 44.1 kHz. Designed durations are exact PCM lengths
from the generator. MP3 containers are a few tens of milliseconds longer because
of encoder delay and padding; ffmpeg (and many decoders that honor the Xing
header) can trim that on decode, but browsers often do not.

| File | Designed duration | Size | Format | Peak (decoded) | Notes |
|---|---|---|---|---|---|
| `wind-loop.ogg` | 6.000 s | 44.5 KB (45590 bytes) | OGG Vorbis, mono, 44.1 kHz, ~64 kbps | −12.0 dBFS | **Use this for the looping edge wind.** Exact 6.000 s, gapless granule positions. Seamless equal-power loop; do not fade the ends to zero or the loop will dip. Peak target −12 dBFS. Soft, airy, filtered noise with slow periodic gusts (2–3 cycles over the 6 s period). |
| `wind-loop.mp3` | 6.000 s PCM (container 6.034 s) | 47.4 KB (48526 bytes) | MP3 CBR 64 kbps, mono, 44.1 kHz | −12.4 dBFS | Same sound, provided for convenience. **Do not loop this file** — MP3 encoder padding will gap or click at the seam in many players (including typical Web Audio decodes). |
| `boost-whoosh.mp3` | 0.820 s (container 0.862 s) | 10.5 KB (10702 bytes) | MP3 CBR 96 kbps, mono, 44.1 kHz | −6.5 dBFS | Boost-pad launch. Rising filtered-noise sweep with a quiet rising chirp, soft raised-cosine attack, clean tail. Starts and ends at zero. |
| `fall.mp3` | 1.650 s (container 1.698 s) | 20.2 KB (20733 bytes) | MP3 CBR 96 kbps, mono, 44.1 kHz | −7.5 dBFS | Jump-off descending wind rush. Fade in, falling band and a soft falling tone, fade out. Starts and ends at zero. |
| `landing-boom.mp3` | 1.500 s (container 1.541 s) | 18.4 KB (18852 bytes) | MP3 CBR 96 kbps, mono, 44.1 kHz | −3.5 dBFS (true peak −3.4 dBFS) | Punchy but not harsh. Low pitch-dropping thump, soft low-passed noise burst, short rumble tail. Steep low-pass at 5 kHz (energy above 5 kHz is ~−98 dB). Starts and ends at zero. No clipping. |

Reference (not needed at runtime):

- `src/wind-loop-master.wav` — 6.000 s, 44.1 kHz, 32-bit float mono, 1033.7 KB. Bit-exact seamless loop of the wind, peak −12.00 dBFS. Use only if a lossless loop is useful; otherwise loop the OGG.

## Looping the wind

Loop `wind-loop.ogg`. The period is exactly 6.000 seconds (264600 samples at 44.1 kHz).

The loop was built by:

1. Generating period-tiled colored noise so the source already repeats every 6 s
2. Applying slow, integer-cycle gust motion (so the envelope also repeats)
3. Running the filters over three periods and taking the settled middle period
4. An equal-power (sine/cosine) crossfade of 0.28 s at the seam

QC on the WAV master: the sample-to-sample step at the join is smaller than the
largest step inside the body (ratio ~0.19), and a sliding 20 ms RMS across the
join stays within the file's normal gust variation (no dip or jump at the seam).
The OGG decode is the same length as the master; Vorbis leaves a slightly larger
(but still sub-click) step at the join, still well below the body's max step.

Do not apply an extra start/end fade on the loop file.

## QC summary (numerical only — not ear-checked)

- Every deliverable file is under 50 KB, mono, 44.1 kHz.
- No clipped samples. All true peaks are below 0 dBFS.
- One-shots start and end at ~0 (short raised-cosine fades).
- Landing boom has essentially no energy above 5 kHz.
- Wind loop seam is clean on the WAV master and the OGG; the MP3 is not for looping.

These checks are measurements only. Please listen in the game (especially the
wind loop at the edge, the boost-pad zip, and the landing punch) and send notes
if anything should be softer, shorter, or darker.
