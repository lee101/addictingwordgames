"""Sanity checks for the Wordle answer/guess lists in static/wordle."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / 'static' / 'wordle'


def _words(name):
    return [w for w in (ROOT / name).read_text().splitlines() if w]


def test_answers_are_lowercase_five_letter_and_unique():
    answers = _words('answers.txt')
    assert len(answers) >= 1000  # enough for years of unique dailies
    assert all(re.fullmatch(r'[a-z]{5}', w) for w in answers)
    assert len(set(answers)) == len(answers)


def test_every_answer_is_an_allowed_guess():
    allowed = set(_words('allowed.txt'))
    assert len(allowed) > 10000
    missing = [w for w in _words('answers.txt') if w not in allowed]
    assert not missing, missing[:10]


def test_common_starters_are_accepted():
    allowed = set(_words('allowed.txt'))
    for w in ('crane', 'slate', 'adieu', 'audio', 'stare', 'roast'):
        assert w in allowed


def test_no_offensive_answers():
    answers = set(_words('answers.txt'))
    assert not answers & {'bitch', 'whore', 'pussy', 'penis', 'nudes', 'lynch', 'nigga'}


def test_page_references_lists():
    html = (ROOT / 'index.html').read_text()
    js = (ROOT / 'script.js').read_text()
    assert 'answers.txt' in html and 'answers.txt' in js and 'allowed.txt' in js
    assert '{{' not in html  # rendered through Jinja
