# Security rollout prerequisites

Do not restart an existing site until its operator has configured the new
settings. Prepare a tested rollback with the same configuration. Do not use
the historical embedded values as defaults. Never commit credentials.

- Provide a fresh signing secret (at least 32 random bytes, text encoded)
  shared across all workers via systemd LoadCredentialEncrypted as
  `awg-session` or inject `AWG_SESSION_SECRET` via the encrypted launcher.
  Replacing the compromised signing material invalidates existing sessions.
- Set `AWG_FIREBASE_WEB_API_KEY` to the application's public browser key.
  Review restrictions for the intended domains and APIs. This is public
  client configuration, not a server authorization mechanism. Optionally set
  `AWG_ANALYTICS_SITE_ID` to the public site identifier to enable analytics.
- Streaming requires `FLASH_STREAM_AUTH_TOKEN` and a distinct
  `FLASH_STREAM_SIGNING_SECRET`, injected via the encrypted launcher.
  Clients must send the X-Flash-Token header, not a URL query parameter.
  Unconfigured streaming is unavailable. Never put server keys in templates.
- Revoke or rotate previously published private keys, including the old
  Facebook app secret, at the provider. Changing today's source does not
  sanitize Git history. Review historical scanner matches without printing
  their values or disabling the full-history check.

Use Python 3.11 and install the appropriate requirements file into a clean
environment. Google Cloud NDB and API Core now use a compatible Protobuf 6
stack. Test datastore access on staging before changing traffic. Build assets
via `npm ci --ignore-scripts` followed by `./node_modules/.bin/grunt nunjucks`.
The lockfile is authoritative; installed node_modules must not be committed.
Confirm sign-in, sign-out, account access, streaming, and checkout on staging
before promotion. No automatic production deployment is included.
