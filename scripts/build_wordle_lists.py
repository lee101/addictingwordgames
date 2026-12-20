"""Build the Wordle answer and allowed-guess lists.

answers.txt: common, family-friendly 5-letter lemmas (WordNet list in awg-kit) that
             people actually use, ranked by wordfreq so puzzles feel fair.
allowed.txt: every 5-letter word we accept as a guess (Wordle-style list + lemmas).

Requires `pip install wordfreq` (build-time only). Run from the repo root:
    python scripts/build_wordle_lists.py
"""
import re
from pathlib import Path

from wordfreq import zipf_frequency

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'static' / 'wordle'
FIVE = re.compile(r'^[a-z]{5}$')

# Words we never want as an answer (slurs, crude, grim, or too obscure despite frequency).
BLOCK = set('''
bitch whore pussy dicks cocks penis vagina boobs titty slut sluts nigga negro fucks shits
porno rapes raped rapist semen sperm anals homos dildo horny pubic bimbo dykes fagot gooks
kills nazis drugs crack crapy booze bongs weeds
wiccan islam allah jesus koran torah satan
tries dixie wally booty intra nudes nudity lynch dutch chile verde texas paris italy india korea dummy kinky sexes sexed
'''.split())


def load(path):
    return {w.strip().lower() for w in path.read_text().splitlines() if FIVE.match(w.strip().lower())}


def main():
    wordle = load(ROOT / 'static' / 'wordle_words.txt')
    lemmas = load(ROOT / 'static' / 'awg-kit' / 'words.txt')
    proper = set()
    names = Path('/usr/share/dict/propernames')
    if names.exists():
        proper = {w.strip().lower() for w in names.read_text().splitlines()}

    every = {w.strip().lower() for w in (ROOT / 'static' / 'awg-kit' / 'words.txt').read_text().splitlines()}
    allowed = sorted(wordle | lemmas)
    cands = []
    for w in lemmas & wordle:
        if w in BLOCK or w in proper:
            continue
        # plurals, -s verbs and -ed/-er forms of shorter words make dull answers
        if w.endswith('s') and not w.endswith('ss') and (w[:-1] in every or (w.endswith('es') and w[:-2] in every)):
            continue
        if w.endswith(('ed', 'er')) and (w[:-1] in every or w[:-2] in every):
            continue
        z = zipf_frequency(w, 'en')
        if z >= 3.2:
            cands.append((z, w))
    cands.sort(reverse=True)
    answers = sorted(w for _, w in cands)

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'answers.txt').write_text('\n'.join(answers) + '\n')
    (OUT / 'allowed.txt').write_text('\n'.join(allowed) + '\n')
    print(f'answers={len(answers)} allowed={len(allowed)}')


if __name__ == '__main__':
    main()
