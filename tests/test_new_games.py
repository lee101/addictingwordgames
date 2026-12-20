import json
import os
import pathlib

import pytest

import blog_posts
import game_content
import game_meta
import seo_pages

ROOT = pathlib.Path(__file__).resolve().parent.parent
NEW = ['grid-blitz', 'cipher-break', 'lifeline-hangman', 'vowel-vault']
SITEMAP = (ROOT / 'templates' / 'sitemap.xml').read_text()


@pytest.mark.parametrize('slug', NEW)
def test_files_and_registration(slug):
    base = ROOT / 'static' / slug
    for f in ('index.html', 'style.css', 'script.js'):
        assert (base / f).exists()
    html = (base / 'index.html').read_text()
    assert 'awg-kit/kit.js' in html and 'awg-kit/kit-snd.css' in html
    assert 'data-kit-help' in html and 'aria-label' in html
    assert '{{' not in html and '{%' not in html
    js = (base / 'script.js').read_text()
    assert 'AWG.init' in js and 'AWG.daily' in js and 'AWG.share' in js
    assert slug in game_meta.SELF_HOSTED and game_meta.SELF_HOSTED[slug]['new']
    assert f'https://addictingwordgames.com/{slug}</loc>' in SITEMAP
    assert (ROOT / 'static' / 'img' / 'tiles' / f'{slug}.svg').exists()
    assert (ROOT / 'static' / 'img' / 'og' / f'{slug}.png').exists()


@pytest.mark.parametrize('slug', NEW)
def test_content_and_seo(slug):
    c = game_content.CONTENT[slug]
    assert len(c['howto']) >= 4 and len(c['faq']) >= 3
    assert all(r in game_meta.SELF_HOSTED and r != slug for r in c['related'])
    m = game_meta.SELF_HOSTED[slug]
    tags, title = seo_pages.head_tags(m)
    assert 'FAQPage' in tags and 'HowTo' in tags and 'VideoGame' in tags and 'BreadcrumbList' in tags
    g = seo_pages.guide(m)
    assert 'How to play' in g and 'Frequently asked questions' in g
    assert f'href="{game_meta.SELF_HOSTED[c["related"][0]]["path"]}"' in g
    assert f'{m["path"]}' in seo_pages.llms_body().decode()


def test_llms_keeps_existing_games():
    body = seo_pages.llms_body().decode()
    for slug, m in game_meta.SELF_HOSTED.items():
        assert m['path'] in body


def test_blog_post_links_new_games():
    p = blog_posts.BY_SLUG['daily-word-puzzle-habits']
    assert p['cta'][0] in ('/cipher-break',) and p['cta2'][0] == '/grid-blitz'
    assert any(i for k, i in p['body'] if k == 'h2' and 'Vowel Vault' in i)


def test_wordlists():
    words = set((ROOT / 'static' / 'awg-kit' / 'words.txt').read_text().split())
    common = (ROOT / 'static' / 'awg-kit' / 'common.txt').read_text().split()
    assert len(words) > 50000 and len(common) > 2000
    assert all(w in words for w in common[:500])
    for w in ('dogs', 'jumped', 'stealing', 'crate'):
        assert w in words
    assert not {'fuck', 'nigger', 'cunt'} & words
    assert all(w.isalpha() and w.islower() for w in common)


def test_cipher_quotes():
    js = (ROOT / 'static' / 'cipher-break' / 'quotes.js').read_text()
    arr = json.loads(js[js.index('['):js.rindex(']') + 1])
    assert len(arr) >= 50 and len(set(arr)) == len(arr)
    assert all(30 <= len(q) <= 120 for q in arr)


def test_kit_audio_defaults_respect_user():
    js = (ROOT / 'static' / 'awg-kit' / 'kit.js').read_text()
    assert "addEventListener(e,unlock" in js and 'pointerdown' in js
    assert 'visibilitychange' in js and 'aria-pressed' in js and 'type="range"' in js
    assert 'prefers-reduced-motion' in (ROOT / 'static' / 'awg-kit' / 'kit.css').read_text()


MAN = ROOT / 'static' / 'audio' / 'music-manifest.json'


@pytest.mark.skipif(not MAN.exists(), reason='music not generated')
def test_music_manifest():
    man = json.loads(MAN.read_text())
    assert man['runpod_used'] is False and man['local_only'] is True
    loops = [t for t in man['tracks'] if t['role'] == 'loop']
    stings = [t for t in man['tracks'] if t['role'] == 'sting']
    assert len(loops) + len(stings) >= 6 and loops and stings
    for t in man['tracks']:
        assert t['prompt'] and isinstance(t['seed'], int) and t['model'].startswith('m-a-p/YuE2')
        for ext, cap in (('ogg', 400 * 1024), ('mp3', 520 * 1024)):
            f = ROOT / 'static' / 'audio' / t['files'][ext]['file']
            assert f.exists() and f.stat().st_size == t['files'][ext]['bytes'] <= cap
        assert -20 < t['loudness']['lufs'] < -12 and t['loudness']['true_peak_dbtp'] <= -0.5
        if t['role'] == 'loop':
            assert t['loop_seconds'] >= 20 and t['seam_step_ratio'] < 8
        else:
            assert t['loop_seconds'] <= 9.1


def test_legacy_games_use_kit_music():
    for g in ('word-search', 'word-detective', 'word-ring', 'syllable-shuffle', 'word-evolution'):
        html = (ROOT / 'static' / g / 'index.html').read_text()
        assert 'awg-kit/legacy.js' in html and 'music-toggle' in html
