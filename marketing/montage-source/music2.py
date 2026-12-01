"""
Original score for the INeedThis montage (20 s, 120 BPM, D major). numpy only, no samples.

 0.00-1.25  airy pad swells with the sunrise
 1.25-9.00  mallet ostinato (quarters, then eighths), pizzicato bass, strings creep in
 9.00-16.0  16th-note upper ostinato, strings crescendo, bass in eighths; accent on every cut
 16.0       hard stop, only the reverb tail
 16.0-17.75 high, quiet pad under "Every file tool you need."
 17.75-20   warm piano chord + bell under the logo, fade out
"""
import sys
import wave

import numpy as np

SR = 48000
LENGTH = 20.0
N = int(SR * LENGTH)
BEAT = 0.5
BAR = 2.0
STOP = 16.0
rng = np.random.default_rng(11)

CUTS = [1.25, 2.25, 3.25, 3.75, 4.25, 4.75, 5.25, 5.75, 6.25, 6.75, 7.25, 7.75, 8.25, 8.75, 9.0, 9.5, 10.0, 10.5, 10.75, 11.0, 11.5,
        11.75, 12.0, 12.5, 12.75, 13.0, 13.25, 13.5, 13.75, 14.0, 14.25, 14.5, 14.75, 15.0, 15.25, 15.5, 15.75]

# One chord per 2-second bar (MIDI), bass root per bar.
CHORDS = [
    [62, 66, 69, 73, 76],  # Dmaj9
    [62, 66, 69, 74],      # D
    [59, 62, 66, 69],      # Bm7
    [55, 59, 62, 66],      # Gmaj7
    [54, 57, 62, 66],      # D/F#
    [52, 55, 59, 62],      # Em7
    [55, 59, 62, 66],      # Gmaj7
    [57, 61, 64, 69],      # A
]
ROOTS = [38, 38, 35, 31, 30, 28, 31, 33]

mtof = lambda m: 440.0 * 2 ** ((m - 69) / 12)
dry = np.zeros((2, N))
send = np.zeros((2, N))


def place(buf, t0, sig, pan=0.5, gain=1.0):
    i = int(t0 * SR)
    if i >= N:
        return
    j = min(N, i + sig.shape[-1])
    buf[0, i:j] += sig[: j - i] * gain * np.sqrt(1 - pan)
    buf[1, i:j] += sig[: j - i] * gain * np.sqrt(pan)


def mallet(note, dur=0.5, bright=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = mtof(note)
    decay = 0.32 * (440 / f) ** 0.35
    sig = np.sin(2 * np.pi * f * t) * np.exp(-t / decay)
    sig += 0.28 * bright * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t / (decay * 0.3))
    sig += 0.06 * bright * np.sin(2 * np.pi * f * 9.9 * t) * np.exp(-t / (decay * 0.12))
    sig *= np.minimum(1, t / 0.0015)
    return sig


def pluck_bass(note, dur=0.45):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = mtof(note)
    return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) * np.exp(-t / 0.05)) * np.exp(-t / 0.22) * np.minimum(1, t / 0.004)


def strings(notes, dur, gain_curve, bright_curve):
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    for note in notes:
        f = mtof(note)
        for side, cents in ((0, -8), (1, 8)):
            ff = f * 2 ** (cents / 1200)
            v = np.zeros(n)
            for k in range(1, 12):
                if ff * k > 9000:
                    break
                v += np.sin(2 * np.pi * ff * k * t + k * (0.4 + side)) / k * np.exp(-k / (2 + 6 * bright_curve))
            vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t)
            out[side] += v * vib
    return out * gain_curve / len(notes)


def piano(note, dur=3.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = mtof(note)
    sig = np.zeros(n)
    for k, a in enumerate([1, 0.45, 0.22, 0.12, 0.06], start=1):
        fk = f * k * (1 + 0.0004 * k * k)  # slight stretch, like a real string
        sig += a * np.sin(2 * np.pi * fk * t) * np.exp(-t / (2.2 / k ** 0.6))
    return sig * np.minimum(1, t / 0.004)


def bell(note, dur=3.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = mtof(note)
    return (np.sin(2 * np.pi * f * t) * np.exp(-t / 1.4) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.6)
            + 0.2 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.25)) * np.minimum(1, t / 0.002)


def airy_pad(notes, t0, dur, gain):
    n = int(dur * SR)
    t = np.arange(n) / SR
    e = np.minimum(1, t / (dur * 0.45)) * np.minimum(1, (dur - t) / 0.4)
    for note in notes:
        for side, c in ((0.2, -6), (0.8, 6)):
            f = mtof(note) * 2 ** (c / 1200)
            sig = (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)) * e
            place(dry, t0, sig, side, gain / len(notes))
            place(send, t0, sig, side, gain / len(notes) * 1.4)


# ---- opening swell -------------------------------------------------------------
airy_pad([74, 78, 81, 86], 0.0, 1.6, 0.06)

