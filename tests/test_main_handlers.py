"""Focused tests for the auth/payment request handlers in main.py."""
import types

import json

import pytest
import stripe
import webapp2

import main
import models_stub


class FakeUser(models_stub.DummyModel):
    saved = []
    by_id = {}
    by_email = {}

    @classmethod
    def reset(cls):
        cls.saved = []
        cls.by_id = {}
        cls.by_email = {}

    @classmethod
    def save(cls, obj):
        cls.saved.append(obj)

    @classmethod
    def byId(cls, id):
        return cls.by_id.get(id)

    @classmethod
    def byEmail(cls, email):
        return cls.by_email.get(email)


@pytest.fixture(autouse=True)
def fake_models(monkeypatch):
    FakeUser.reset()
    # never send test purchases to the real analytics collector
    monkeypatch.setattr(main.th_events, "track", lambda *a, **k: None)
    monkeypatch.setattr(main, "User", FakeUser)


def _dispatch(path, method="GET", headers=None, **kwargs):
    request = webapp2.Request.blank(path, headers=headers, **kwargs)
    request.method = method
    return request.get_response(main.app)


def _json(response):
    body = response.body
    if isinstance(body, bytes):
        body = body.decode("utf-8")
    return json.loads(body)


def _set_cookie_wsuser(response):
    return [v for v in response.headerlist if v[0] == "Set-Cookie" and "wsuser" in v[1]]


def test_current_user_sets_cookie_when_absent():
    response = _dispatch("/logout")
    assert response.status_int == 302
    assert _set_cookie_wsuser(response)
    assert len(FakeUser.saved) == 1
    assert FakeUser.saved[0].cookie_user == 1


def test_current_user_reuses_known_cookie():
    FakeUser.by_id["abc123"] = FakeUser()
    response = _dispatch("/logout", headers={"Cookie": "wsuser=abc123"})
    assert response.status_int == 302
    assert not _set_cookie_wsuser(response)
    assert FakeUser.saved == []


def test_current_user_replaces_unknown_cookie():
    response = _dispatch("/logout", headers={"Cookie": "wsuser=stale"})
    assert response.status_int == 302
    assert _set_cookie_wsuser(response)
    assert len(FakeUser.saved) == 1


def test_require_login_redirects_with_next():
    response = _dispatch("/my-games")
    assert response.status_int == 302
    assert response.headers["Location"].endswith("/login?next=/my-games")


def test_get_user_creates_missing_user_and_returns_json():
    response = _dispatch("/api/get-user?email=new@example.com")
    assert response.status_int == 200
    payload = _json(response)
    assert payload["email"] == "new@example.com"
    assert payload["id"]


def test_get_user_returns_existing_user_without_saving():
    existing = FakeUser()
    existing.id = "u1"
    existing.email = "known@example.com"
    FakeUser.by_email["known@example.com"] = existing
    payload = _json(_dispatch("/api/get-user?email=known@example.com"))
    assert payload["id"] == "u1"
    assert FakeUser.saved == []


def test_create_user_persists_and_returns_success():
    response = _dispatch(
        "/api/create-user",
        method="POST",
        POST={"email": "signup@example.com", "emailVerified": "1", "uid": "42", "token": "t"},
    )
    assert response.status_int == 200
    assert _json(response) == {"success": True}
    # current_user creates the anonymous record, then the handler re-saves it with uid
    assert len(FakeUser.saved) == 2
    assert FakeUser.saved[-1].id == "42"


def test_charge_for_buy_marks_purchase_on_success(monkeypatch):
    FakeUser.by_email["buyer@example.com"] = FakeUser()
    monkeypatch.setattr(stripe.Charge, "create", classmethod(lambda cls, **kw: types.SimpleNamespace(id="ch_test")))

    response = _dispatch(
        "/api/buy",
        method="POST",
        POST={"token[id]": "tok_ok", "token[email]": "buyer@example.com"},
    )

    assert response.status_int == 200
    assert _json(response) == {"success": True}
    assert FakeUser.saved[0].has_purchased is True


def test_charge_for_buy_declined_card_does_not_grant_purchase(monkeypatch):
    FakeUser.by_email["buyer@example.com"] = FakeUser()

    def decline(cls, **kwargs):
        raise stripe.error.CardError(
            "Your card was declined.",
            "card",
            "card_declined",
            http_status=402,
            json_body={"error": {"type": "card_error", "code": "card_declined",
                                 "param": "", "message": "Your card was declined."}},
        )

    monkeypatch.setattr(stripe.Charge, "create", classmethod(decline))

    response = _dispatch(
        "/api/buy",
        method="POST",
        POST={"token[id]": "tok_bad", "token[email]": "buyer@example.com"},
    )

    assert response.status_int == 402
    assert _json(response) == {"success": False}
    assert FakeUser.saved == []


def test_charge_for_buy_stripe_outage_does_not_grant_purchase(monkeypatch):
    FakeUser.by_email["buyer@example.com"] = FakeUser()

    def boom(cls, **kwargs):
        raise stripe.error.APIConnectionError("connection reset")

    monkeypatch.setattr(stripe.Charge, "create", classmethod(boom))

    response = _dispatch(
        "/api/buy",
        method="POST",
        POST={"token[id]": "tok_x", "token[email]": "buyer@example.com"},
    )

    assert response.status_int == 402
    assert FakeUser.saved == []


def test_loadgames_renders_empty_cursor(monkeypatch):
    monkeypatch.setattr(main, "get_rand_order_page", lambda cursor, urltitle: ([], None))
    response = _dispatch("/loadgames")
    assert response.status_int == 200
    assert 'data-cursor=""' in response.body.decode("utf-8")


def test_dummy_model_to_dict_exposes_set_attributes():
    user = models_stub.DummyModel()
    user.email = "a@b.com"
    assert user.to_dict() == {"email": "a@b.com"}
