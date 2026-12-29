import secrets

import pytest

import runtime_security
import th_events


def test_missing_or_short_signer_fails_closed(monkeypatch):
    monkeypatch.delenv("CREDENTIALS_DIRECTORY", raising=False)
    monkeypatch.delenv("AWG_SESSION_SECRET", raising=False)
    with pytest.raises(RuntimeError):
        runtime_security.session_secret()
    monkeypatch.setenv("AWG_SESSION_SECRET", "short")
    with pytest.raises(RuntimeError):
        runtime_security.session_secret()
    secret = secrets.token_urlsafe(48)
    monkeypatch.setenv("AWG_SESSION_SECRET", secret)
    assert runtime_security.session_secret() == secret


def test_public_id_cannot_break_out_of_script(monkeypatch):
    name = "AWG_FIREBASE_WEB_API_KEY"
    monkeypatch.setenv(name, 'bad"</script>')
    with pytest.raises(ValueError):
        runtime_security.public_id(name)
    monkeypatch.setenv(name, "test_site-42")
    assert runtime_security.public_id(name) == "test_site-42"


def test_unconfigured_analytics_is_inert(monkeypatch):
    monkeypatch.setattr(th_events, "SITE_ID", "")
    monkeypatch.setattr(th_events.threading, "Thread", lambda **kw: pytest.fail("unexpected event"))
    assert th_events.add_th("<head></head>") == "<head></head>"
    th_events.track("test", "anonymous")
