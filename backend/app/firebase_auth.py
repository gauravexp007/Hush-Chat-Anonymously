"""Check a Google sign-in token from Firebase Authentication.

The browser signs in with the Firebase web SDK. It gets an ID token. This module
checks that token against the public keys of Google, so the server knows the
mail address is real. No service account key is needed for this step.
"""

from __future__ import annotations

import os

import jwt

PROJECT = os.getenv("HUSH_FIREBASE_PROJECT") or "hush---chat-anonymously"
ISSUER = f"https://securetoken.google.com/{PROJECT}"
CERTS = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"

_client: jwt.PyJWKClient | None = None


def _keys() -> jwt.PyJWKClient:
    global _client
    if _client is None:
        _client = jwt.PyJWKClient(CERTS)
    return _client


def verify_id_token(id_token: str) -> dict:
    """Return the claims of a good token. Raise on a bad, old or fake token."""
    key = _keys().get_signing_key_from_jwt(id_token).key
    claims = jwt.decode(
        id_token,
        key,
        algorithms=["RS256"],
        audience=PROJECT,
        issuer=ISSUER,
    )
    if not claims.get("sub"):
        raise jwt.InvalidTokenError("no subject")
    return claims
