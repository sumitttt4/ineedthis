"""
Original 20-second launch track for INeedThis. 120 BPM, A minor -> C major.
Everything is synthesised here, so there's no licensing to worry about.

Bars are 2 s long, so the visual cuts (every 2 s) land on the downbeat.
  bars 1-2  (0-4 s)   pad + plucked arpeggio, filtered, riser into the drop
  bars 3-8  (4-16 s)  drop: kick, bass, hats, claps from bar 5, sidechained pad
  bar 9     (16-18 s) half-time, kick on 1 and 3
  bar 10    (18-20 s) impact, final C major chord rings out
"""
import sys
import wave

import numpy as np

SR = 44100
BPM = 120
BEAT = 60 / BPM
BAR = BEAT * 4
LENGTH = 20.0
N = int(SR * LENGTH)
rng = np.random.default_rng(7)


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def env_adsr(n, a, d, s, r, sustain_len):
    """Attack/decay/sustain then release, in seconds; sustain_len is time before release."""
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-4), 1.0)
    e = np.where((t >= a) & (t < a + d), 1 - (1 - s) * (t - a) / max(d, 1e-4), e)
    e = np.where((t >= a + d) & (t < sustain_len), s, e)
    rel = t >= sustain_len
    e = np.where(rel, s * np.exp(-(t - sustain_len) / max(r, 1e-4) * 4), e)
    return e


def additive(freq, n, harmonics, tilt, bright, detune_cents=0.0, phase=0.0):
    t = np.arange(n) / SR
    f = freq * 2 ** (detune_cents / 1200)
    out = np.zeros(n)
    for k in range(1, harmonics + 1):
        if f * k > SR / 2 - 1000:
            break
        out += np.sin(2 * np.pi * f * k * t + phase * k) * (1 / k**tilt) * np.exp(-k / bright)
    return out


def add(buf, start_s, sig):
    i = int(start_s * SR)
    j = min(N, i + len(sig))
    if i < N:
        buf[i:j] += sig[: j - i]


# Chord per bar (MIDI notes), bass root per bar.
CHORDS = [
    [57, 60, 64, 67],  # Am7
    [53, 57, 60, 64],  # Fmaj7
    [48, 55, 60, 62, 64],  # Cadd9
    [55, 59, 62, 67],  # G
] * 2 + [
    [53, 57, 60, 64, 69],  # Fmaj7 (wide)
    [48, 55, 60, 64, 67, 72],  # C major, final
]
ROOTS = [45, 41, 36, 43] * 2 + [41, 36]

L = np.zeros(N)
R = np.zeros(N)
sendL = np.zeros(N)
sendR = np.zeros(N)


def brightness(bar):
    # Filtered intro, opens up at the drop, a little softer in the outro.
    return 3.0 if bar < 1 else 4.5 if bar < 2 else 9.0 if bar < 8 else 7.0


# ---- Pad ------------------------------------------------------------------
for bar, chord in enumerate(CHORDS):
    start = bar * BAR
    hold = BAR if bar < 9 else LENGTH - start
    n = int((hold + 0.8) * SR)
    e = env_adsr(n, 0.35, 0.4, 0.85, 0.8, hold)
    for note in chord:
        f = mtof(note)
        l = additive(f, n, 16, 1.25, brightness(bar), -7, 0.3)
        r = additive(f, n, 16, 1.25, brightness(bar), +7, 1.1)
        g = 0.055 / len(chord) * 4
        add(L, start, l * e * g)
        add(R, start, r * e * g)
        add(sendL, start, l * e * g * 0.8)
        add(sendR, start, r * e * g * 0.8)

# ---- Plucked arpeggio (8ths, ping-pong) ------------------------------------
PATTERN = [0, 1, 2, 3, 2, 1, 2, 3]
for bar, chord in enumerate(CHORDS[:9]):
    tones = sorted(chord)[:4]
    for step in range(8):
        t0 = bar * BAR + step * BEAT / 2
        note = tones[PATTERN[step] % len(tones)] + 12
        n = int(0.6 * SR)
        tt = np.arange(n) / SR
        e = np.exp(-tt / 0.16) * np.minimum(1, tt / 0.003)
        sig = additive(mtof(note), n, 8, 2.0, 3.5) * e
        vel = 0.05 if bar < 2 else 0.065
        pan = 0.3 if step % 2 == 0 else 0.7
        add(L, t0, sig * vel * (1 - pan) * 2)
        add(R, t0, sig * vel * pan * 2)
        add(sendL, t0, sig * vel * 0.9)
        add(sendR, t0, sig * vel * 0.9)

# ---- Drums -----------------------------------------------------------------
def kick(gain=1.0):
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    f = 45 + 95 * np.exp(-t / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t / 0.18)
    click = rng.standard_normal(n) * np.exp(-t / 0.002) * 0.15
    return (body + click) * 0.55 * gain


def hat(gain=1.0):
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    x = x - np.convolve(x, np.ones(6) / 6, mode="same")  # crude high-pass
    return x * np.exp(-t / 0.012) * 0.045 * gain


