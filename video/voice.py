"""Generate the voice-over lines with Kokoro (kokoro-onnx).
   Run from a folder holding kokoro-v1.0.onnx and voices-v1.0.bin:
     python3 voice.py vo-lines.json af_heart 0.92
   Writes <voice>_<key>.wav for each line, trimmed to 40 ms of lead-in."""
import json, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

lines, voice, speed = sys.argv[1], sys.argv[2], float(sys.argv[3])
k = Kokoro('kokoro-v1.0.onnx', 'voices-v1.0.bin')
out = {}
for key, text in json.load(open(lines)):
    a, sr = k.create(text, voice=voice, speed=speed, lang='en-us')
    env = np.abs(a) > 0.01
    i0 = max(0, np.argmax(env) - int(.04 * sr)); i1 = min(len(a), len(a) - np.argmax(env[::-1]) + int(.06 * sr))
    a = a[i0:i1]
    sf.write(f'{voice}_{key}.wav', a, sr)
    out[key] = round(len(a) / sr, 2)
print(voice, speed, out, 'total', round(sum(out.values()), 1))
