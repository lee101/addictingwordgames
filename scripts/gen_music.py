import json
import os
import sys
import time
import urllib.request

YUE = '/nvme0n1-disk/code/yue-cog'
BROKER = 'http://127.0.0.1:8791'
OUT = os.path.join(os.path.dirname(__file__), '..', 'music_src')
INSTR = '[Verse]\n(instrumental, no singing)\n[Chorus]\n(instrumental, no singing)'
TRACKS = [
    dict(id='calm', seed=7101, tokens=1500, style='instrumental, no vocals, calm ambient piano, soft pads, slow, gentle, relaxing, loopable, 72 BPM'),
    dict(id='upbeat', seed=7102, tokens=1500, style='instrumental, no vocals, upbeat playful pop, bouncy pizzicato, light drums, cheerful, 120 BPM'),
    dict(id='tense', seed=7103, tokens=1500, style='instrumental, no vocals, tense suspense, ticking percussion, low strings, urgent pulse, 132 BPM'),
    dict(id='lofi', seed=7104, tokens=1500, style='instrumental, no vocals, lofi hip hop, mellow electric piano, vinyl warmth, relaxed drums, 80 BPM'),
    dict(id='night', seed=7105, tokens=1500, style='instrumental, no vocals, dreamy night synth, airy arpeggios, soft bass, spacious, 90 BPM'),
    dict(id='focus', seed=7106, tokens=1500, style='instrumental, no vocals, minimal marimba and plucks, thoughtful puzzle solving, light pulse, 100 BPM'),
    dict(id='victory', seed=7107, tokens=450, style='instrumental, no vocals, short triumphant fanfare, bright brass and bells, celebratory, 110 BPM'),
    dict(id='defeat', seed=7108, tokens=450, style='instrumental, no vocals, short gentle sad resolve, soft strings and piano, descending, 70 BPM'),
]


def post(path, body):
    r = urllib.request.Request(BROKER + path, json.dumps(body).encode(), {'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(r, timeout=120))


def lease():
    for mb, quant in ((19000, 'none'), (11000, 'fp8')):
        for _ in range(int(os.environ.get('TRIES', '40'))):
            g = post('/v1/gpu/lease', dict(owner='awg-music', mb=mb, min_mb=mb, tier='background', wait_ms=60000, ttl_s=3300, pid=os.getpid()))
            print('lease', mb, g, flush=True)
            if g.get('granted'):
                return g, quant
            if quant == 'none' and _ >= 9:
                break
    raise SystemExit('no lease')


def main():
    sys.path.insert(0, YUE)
    g, quant = lease()
    import torch
    from yue2 import YuE2Pipeline
    from yue2.protocol import GenerationConfig
    free, _ = torch.cuda.mem_get_info()
    budget = max(4.0, min(free / 2**30 - 1.5, 18.0))
    t0 = time.time()
    pipe = YuE2Pipeline.from_pretrained('m-a-p/YuE2-3B', vae='m-a-p/YuE2-Vae', device='cuda', backend='torch', quantization=quant,
                                        memory_budget_gib=budget, offload_ar=True, generation_config=GenerationConfig(ode_steps=32), progress=False)
    print('loaded', round(time.time() - t0), 'quant', quant, 'budget', budget, flush=True)
    only = set(sys.argv[1:])
    for t in TRACKS:
        if only and t['id'] not in only:
            continue
        path = os.path.join(OUT, t['id'] + '.flac')
        if os.path.exists(path):
            continue
        t1 = time.time()
        song = pipe(style=t['style'], lyrics=INSTR, cot='full', seed=t['seed'], semantic_sampling={'max_tokens': t['tokens']})
        song.save(path)
        meta = dict(t, lyrics=INSTR, model='m-a-p/YuE2-3B', vae='m-a-p/YuE2-Vae', ode_steps=32, cot='full', quantization=quant,
                    seconds=round(len(song.audio) / song.sample_rate, 1), truncated=str(song.truncated), gen_s=round(time.time() - t1),
                    runtime='yue-cog local_gen path, YuE2 pinned bd90e4cc, box GPU broker lease owner awg-music')
        json.dump(meta, open(path[:-5] + '.json', 'w'), indent=1)
        print('done', t['id'], meta['seconds'], meta['gen_s'], flush=True)
    try:
        post('/v1/gpu/release', dict(lease_id=g.get('lease_id')))
    except Exception as e:
        print('release', e)


main()