# ---- mallet ostinato ------------------------------------------------------------------
for bar in range(8):
    chord = CHORDS[bar]
    tones = sorted(set(chord))
    for step in range(16):
        t0 = bar * BAR + step * BEAT / 4
        if t0 < 1.25 or t0 >= STOP:
            continue
        # density grows: quarters, then eighths from 3.25 s, 16ths on top from 9 s
        if t0 < 3.25 and step % 4:
            continue
        if t0 < 9.0 and step % 2:
            continue
        lane = step % 4
        note = tones[[0, 2, 1, 3][lane] % len(tones)] + 12
        crescendo = 0.32 + 0.68 * np.clip((t0 - 1.25) / (STOP - 1.25), 0, 1)
        g = 0.16 * crescendo * (1.0 if step % 2 == 0 else 0.7)
        pan = 0.35 + 0.3 * ((step // 2) % 2)
        s = mallet(note, 0.6, bright=0.8 + 0.4 * crescendo)
        place(dry, t0, s, pan, g)
        place(send, t0, s, pan, g * 0.6)
        if t0 >= 9.0 and step % 2:  # upper 16ths, an octave higher
            s2 = mallet(tones[(lane + 2) % len(tones)] + 24, 0.3, 1.2)
            place(dry, t0, s2, 1 - pan, g * 0.55)
            place(send, t0, s2, 1 - pan, g * 0.4)

# ---- pizzicato bass --------------------------------------------------------------------
for bar in range(8):
    for step in range(8):
        t0 = bar * BAR + step * BEAT / 2
        if t0 < 1.25 or t0 >= STOP:
            continue
        if t0 < 9.0 and step not in (0, 4):
            continue
        k = np.clip((t0 - 1.25) / (STOP - 1.25), 0, 1)
        place(dry, t0, pluck_bass(ROOTS[bar] + (12 if step % 4 == 2 else 0)), 0.5, 0.22 * (0.4 + 0.6 * k))

# ---- strings: creep in at 5 s, crescendo to the stop ------------------------------------
for bar in range(2, 8):
    t0 = bar * BAR
    dur = BAR + (0.3 if bar < 7 else 0.0)
    n = int(dur * SR)
    tt = t0 + np.arange(n) / SR
    level = np.clip((tt - 4.5) / (STOP - 4.5), 0, 1) ** 1.6
    st = strings([x - 12 for x in CHORDS[bar][:3]] + [CHORDS[bar][0]], dur, 0.16 * level, level)
    st *= np.minimum(1, np.arange(n) / (0.05 * SR))
    i = int(t0 * SR)
    j = min(N, i + n, int(STOP * SR))
    dry[:, i:j] += st[:, : j - i]
    send[:, i:j] += st[:, : j - i] * 0.8

# ---- accents on every cut ----------------------------------------------------------------
for c in CUTS:
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    thump = np.sin(2 * np.pi * (60 + 40 * np.exp(-t / 0.02)) * t) * np.exp(-t / 0.09)
    k = np.clip((c - 1.25) / (STOP - 1.25), 0, 1)
    place(dry, c, thump, 0.5, 0.05 + 0.22 * k ** 1.5)

# ---- hard stop: nothing dry after 16 s (the reverb carries a short tail) ---------------------
stop_i = int(STOP * SR)
ramp = int(0.008 * SR)
for buf in (dry, send):
    buf[:, stop_i - ramp: stop_i] *= np.linspace(1, 0, ramp)
    buf[:, stop_i:] = 0

# ---- sky line and logo ---------------------------------------------------------------------
airy_pad([81, 86, 90], 16.05, 1.9, 0.07)
LOGO_T = 17.75
for note, g in ((50, 0.5), (57, 0.42), (64, 0.34), (66, 0.32), (69, 0.3), (73, 0.24)):
    p = piano(note, 2.4)
    place(dry, LOGO_T, p, 0.3 + 0.4 * (note % 2), 0.16 * g)
    place(send, LOGO_T, p, 0.5, 0.12 * g)
b = bell(86, 2.3)
place(dry, LOGO_T + 0.02, b, 0.6, 0.05)
place(send, LOGO_T + 0.02, b, 0.5, 0.06)

# ---- reverb (stereo decaying-noise convolution) ------------------------------------------------
ir_n = int(2.2 * SR)
ir_t = np.arange(ir_n) / SR
irs = [rng.standard_normal(ir_n) * np.exp(-ir_t / 0.55) for _ in range(2)]
for ir, pre in zip(irs, (0.014, 0.019)):
    ir[: int(pre * SR)] = 0


def fftconv(x, h):
    size = 1 << int(np.ceil(np.log2(len(x) + len(h))))
    return np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(h, size), size)[: len(x)]


wet = np.stack([fftconv(send[0], irs[0]), fftconv(send[1], irs[1])])
wet *= 0.28 / max(np.abs(wet).max(), 1e-9)
mix = dry + wet * 0.9

# ---- master -------------------------------------------------------------------------------------
mix = np.tanh(mix * 1.3) / np.tanh(1.3)
fade_from = int(19.0 * SR)
mix[:, fade_from:] *= np.linspace(1, 0, N - fade_from) ** 1.4
mix /= np.abs(mix).max() / 0.9
out = sys.argv[1] if len(sys.argv) > 1 else "score.wav"
with wave.open(out, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix.T * 32767).astype(np.int16).tobytes())
print("wrote", out)
