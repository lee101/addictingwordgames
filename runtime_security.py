"""Configuration provided by the service manager, never from tracked files."""

import os
from pathlib import Path
import re


def session_secret():
    directory = os.environ.get("CREDENTIALS_DIRECTORY")
    if directory and (Path(directory) / "awg-session").is_file():
        value = (Path(directory) / "awg-session").read_text().strip()
    else:
        value = os.environ.get("AWG_SESSION_SECRET", "").strip()
    if len(value) < 32:
        raise RuntimeError("Set a strong AWG session signing key in the service manager")
    return value


def public_id(name):
    # These identifiers are intentionally sent to browsers, not authentication secrets.
    value = os.environ.get(name, "")
    if value and not re.fullmatch(r"[a-zA-Z0-9_-]{1,160}", value):
        raise ValueError(f"Invalid public identifier: {name}")
    return value