def clap(gain=1.0):
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    x = x - np.convolve(x, np.ones(3) / 3, mode="same")
    e = np.exp(-t / 0.06) * (1 + 0.6 * (np.sin(2 * np.pi * 90 * t) > 0) * (t < 0.025))
    return x * e * 0.05 * gain


kick_times = []
for bar in range(2, 8):
    for b in range(4):
        kick_times.append(bar * BAR + b * BEAT)
kick_times += [8 * BAR, 8 * BAR + 2 * BEAT]
for kt in kick_times:
    k = kick(0.8 if kt >= 8 * BAR else 1.0)
    add(L, kt, k)
    add(R, kt, k)
for bar in range(2, 8):
    for b in range(4):
        h = hat(1.0 if b % 2 else 0.8)
        add(L, bar * BAR + b * BEAT + BEAT / 2, h * 0.9)
        add(R, bar * BAR + b * BEAT + BEAT / 2, h * 1.1)
for bar in range(4, 8):
    for b in (1, 3):
        c = clap()
        add(L, bar * BAR + b * BEAT, c)
        add(R, bar * BAR + b * BEAT, c)
        add(sendL, bar * BAR + b * BEAT, c * 0.5)
        add(sendR, bar * BAR + b * BEAT, c * 0.5)

# ---- Bass (8ths, from the drop) --------------------------------------------
for bar in range(2, 9):
    root = ROOTS[bar]
    steps = 8 if bar < 8 else 2
    for s in range(steps):
        t0 = bar * BAR + s * (BAR / steps)
        n = int((BAR / steps) * SR)
        tt = np.arange(n) / SR
        e = np.minimum(1, tt / 0.01) * np.exp(-tt / 0.5)
        f = mtof(root)
        sig = (np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(2 * np.pi * 2 * f * tt)) * e * 0.16
        add(L, t0, sig)
        add(R, t0, sig)

# ---- Riser into the drop, impacts --------------------------------------------
n = int(1.6 * SR)
tt = np.arange(n) / SR
noise = rng.standard_normal(n)
sweep = np.zeros(n)
acc = 0.0
for i in range(n):  # one-pole low-pass whose cutoff rises
    a = 0.02 + 0.5 * (tt[i] / 1.6) ** 2
    acc += a * (noise[i] - acc)
    sweep[i] = acc
riser = sweep * (tt / 1.6) ** 2 * 0.16
add(L, 2 * BAR - 1.6, riser)
add(R, 2 * BAR - 1.6, riser)
add(sendL, 2 * BAR - 1.6, riser)
add(sendR, 2 * BAR - 1.6, riser)


def impact(gain):
    n = int(1.8 * SR)
    t = np.arange(n) / SR
    f = 32 + 60 * np.exp(-t / 0.08)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.7)
    return body * gain


for at, g in ((2 * BAR, 0.45), (9 * BAR, 0.55)):
    im = impact(g)
    add(L, at, im)
    add(R, at, im)

# ---- Sidechain: duck pad/arp/bass a little after each kick --------------------
duck = np.ones(N)
for kt in kick_times:
    i = int(kt * SR)
    n = int(0.28 * SR)
    j = min(N, i + n)
    tt = np.arange(j - i) / SR
    duck[i:j] = np.minimum(duck[i:j], 1 - 0.45 * np.exp(-tt / 0.09))
# Kicks themselves shouldn't be ducked: approximate by ducking the send and a share of the dry mix.
L *= 0.55 + 0.45 * duck
R *= 0.55 + 0.45 * duck

# ---- Reverb (convolution with decaying noise) ---------------------------------
ir_n = int(1.8 * SR)
ir_t = np.arange(ir_n) / SR
irL = rng.standard_normal(ir_n) * np.exp(-ir_t / 0.42)
irR = rng.standard_normal(ir_n) * np.exp(-ir_t / 0.42)
irL[: int(0.012 * SR)] = 0  # pre-delay
irR[: int(0.017 * SR)] = 0


def fftconv(x, h):
    size = 1 << int(np.ceil(np.log2(len(x) + len(h))))
    y = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(h, size), size)
    return y[: len(x)]


wetL = fftconv(sendL * duck, irL)
wetR = fftconv(sendR * duck, irR)
wet_gain = 0.22 / max(np.max(np.abs(wetL)), np.max(np.abs(wetR)), 1e-9)
L += wetL * wet_gain * 0.6
R += wetR * wet_gain * 0.6

# ---- Master ----------------------------------------------------------------------
mix = np.stack([L, R])
mix = np.tanh(mix * 1.6) / np.tanh(1.6)
fade = int(1.4 * SR)
mix[:, -fade:] *= np.linspace(1, 0, fade) ** 1.5
mix[:, : int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))
mix /= np.max(np.abs(mix)) / 0.89

out = sys.argv[1] if len(sys.argv) > 1 else "music.wav"
pcm = (mix.T * 32767).astype(np.int16)
with wave.open(out, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print("wrote", out, f"{LENGTH}s")
