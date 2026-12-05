"""Soundtrack for the PetroNova promo: music edit on the bar grid, synthesised SFX,
voice-over placement, ducking and loudness. Usage: python3 audio.py <work dir> <out.wav>"""
import sys, json, subprocess, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy import signal

W, OUT = sys.argv[1], sys.argv[2]
SR = 48000
rng = np.random.default_rng(7)
T = json.load(open(f'{W}/vo/timing.json'))

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)

def db(x): return 10 ** (x / 20)
S = lambda t: int(round(t * SR))

# ---------------- music edit: intro + build (0-41.2), then the finale from 185.2 ----------------
mus = load(f'{W}/music/discovery.mp3')
cutA, cutB, endB, xf = 41.2 - .03, 185.2 - .03, 231.6, .025
a, b = mus[:S(cutA + xf / 2)], mus[S(cutB - xf / 2):S(endB)]
n = S(xf)
fade = np.sin(np.linspace(0, np.pi / 2, n))[:, None]
music = np.concatenate([a[:-n], a[-n:] * fade[::-1] + b[:n] * fade, b[n:]])
L = len(music)
music[-S(2.0):] *= np.linspace(1, 0, S(2.0))[:, None] ** 1.5
dur = L / SR

# ---------------- voice-over ----------------
VO_AT = {'vo1': 2.2, 'vo2': 9.7, 'vo3': 17.5, 'vo4': 25.5, 'vo5': 33.6, 'vo6': 41.8, 'vo7': 49.6, 'vo8': 57.4, 'vo9': 66.0}
vo = np.zeros((L, 2))
hp = signal.butter(2, 90, 'hp', fs=SR, output='sos')
pres = signal.butter(2, [2500, 6000], 'bp', fs=SR, output='sos')
for k, t in VO_AT.items():
    v = load(f'{W}/vo/af_heart_{k}.wav')[:, 0]
    v = signal.sosfilt(hp, v)
    v = v + .25 * signal.sosfilt(pres, v)          # a touch of presence
    # gentle compression: soft-knee on a smoothed envelope
    env = np.sqrt(signal.sosfilt(signal.butter(1, 12, fs=SR, output='sos'), v ** 2) + 1e-9)
    g = np.minimum(1, (env / .12) ** -.35)
    v = v * g
    i = S(t); vo[i:i + len(v)] += np.stack([v, v], 1)[:L - i]
# small room so the voice sits in the mix
ir_t = np.arange(S(.35)) / SR
ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / .07)
for c in range(2):
    vo[:, c] = vo[:, c] + .06 * signal.fftconvolve(vo[:, c], ir * (1 if c else -1) / np.abs(ir).sum() * 30)[:L]
meter = pyln.Meter(SR)
vo *= db(-16 - meter.integrated_loudness(vo[np.abs(vo).sum(1) > 1e-4]))

# ---------------- SFX ----------------
sfx = np.zeros((L, 2))
def put(x, t, gain=0.0, pan=0.0):
    x = x if x.ndim == 2 else np.stack([x * (1 - max(0, pan)), x * (1 + min(0, pan))], 1)
    i = S(t); j = min(L, i + len(x))
    if i < 0: x, i = x[-i:], 0
    sfx[i:j] += x[:j - i] * db(gain)
def noise(d): return rng.standard_normal(S(d))
def whoosh(d=1.0, peak=.55, lo=300, hi=6000):
    x = noise(d); n_ = len(x); t = np.arange(n_) / SR
    f = lo * (hi / lo) ** np.clip(t / (d * peak), 0, 1)       # cutoff sweeps up to the cut
    y = np.zeros(n_); zi = np.zeros((1, 2)); blk = 256
    for s in range(0, n_, blk):
        sos = signal.butter(2, min(f[s], SR / 2.2), 'lp', fs=SR, output='sos')
        y[s:s + blk], zi = signal.sosfilt(sos, x[s:s + blk], zi=zi)
    env = np.where(t < d * peak, (t / (d * peak)) ** 2.2, np.exp(-(t - d * peak) / (d * .18)))
    y = y * env; y /= np.abs(y).max() + 1e-9
    pan = np.linspace(-.7, .7, n_)
    return np.stack([y * (1 - np.clip(pan, 0, 1)), y * (1 + np.clip(pan, -1, 0))], 1)
