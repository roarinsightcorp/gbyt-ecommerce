"""Settings used by the automated test suite (no external services required)."""

from .development import *  # noqa: F401,F403

SECRET_KEY = "test-secret-key-not-for-production"

DEBUG = False

ALLOWED_HOSTS = ["*"]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": ":memory:",
    }
}

PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.MD5PasswordHasher",
]

EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
    }
}

# Keep CSRF checks realistic in tests while not requiring HTTPS.
AUTH_COOKIE_SECURE = False
AUTH_COOKIE_SAMESITE = "Lax"

# Disable throttling by default so unrelated tests are not rate limited.
REST_FRAMEWORK = {
    **REST_FRAMEWORK,  # noqa: F405
    "DEFAULT_THROTTLE_RATES": {
        "auth": "10000/min",
        "webhook": "10000/min",
    },
}
