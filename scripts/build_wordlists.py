import os
import re
import sys

WN = sys.argv[1]
FREQ = sys.argv[2]
OUT = os.path.join(os.path.dirname(__file__), '..', 'static', 'awg-kit')
WORDLE = os.path.join(OUT, '..', 'wordle_words.txt')
BLOCK = set('fuck fucks fucked fucking shit shits shitty cunt cunts bitch bitches nigger niggers nigga fag fags faggot slut sluts whore whores dick dicks cock cocks pussy twat wank bastard bastards rape raped rapes rapist porn porno nazi nazis sioux'.split())
ok = re.compile(r'^[a-z]{3,9}$')

lemmas = {'n': set(), 'v': set(), 'a': set(), 'r': set()}
for pos in ('noun', 'verb', 'adj', 'adv'):
    for line in open(os.path.join(WN, 'data.' + pos)):
        if line.startswith(' '):
            continue
        f = line.split(' ')
        for i in range(int(f[3], 16)):
            w = f[4 + 2 * i]
            if ok.match(w):
                lemmas[{'noun': 'n', 'verb': 'v', 'adj': 'a', 'adv': 'r'}[pos]].add(w)
exc = set()
for pos in ('noun', 'verb', 'adj', 'adv'):
    for line in open(os.path.join(WN, pos + '.exc')):
        for w in line.split():
            if ok.match(w):
                exc.add(w)
freq = [w.strip() for w in open(FREQ) if ok.match(w.strip())]
rank = {w: i for i, w in enumerate(freq)}
wordle = set(w.strip() for w in open(WORDLE) if ok.match(w.strip()))
base = set().union(*lemmas.values())
valid = set(base) | exc
for w in lemmas['n'] | lemmas['v']:
    valid.add(w + 's')
    valid.add(w + 'es' if w.endswith(('s', 'x', 'z', 'ch', 'sh')) else w + 's')
    if w.endswith('y') and len(w) > 3 and w[-2] not in 'aeiou':
        valid.add(w[:-1] + 'ies')
for w in lemmas['v']:
    if len(w) >= 4:
        valid.add(w + 'd' if w.endswith('e') else w + 'ed')
        valid.add(w[:-1] + 'ing' if w.endswith('e') and not w.endswith('ee') else w + 'ing')
bad_s = re.compile(r'(ss|us|is)s$')
valid = {w for w in valid if ok.match(w) and not bad_s.search(w)}
for w in freq:
    stems = {w[:-1], w[:-2], w[:-3], w[:-3] + 'y', w[:-1] + 'e', w[:-2] + 'e', w[:-3] + 'e'}
    if w in base or w in exc or w in wordle:
        valid.add(w)
    elif w.endswith(('ed', 'ing', 'er', 'est', 'ly')) and (stems & base):
        valid.add(w)
    elif len(w) > 3 and len(w) > 4 and w[-1] == w[-2] == w[-4] and False:
        pass
    elif len(w) > 5 and w.endswith(('ed', 'ing')) and w[-4] == w[-5] and w[:-3] in base:
        valid.add(w)
common = [w for w in freq[:9000] if 4 <= len(w) <= 8 and w in base and w not in BLOCK]
valid -= BLOCK
open(os.path.join(OUT, 'words.txt'), 'w').write('\n'.join(sorted(valid)) + '\n')
open(os.path.join(OUT, 'common.txt'), 'w').write('\n'.join(common) + '\n')
print(len(valid), len(common))