def boom(d=2.4, f0=58, f1=32):
    t = np.arange(S(d)) / SR
    ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / .25)) / SR
    y = np.sin(ph) * np.exp(-t / .6)
    y += .5 * signal.sosfilt(signal.butter(2, 900, 'lp', fs=SR, output='sos'), noise(d)) * np.exp(-t / .08)
    return y / np.abs(y).max()
def riser(d=4.0):
    t = np.arange(S(d)) / SR; u = t / d
    sweep = np.sin(2 * np.pi * np.cumsum(180 * (7 ** u)) / SR) * .35
    sweep2 = np.sin(2 * np.pi * np.cumsum(181.5 * (7 ** u) * 1.5) / SR) * .2
    nz = signal.sosfilt(signal.butter(2, [1500, 9000], 'bp', fs=SR, output='sos'), noise(d)) * .6
    y = (sweep + sweep2 + nz) * u ** 2.6
    return y / np.abs(y).max()
def spark(d=1.6):
    t = np.arange(S(d)) / SR
    cr = np.zeros(len(t))
    for _ in range(70):                                       # crackles
        i = int(rng.uniform(0, .9) * SR); w = int(rng.uniform(.0008, .003) * SR)
        cr[i:i + w] += rng.standard_normal(w) * rng.uniform(.3, 1) * np.exp(-i / SR / .5)
    fl = signal.sosfilt(signal.butter(2, [400, 3000], 'bp', fs=SR, output='sos'), noise(d)) * np.exp(-((t - .35) / .3) ** 2) * .8
    y = cr + fl
    return y / np.abs(y).max()
def shimmer(d=4.0):
    t = np.arange(S(d)) / SR; y = np.zeros(len(t))
    for f in [1760, 2217, 2637, 3520, 4434]:
        y += np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t / 1.4) * (1 - np.exp(-t / .05)) * rng.uniform(.4, 1)
    return y / np.abs(y).max()

put(spark(), 1.05, -13)
for c in [9.2, 17.2, 25.2, 33.2, 49.2, 57.2]:
    put(whoosh(1.1, .6), c - .66, -21)
put(riser(4.0), 37.2, -15)
put(boom(), 41.2, -6)
put(whoosh(1.4, .5, 200, 9000), 41.2 - .7, -15)
put(boom(2.8, 50, 28), 65.2, -8)
put(shimmer(4.5), 65.25, -24)
put(whoosh(1.2, .6), 65.2 - .72, -19)
put(shimmer(5.0), 73.2, -27)

# ---------------- ducking: music dips under the voice ----------------
e = np.abs(vo).max(1)
sm = signal.sosfilt(signal.butter(1, 6, fs=SR, output='sos'), (e > .01).astype(float))
sm = np.clip(sm * 1.6, 0, 1)
# open quickly, release slowly
rel = np.zeros_like(sm); r = 0.0; kr = np.exp(-1 / (.45 * SR))
for i, v in enumerate(sm):
    r = v if v > r else r * kr + v * (1 - kr); rel[i] = r
music_gain = db(-3) * db(-9.5 * rel)[:, None]
mix = music * music_gain + vo + sfx

# ---------------- loudness: -14 LUFS, ceiling -1 dBTP (simple look-ahead limiter) ----------------
mix *= db(-14 - meter.integrated_loudness(mix))
from scipy.ndimage import minimum_filter1d
peak = np.abs(mix).max(1)
need = np.minimum(1, db(-1.2) / np.maximum(peak, 1e-9))
need = minimum_filter1d(need, S(.006))                     # 6 ms look-ahead window
g = signal.sosfiltfilt(signal.butter(1, 25, fs=SR, output='sos'), need)
mix *= np.minimum(g, need)[:, None]
sf.write(OUT, mix.astype(np.float32), SR, subtype='FLOAT')
print('duration %.2fs  loudness %.1f LUFS  peak %.2f dBFS' % (dur, meter.integrated_loudness(mix), 20 * np.log10(np.abs(mix).max())))
json.dump({'duration': dur, 'vo': VO_AT}, open(f'{W}/audio_meta.json', 'w'))
