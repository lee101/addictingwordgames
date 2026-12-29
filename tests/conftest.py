"""Use an ephemeral signer for the test process; never use production sessions."""

import os
import secrets

os.environ.pop("CREDENTIALS_DIRECTORY", None)
os.environ["AWG_SESSION_SECRET"] = secrets.token_urlsafe(48)
os.environ["AWG_FIREBASE_WEB_API_KEY"] = "test-site"
os.environ.pop("AWG_ANALYTICS_SITE_ID", None)
