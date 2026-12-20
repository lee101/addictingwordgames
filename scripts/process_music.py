import hashlib
import json
import os
import re
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'music_src')
OUT = os.path.join(HERE, '..', 'static', 'audio')
SR = 44100
XF = 2.0
STING = ('victory', 'defeat')
NAMES = {'calm': 'Drift', 'upbeat': 'Bounce', 'tense': 'Countdown', 'lofi': 'Late Study', 'night': 'After Hours', 'focus': 'Marimba Maze',
         'victory': 'Vault Open', 'defeat': 'Soft Landing'}
CAP = {'ogg': 400 * 1024, 'mp3': 520 * 1024}


def run(*a):
    return subprocess.run(a, check=True, capture_output=True)


def pcm(path):
    raw = run('ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-').stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)


def write_wav(path, x):
    run_in = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', path], stdin=subprocess.PIPE)
    run_in.communicate(x.astype(np.float32).tobytes())
    assert run_in.returncode == 0


def loudness(path):
    r = subprocess.run(['ffmpeg', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    tail = r[r.rfind('Summary:'):]
    g = lambda k: float(re.search(k + r':\s+(-?[\d.]+)', tail).group(1))
    return dict(lufs=g('I'), lra=g('LRA'), true_peak_dbtp=g('Peak'))


def trim_silence(x, thr=0.003):
    a = np.abs(x).max(axis=1)
    idx = np.where(a > thr)[0]
    return x[idx[0]:idx[-1] + 1] if len(idx) else x


def make_loop(x):
    n = int(XF * SR)
    head, tail, mid = x[:n], x[-n:], x[n:-n]
    t = np.linspace(0, 1, n)[:, None]
    blend = tail * np.cos(t * np.pi / 2) + head * np.sin(t * np.pi / 2)
    return np.concatenate([mid, blend])


def seam_delta(x):
    k = int(0.02 * SR)
    a = x[-k:].mean(axis=0)
    b = x[:k].mean(axis=0)
    step = np.abs(np.diff(x[:2 * k], axis=0)).mean()
    return float(np.abs(a - b).mean() / (step + 1e-9))


def encode(wav, base):
    out = {}
    for ext, args in (('ogg', ['-c:a', 'libopus', '-b:a', '40k', '-vbr', 'on', '-application', 'audio']),
                      ('mp3', ['-c:a', 'libmp3lame', '-b:a', '64k', '-ac', '2'])):
        p = f'{base}.{ext}'
        run('ffmpeg', '-v', 'error', '-y', '-i', wav, *args, p)
        sz = os.path.getsize(p)
        assert sz <= CAP[ext], f'{p} {sz} over cap'
        out[ext] = dict(file=os.path.basename(p), bytes=sz, sha256=hashlib.sha256(open(p, 'rb').read()).hexdigest())
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(os.path.join(SRC, 'spec'), exist_ok=True)
    tracks = []
    for f in sorted(os.listdir(SRC)):
        if not f.endswith('.json'):
            continue
        meta = json.load(open(os.path.join(SRC, f)))
        tid = meta['id']
        flac = os.path.join(SRC, tid + '.flac')
        if not os.path.exists(flac):
            continue
        sting = tid in STING
        x = trim_silence(pcm(flac))
        tmp = os.path.join(SRC, tid + '.pre.wav')
        write_wav(tmp, x)
        norm = os.path.join(SRC, tid + '.norm.wav')
        run('ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', f'loudnorm=I={-14 if sting else -17}:TP=-1.5:LRA=9', '-ar', str(SR), norm)
        y = pcm(norm).copy()
        if sting:
            y = y[:int(9 * SR)]
            n = int(0.8 * SR)
            y[-n:] *= np.linspace(1, 0, n)[:, None]
            seam = None
        else:
            y = make_loop(y)
            seam = seam_delta(y)
        fin = os.path.join(SRC, tid + '.final.wav')
        write_wav(fin, y)
        enc = encode(fin, os.path.join(OUT, 'awg-' + tid))
        ld = loudness(fin)
        run('ffmpeg', '-v', 'error', '-y', '-i', fin, '-lavfi', 'showspectrumpic=s=900x300:legend=0', os.path.join(SRC, 'spec', tid + '.png'))
        for t in (tmp, norm, fin):
            os.remove(t)
        tracks.append(dict(id=tid, title=NAMES[tid], role='sting' if sting else 'loop', prompt=meta['style'], lyrics=meta['lyrics'], seed=meta['seed'],
                           model=meta['model'], vae=meta['vae'], ode_steps=meta['ode_steps'], cot=meta['cot'], quantization=meta['quantization'],
                           max_semantic_tokens=meta['tokens'], source_seconds=meta['seconds'], truncated=meta['truncated'],
                           generation_seconds=meta['gen_s'], runtime=meta['runtime'], loop_seconds=round(len(y) / SR, 2), crossfade_seconds=None if sting else XF,
                           seam_step_ratio=seam, loudness=ld, files=enc))
        print(tid, len(y) / SR, ld, enc['ogg']['bytes'], enc['mp3']['bytes'], flush=True)
    man = dict(generated='2026-11-10', generator='scripts/gen_music.py + scripts/process_music.py', local_only=True, runpod_used=False,
               license_note='YuE2 weights used under the project owner permission recorded in omniserve-native/performance/yue2-music.md',
               post='ffmpeg loudnorm (I=-17 LUFS loops, -14 stings), 2.0 s equal-power crossfade tail-into-head for seamless loops, libopus 40k + libmp3lame 64k',
               provenance='AI generated instrumental music (YuE2), not human composed', tracks=tracks)
    json.dump(man, open(os.path.join(OUT, 'music-manifest.json'), 'w'), indent=1)


main()
