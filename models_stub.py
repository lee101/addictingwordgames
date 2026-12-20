# Stub for GCP NDB models - use SQLite instead for self-hosted
# This allows main.py to import models without errors even when GCP deps are not installed

from contextlib import contextmanager

class BaseModel:
    def to_dict(self):
        return {}

EASY = 2
MEDIUM = 3
HARD = 4
DIFFICULTIES = set([EASY, MEDIUM, HARD])

UNLOCKED_MEDIUM = 1
UNLOCKED_HARD = 2
ACHEIVEMENTS = set([UNLOCKED_MEDIUM, UNLOCKED_HARD])

class DummyModel:
    # Mirrors the defaulted properties of the NDB entities so handlers can
    # read them before they are explicitly set.
    id = None
    key = None
    name = None
    email = None
    token = None
    emailVerified = None
    profile_url = None
    access_token = None
    cookie_user = None
    has_purchased = 0

    def to_dict(self):
        return {k: v for k, v in vars(self).items() if not k.startswith('_')}

    @classmethod
    def save(cls, obj):
        pass

    @classmethod
    def byId(cls, id):
        return None

    @classmethod
    def byEmail(cls, email):
        return None

    @classmethod
    def getAllTitles(cls):
        return []

    @classmethod
    def oneByUrlTitle(cls, urltitle):
        return None

    @classmethod
    def updateHighScoreFor(cls, user, score, difficulty, timedMode):
        return False

Score = DummyModel
HighScore = DummyModel
Achievement = DummyModel
Game = DummyModel
User = DummyModel

def get_cursor_and_games(cursor):
    return [], None

def get_rand_order_page(cursor, urltitle):
    return [], None

def get_cursor_and_random_games(current_cursor, urltitle):
    return [], None

def get_games_by_tag_cursor(curent_cursor, tag):
    return [], None


class _NoopQuery:
    def fetch(self, *args, **kwargs):
        return []


class FlashGame(DummyModel):
    is_active = True

    @classmethod
    def query(cls, *args, **kwargs):
        return _NoopQuery()

    @classmethod
    def get_by_id(cls, game_id):
        return None

    @classmethod
    def get_by_game_id(cls, game_id):
        return None


class _NoopClient:
    @contextmanager
    def context(self):
        yield


client = _NoopClient()
