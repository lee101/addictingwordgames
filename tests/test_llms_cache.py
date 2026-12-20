import io
import json
import re

import seo_pages
import blog_pages


def call(app, path):
    out = {}
    env = {'REQUEST_METHOD': 'GET', 'PATH_INFO': path, 'wsgi.input': io.BytesIO(), 'SERVER_NAME': 'x', 'SERVER_PORT': '80', 'wsgi.url_scheme': 'http'}

    def sr(status, headers, exc_info=None):
        out['status'], out['headers'] = status, {k.lower(): v for k, v in headers}

    out['body'] = b''.join(app(env, sr))
    return out


def test_llms_txt_plain_text():
    r = call(seo_pages.wrap(lambda e, s: (_ for _ in ()).throw(AssertionError)), '/llms.txt')
    assert r['status'].startswith('200')
    assert r['headers']['content-type'].startswith('text/plain')
    body = r['body'].decode()
    assert body.startswith('# Addicting Word Games')
    assert 'https://wordsmashing.com' in body
    assert 'https://wordsmashing.v5games.com' not in body


def test_ads_txt_plain_text():
    r = call(seo_pages.wrap(lambda e, s: (_ for _ in ()).throw(AssertionError)), '/ads.txt')
    assert r['status'].startswith('200')
    assert r['headers']['content-type'].startswith('text/plain')
    body = r['body'].decode()
    assert 'pub-8598649123553748' in body


def test_blog_and_game_breadcrumbs():
    page = blog_pages.lookup('/blog/' + blog_pages.POSTS[0]['slug'])
    lds = [json.loads(x) for x in re.findall(r'ld\+json">(.*?)</script>', page)]
    assert [x['@type'] for x in lds] == ['Article', 'BreadcrumbList']
    tags, _ = seo_pages.head_tags(next(iter(seo_pages.SELF_HOSTED.values())))
    assert tags.count('BreadcrumbList') == 1


def test_sitemap_entries_have_lastmod():
    def inner(env, sr):
        sr('200 OK', [('Content-Type', 'text/xml')])
        return [b'<urlset><url><loc>https://a/</loc></url><url><loc>https://a/b</loc><lastmod>2026-01-01</lastmod></url></urlset>']
    r = call(seo_pages.wrap(inner), '/sitemap.xml')
    body = r['body'].decode()
    assert body.count('<lastmod>') == body.count('<url>')
