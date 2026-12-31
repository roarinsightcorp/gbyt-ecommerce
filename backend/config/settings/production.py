from .base import *

from django.core.exceptions import ImproperlyConfigured


DEBUG = False

# Fail closed: never run production with the development fallback key.
_secret_key = os.getenv("DJANGO_SECRET_KEY", "").strip()

if (
    not _secret_key
    or _secret_key.startswith("django-insecure")
    or _secret_key == "django-insecure-development-only-change-this"
):
    raise ImproperlyConfigured(
        "DJANGO_SECRET_KEY must be set to a strong, unique value in production."
    )

SECRET_KEY = _secret_key

ALLOWED_HOSTS = [
    host.strip()
    for host in os.getenv("DJANGO_ALLOWED_HOSTS", "").split(",")
    if host.strip()
]

if not ALLOWED_HOSTS:
    raise ImproperlyConfigured(
        "DJANGO_ALLOWED_HOSTS must contain at least one host in production."
    )


# ============================================================
# SECURITY
# ============================================================

SECURE_SSL_REDIRECT = True

SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
# The SPA is served from a different origin, so the CSRF cookie must be
# sent with cross-site unsafe requests. The token itself is returned in
# the JSON body of /auth/csrf/ and sent back as the X-CSRFToken header.
CSRF_COOKIE_SAMESITE = "None"

# Authentication cookies must support the separate
# frontend/backend Railway origins.
AUTH_COOKIE_SECURE = True
AUTH_COOKIE_SAMESITE = "None"

SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")


# ============================================================
# CORS
# ============================================================

CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

CORS_ALLOW_CREDENTIALS = True


# ============================================================
# CSRF
# ============================================================

CSRF_TRUSTED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CSRF_TRUSTED_ORIGINS", "").split(",")
    if origin.strip()
]

