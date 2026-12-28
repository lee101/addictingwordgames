from pathlib import Path
from urllib.parse import urlsplit

import pytest

import daily_page

pw = pytest.importorskip("playwright.sync_api")
ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://puzzles.test"


def serve(route):
    url = urlsplit(route.request.url)
    if url.hostname == "puzzles.test":
        if url.path == "/daily":
            return route.fulfill(body=daily_page.render(), content_type="text/html")
        if url.path == "/wordle":
            return route.fulfill(path=ROOT / "static/wordle/index.html")
        path = (ROOT / url.path.lstrip("/")).resolve()
        if path.is_relative_to(ROOT / "static") and path.is_file():
            return route.fulfill(path=path)
    route.abort()


def test_daily_next_pick_and_resume():
    with pw.sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=["--disable-features=MediaRouter,DialMediaRouteProvider"])
        page = browser.new_page(viewport={"width": 360, "height": 800}, timezone_id="UTC")
        page.clock.set_fixed_time("2026-12-28T23:59:59Z")
        page.route("**/*", serve)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(ORIGIN + "/daily")
        pick = page.locator("#dl-pick")
        assert page.locator("#dl-progress").inner_text() == "0 of 5 finished"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.evaluate("""localStorage.setItem('awg:wordle:mode', '"free"')""")
        page.locator('[data-g="wordle"] a').click()
        page.wait_for_selector(".wd-row")
        assert page.locator("#tab-daily").get_attribute("aria-selected") == "true"
        assert page.evaluate("AWG.get('wordle:mode')") == "free"
        daily_url = ORIGIN + "/wordle?mode=daily&ref=hub#board"
        free_url = ORIGIN + "/wordle?ref=hub#board"
        page.goto(daily_url)
        page.wait_for_selector(".wd-row")
        page.locator("#tab-free").click()
        assert page.url == free_url
        page.reload()
        page.wait_for_selector(".wd-row")
        assert page.locator("#tab-free").get_attribute("aria-selected") == "true"
        guess = page.evaluate("""() => {
            const key = Object.keys(localStorage).find(k => k.startsWith('awg:wordle:daily:'));
            const saved = JSON.parse(localStorage[key]);
            saved.guesses = [saved.secret === 'crane' ? 'slate' : 'crane'];
            localStorage.setItem(key, JSON.stringify(saved));
            return saved.guesses[0];
        }""")
        page.goto(ORIGIN + "/daily")
        assert pick.inner_text() == "Continue Wordle"
        pick.click()
        assert page.locator(".wd-row").first.text_content() == guess
        secret = page.evaluate("""() => {
            const key = Object.keys(localStorage).find(k => k.startsWith('awg:wordle:daily:'));
            const saved = JSON.parse(localStorage[key]);
            saved.guesses.push(saved.secret);
            localStorage.setItem(key, JSON.stringify(saved));
            return saved.secret;
        }""")
        page.goto(daily_url)
        page.wait_for_selector(".wd-row")
        page.locator("#stats-btn").click()
        page.get_by_role("dialog").get_by_role("button", name="Play unlimited", exact=True).click()
        assert page.url == free_url
        page.reload()
        page.wait_for_selector(".wd-row")
        assert page.locator("#tab-free").get_attribute("aria-selected") == "true"
        page.goto(ORIGIN + "/daily")
        assert secret not in page.locator("#dl-out").text_content()
        assert "/wordle" not in pick.get_attribute("href")
        page.evaluate("""games => {
            for (const game of games)
                localStorage.setItem('awg:'+game+':daily', JSON.stringify({days:{'2026-12-28':{score:3}}}));
            dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true}));
        }""", [g for g in daily_page.GAMES if g != "wordle"])
        assert pick.get_attribute("href") == "#dl-res-h"
        assert page.locator("#dl-progress").inner_text() == "5 of 5 finished"
        page.clock.set_fixed_time("2026-12-29T00:00:01Z")
        page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        assert page.locator("#dl-progress").inner_text() == "0 of 5 finished"
        assert pick.get_attribute("href").startswith(ORIGIN + "/")
        assert not errors
        browser.close()
