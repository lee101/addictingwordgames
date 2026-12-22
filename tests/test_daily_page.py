import json
import re
import subprocess
import sys
from pathlib import Path

import seo_pages
import daily_page
from game_meta import SELF_HOSTED
from game_content import CONTENT
from tests.test_llms_cache import call

ROOT = Path(__file__).resolve().parent.parent


def never(e, s):
    raise AssertionError('daily page must not hit the app')


def test_daily_page_renders_with_schema():
    r = call(seo_pages.wrap(never), '/daily')
    assert r['status'].startswith('200')
    body = r['body'].decode()
    assert body.count('<h1>') == 1
    assert '<link rel="canonical" href="https://addictingwordgames.com/daily">' in body
    types = [json.loads(m)['@type'] for m in re.findall(r'<script type="application/ld\+json">(.*?)</script>', body)]
    assert {'CollectionPage', 'BreadcrumbList', 'FAQPage'} <= set(types)
    for slug in daily_page.GAMES:
        assert f'data-g="{slug}"' in body and SELF_HOSTED[slug]['path'] in body
    assert 'class="v5x"' in body


def test_daily_in_sitemap_extra():
    assert '<loc>https://addictingwordgames.com/daily</loc>' in daily_page.sitemap_extra()


def test_every_game_has_howto_and_faq():
    assert set(SELF_HOSTED) <= set(CONTENT)
    for slug, c in CONTENT.items():
        assert len(c['howto']) >= 3 and len(c['faq']) >= 3, slug
        assert all(r in SELF_HOSTED and r != slug for r in c['related']), slug


def test_game_page_static_assets_versioned(tmp_path):
    m = SELF_HOSTED['vowel-vault']
    html = '<html><head><title>x</title></head><body><script src="/static/vowel-vault/script.js"></script></body></html>'
    out = seo_pages.enhance(html, m)
    assert re.search(r'/static/vowel-vault/script\.js\?v=\d+"', out)
    assert '"@type": "FAQPage"' in out and '"@type": "VideoGame"' in out


def test_xpromo_partials_in_sync():
    r = subprocess.run([sys.executable, str(ROOT / 'scripts' / 'xpromo.py'), '--check'], capture_output=True, text=True)
    assert r.returncode == 0, r.stdout
