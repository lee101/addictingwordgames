import subprocess
import time
import urllib.request
import urllib.error
import os
import pytest

SERVER_PORT = 7998
SERVER_URL = f'http://localhost:{SERVER_PORT}'

def start_server():
    env = os.environ.copy()
    env['LOCAL_DEBUG'] = 'true'
    import sys
    project_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    proc = subprocess.Popen(
        [sys.executable, '-m', 'gunicorn', '-b', f'0.0.0.0:{SERVER_PORT}', 'main:app', '-w', '1'],
        env=env,
        cwd=project_dir,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE
    )
    time.sleep(3)
    return proc

def stop_server(proc):
    proc.terminate()
    proc.wait(timeout=5)

def fetch(path):
    try:
        resp = urllib.request.urlopen(f'{SERVER_URL}{path}', timeout=10)
        return resp.status, resp.read().decode('utf-8', errors='ignore')
    except urllib.error.HTTPError as e:
        return e.code, ''
    except urllib.error.URLError:
        return None, ''

def server_available():
    status, _ = fetch('/')
    return status == 200

@pytest.mark.skipif(not os.environ.get('RUN_E2E_TESTS'), reason="E2E tests require RUN_E2E_TESTS=1")
class TestE2EGames:
    @classmethod
    def setup_class(cls):
        cls.server = start_server()

    @classmethod
    def teardown_class(cls):
        stop_server(cls.server)

    # Homepage tests
    def test_homepage_loads(self):
        status, body = fetch('/')
        assert status == 200
        assert 'Addicting Word Games' in body

    def test_homepage_has_all_self_hosted_games(self):
        status, body = fetch('/')
        assert status == 200
        games = [
            ('Typing Tower Defense', '/typing-tower-defense'),
            ('Typing Game', '/typing-game'),
            ('Infinite Wordle', '/wordle'),
            ('Word Phzzle', '/word-phzzle'),
            ('Word Jumble', '/word-jumble'),
            ('Word Search', '/word-search'),
            ('Gravity Words', '/gravity-words'),
            ('Typing Race', '/typing-race'),
            ('Word Reactor', '/word-reactor'),
            ('Word Detective', '/word-detective'),
            ('Speed Speller', '/speed-speller'),
            ('Word Duel', '/word-duel'),
            ('Word Evolution', '/word-evolution'),
            ('Syllable Shuffle', '/syllable-shuffle'),
            ('Word Ring Puzzle', '/word-ring'),
            ('Grid Blitz', '/grid-blitz'),
            ('Cipher Break', '/cipher-break'),
            ('Lifeline Hangman', '/lifeline-hangman'),
            ('Vowel Vault', '/vowel-vault'),
        ]
        for name, url in games:
            assert name in body, f'{name} not found on homepage'
            assert url in body, f'{url} not found on homepage'

    # Typing Tower Defense tests
    def test_typing_tower_defense_loads(self):
        status, body = fetch('/typing-tower-defense')
        assert status == 200
        assert 'Typing Tower Defense' in body
        assert 'gameCanvas' in body

    def test_typing_tower_defense_has_game_elements(self):
        status, body = fetch('/typing-tower-defense')
        assert status == 200
        assert 'game-audio.js' in body
        assert 'GameAudio' in body
        assert 'Wave' in body
        assert 'Gold' in body
        assert 'Lives' in body
        assert 'Arrow' in body
        assert 'Cannon' in body
        assert 'Frost' in body

    # Typing Game tests
    def test_typing_game_loads(self):
        status, body = fetch('/typing-game')
        assert status == 200
        assert 'Typing Game' in body
        assert 'gameCanvas' in body

    def test_typing_game_has_game_elements(self):
        status, body = fetch('/typing-game')
        assert status == 200
        assert 'game-audio.js' in body
        assert 'GameAudio' in body
        assert 'Health' in body
        assert 'Score' in body
        assert 'Combo' in body
        assert 'Level' in body

    # Infinite Wordle tests
    def test_wordle_loads(self):
        status, body = fetch('/wordle')
        assert status == 200
        assert 'Wordle' in body

    def test_wordle_has_game_elements(self):
        status, body = fetch('/wordle')
        assert status == 200
        assert 'awg-kit/kit.js' in body
        assert '/static/wordle/script.js' in body
        assert 'id="board"' in body
        assert 'id="keyboard"' in body
        assert 'id="tab-daily"' in body
        assert 'FAQPage' in body and 'How to play Infinite Wordle' in body

    # Word Phzzle tests
    def test_word_phzzle_loads(self):
        status, body = fetch('/word-phzzle')
        assert status == 200
        assert 'Word Phzzle' in body

    def test_word_phzzle_has_game_elements(self):
        status, body = fetch('/word-phzzle')
        assert status == 200
        assert 'game-audio.js' in body
        assert 'scrambled' in body
        assert 'difficulty' in body
        assert 'Score' in body
        assert 'Streak' in body
        assert 'Hint' in body
        assert 'theme-toggle' in body

    # Word Jumble tests
    def test_word_jumble_loads(self):
        status, body = fetch('/word-jumble')
        assert status == 200
        assert 'Word Jumble' in body

    def test_word_jumble_has_game_elements(self):
        status, body = fetch('/word-jumble')
        assert status == 200
        assert 'game-audio.js' in body
        assert 'scrambled' in body
        assert 'difficulty' in body
        assert 'Score' in body
        assert 'Lives' in body
        assert 'Time' in body
        assert 'Hint' in body
        assert 'Pause' in body

    # Word Search tests
    def test_word_search_loads(self):
        status, body = fetch('/word-search')
        assert status == 200
        assert 'Word Search' in body

    def test_word_search_has_game_elements(self):
        status, body = fetch('/word-search')
        assert status == 200
        assert 'grid' in body
        assert 'words' in body
        assert 'difficulty' in body
        assert 'Score' in body
        assert 'Found' in body
        assert 'Hint' in body

    # Gravity Words tests
    def test_gravity_words_loads(self):
        status, body = fetch('/gravity-words')
        assert status == 200
        assert 'Gravity Words' in body
        assert 'game-canvas' in body

    def test_gravity_words_has_game_elements(self):
        status, body = fetch('/gravity-words')
        assert status == 200
        assert 'collected-letters' in body
        assert 'submit-word' in body
        assert 'Score' in body
        assert 'Combo' in body
        assert 'id="lives"' in body
        assert 'Help' in body

    # Typing Race tests
    def test_typing_race_loads(self):
        status, body = fetch('/typing-race')
        assert status == 200
        assert 'Typing Race' in body

    def test_typing_race_has_game_elements(self):
        status, body = fetch('/typing-race')
        assert status == 200
        assert 'input-field' in body
        assert 'current-word' in body
        assert 'duration' in body
        assert 'Score' in body
        assert 'WPM' in body
        assert 'Accuracy' in body

    # Newly merged word games
    def test_word_reactor_loads(self):
        status, body = fetch('/word-reactor')
        assert status == 200
        assert 'Word Reactor' in body
        assert 'reactor' in body
        assert 'target' in body

    def test_word_detective_loads(self):
        status, body = fetch('/word-detective')
        assert status == 200
        assert 'Word Detective' in body
        assert 'definition' in body
        assert 'attempts' in body

    def test_speed_speller_loads(self):
        status, body = fetch('/speed-speller')
        assert status == 200
        assert 'Speed Speller' in body
        assert 'play-word' in body
        assert 'guess' in body

    def test_word_duel_loads(self):
        status, body = fetch('/word-duel')
        assert status == 200
        assert 'Word Duel' in body
        assert 'letter-input' in body
        assert 'challenge-btn' in body

    def test_word_evolution_loads(self):
        status, body = fetch('/word-evolution')
        assert status == 200
        assert 'Word Evolution' in body
        assert 'start-word' in body
        assert 'target-word' in body

    def test_syllable_shuffle_loads(self):
        status, body = fetch('/syllable-shuffle')
        assert status == 200
        assert 'Syllable Shuffle' in body
        assert 'syllable-bank' in body
        assert 'drop-zone' in body

    def test_word_ring_loads(self):
        status, body = fetch('/word-ring')
        assert status == 200
        assert 'Word Ring Puzzle' in body
        assert 'letter-ring' in body
        assert 'submit-word' in body

    # Static file tests
    def test_game_audio_js_loads(self):
        status, body = fetch('/static/js/game-audio.js')
        assert status == 200
        assert 'class GameAudio' in body
        assert 'class PianoMusicGenerator' in body
        assert 'correct()' in body
        assert 'wrong()' in body
        assert 'startMusic' in body
        assert 'stopMusic' in body

    # Music controls test
    def test_all_games_have_music_controls(self):
        games = [
            '/typing-tower-defense',
            '/typing-game',
            '/word-phzzle',
            '/word-jumble',
            '/word-search',
            '/gravity-words',
            '/typing-race',
            '/word-detective',
            '/speed-speller',
            '/word-duel',
            '/word-evolution',
            '/syllable-shuffle',
            '/word-ring',
        ]
        for url in games:
            status, body = fetch(url)
            assert status == 200
            assert 'music-toggle' in body, f'{url} missing music-toggle'
            assert 'music-next' in body, f'{url} missing music-next'
            assert 'song-name' in body, f'{url} missing song-name'

    def test_new_games_load_with_seo_and_music_kit(self):
        for url, marker in (('/grid-blitz', 'id="board"'), ('/cipher-break', 'id="quote"'),
                            ('/lifeline-hangman', 'id="kb"'), ('/vowel-vault', 'id="word"')):
            status, body = fetch(url)
            assert status == 200
            assert marker in body
            assert 'awg-kit/kit.js' in body
            assert 'FAQPage' in body and 'Frequently asked questions' in body
            assert 'rel="canonical"' in body

    def test_new_game_assets_and_llms(self):
        for p in ('/static/awg-kit/kit.js', '/static/awg-kit/words.txt', '/static/awg-kit/common.txt', '/static/cipher-break/quotes.js'):
            status, _ = fetch(p)
            assert status == 200, p
        status, body = fetch('/llms.txt')
        assert status == 200
        for p in ('/grid-blitz', '/cipher-break', '/lifeline-hangman', '/vowel-vault'):
            assert p in body

    # 404 test
    def test_nonexistent_page_returns_404(self):
        status, _ = fetch('/nonexistent-page-12345')
        assert status == 404

    # External games on homepage
    def test_homepage_has_external_games(self):
        status, body = fetch('/')
        assert status == 200
        assert 'Joy Drop' in body
        assert 'Netwrck' in body
