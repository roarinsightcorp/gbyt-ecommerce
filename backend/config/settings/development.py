from .base import *


DEBUG = True

ALLOWED_HOSTS = [
    "localhost",
    "127.0.0.1",
]


# Development email backend
EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"


# Development CORS
CORS_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

CORS_ALLOW_CREDENTIALS = True


# Local development runs over plain HTTP, so cookies cannot be Secure.
# Both origins use http://localhost:3000 by default, which is same-site.
AUTH_COOKIE_SECURE = False
AUTH_COOKIE_SAMESITE = "Lax"


# ============================================================
# CSRF
# ============================================================

CSRF_TRUSTED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

