from pathlib import Path
import os

from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parent.parent.parent

load_dotenv(BASE_DIR / ".env")



# ============================================================
# CORE
# ============================================================

SECRET_KEY = os.getenv(
    "DJANGO_SECRET_KEY",
    "django-insecure-development-only-change-this",
)

DEBUG = os.getenv("DJANGO_DEBUG", "False").lower() == "true"

ALLOWED_HOSTS = []


# ============================================================
# APPLICATIONS
# ============================================================

DJANGO_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
]

THIRD_PARTY_APPS = [
    "rest_framework",
    "corsheaders",
    "rest_framework_simplejwt.token_blacklist",
    "anymail",
]

LOCAL_APPS = [
    # Our business applications will be added here.
    "apps.accounts",
    "apps.catalog",
    "apps.inventory",
    "apps.cart",
    "apps.orders",
    #".apps.users",
    #".apps.products",
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS


# ============================================================
# MIDDLEWARE
# ============================================================

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]


# ============================================================
# URL CONFIGURATION
# ============================================================

ROOT_URLCONF = "config.urls"

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"


# ============================================================
# TEMPLATES
# ============================================================

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]


# ============================================================
# DATABASE
# ============================================================

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.mysql",
        "NAME": os.getenv(
            "MYSQL_DATABASE",
            os.getenv("MYSQLDATABASE", "gbyt_ecommerce"),
        ),
        "USER": os.getenv(
            "MYSQL_USER",
            os.getenv("MYSQLUSER", "root"),
        ),
        "PASSWORD": os.getenv(
            "MYSQL_PASSWORD",
            os.getenv("MYSQLPASSWORD", ""),
        ),
        "HOST": os.getenv(
            "MYSQL_HOST",
            os.getenv("MYSQLHOST", "127.0.0.1"),
        ),
        "PORT": os.getenv(
            "MYSQL_PORT",
            os.getenv("MYSQLPORT", "3306"),
        ),
    }
}

# ============================================================
# PASSWORD VALIDATION
# ============================================================

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": (
            "django.contrib.auth.password_validation."
            "UserAttributeSimilarityValidator"
        ),
    },
    {
        "NAME": (
            "django.contrib.auth.password_validation."
            "MinimumLengthValidator"
        ),
    },
    {
        "NAME": (
            "django.contrib.auth.password_validation."
            "CommonPasswordValidator"
        ),
    },
    {
        "NAME": (
            "django.contrib.auth.password_validation."
            "NumericPasswordValidator"
        ),
    },
]


# ============================================================
# INTERNATIONALIZATION
# ============================================================

LANGUAGE_CODE = "en-us"

TIME_ZONE = "Africa/Lagos"

USE_I18N = True
USE_TZ = True


# ============================================================
# STATIC / MEDIA
# ============================================================

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# WhiteNoise serves static files (including Django admin) in production
# with DEBUG=False and gunicorn.
STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
    },
    "staticfiles": {
        "BACKEND": (
            "whitenoise.storage.CompressedManifestStaticFilesStorage"
        ),
    },
}

MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"


# ============================================================
# DEFAULT PRIMARY KEY
# ============================================================

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# ============================================================
# CORS
# ============================================================

CORS_ALLOWED_ORIGINS = []


# ============================================================
# DJANGO REST FRAMEWORK
# ============================================================

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [ 
        "apps.accounts.authentication.CookieJWTAuthentication", 
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
    ],
    "DEFAULT_PAGINATION_CLASS": (
        "rest_framework.pagination.PageNumberPagination"
    ),
    "PAGE_SIZE": 20,
    "DEFAULT_THROTTLE_RATES": {
        "auth": os.getenv("AUTH_THROTTLE_RATE", "20/min"),
        "webhook": os.getenv("WEBHOOK_THROTTLE_RATE", "120/min"),
    },
}


# ============================================================
# JWT
# ============================================================

from datetime import timedelta

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=30),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": True,
}


# ============================================================
# SECURITY DEFAULTS
# ============================================================

SECURE_BROWSER_XSS_FILTER = True
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
AUTH_USER_MODEL = "accounts.User"

PAYSTACK_SECRET_KEY = os.getenv("PAYSTACK_SECRET_KEY", "")
PAYSTACK_PUBLIC_KEY = os.getenv("PAYSTACK_PUBLIC_KEY", "")
PAYSTACK_BASE_URL = os.getenv(
    "PAYSTACK_BASE_URL",
    "https://api.paystack.co",
)
PAYSTACK_CALLBACK_URL = os.getenv(
    "PAYSTACK_CALLBACK_URL",
    "http://localhost:3000/payment/callback",
)


# ============================================================
# AUTHENTICATION COOKIES
# ============================================================

AUTH_COOKIE_SECURE = True
AUTH_COOKIE_SAMESITE = "None"  # Allow cross-site cookies for frontend/backend separation

AUTH_ACCESS_COOKIE_NAME = "gbyt_access"
AUTH_REFRESH_COOKIE_NAME = "gbyt_refresh"


# ============================================================
# BUNNY STORAGE / CDN (single media storage backend)
# ============================================================

BUNNY_STORAGE_ZONE = os.getenv("BUNNY_STORAGE_ZONE", "")

BUNNY_STORAGE_ACCESS_KEY = os.getenv("BUNNY_STORAGE_ACCESS_KEY", "")

BUNNY_STORAGE_ENDPOINT = os.getenv(
    "BUNNY_STORAGE_ENDPOINT",
    "https://storage.bunnycdn.com",
)

BUNNY_CDN_HOSTNAME = os.getenv("BUNNY_CDN_HOSTNAME", "")


# ============================================================
# RAILWAY STORAGE BUCKET (S3-compatible, private)
# ============================================================
# Legacy catalogue images (keys that start with "catalog/") live in this
# bucket. The bucket is private, so the backend serves them through the
# /api/v1/media/<key> proxy route.

AWS_ENDPOINT_URL = os.getenv(
    "AWS_ENDPOINT_URL",
    "https://t3.storageapi.dev",
)

AWS_ACCESS_KEY_ID = os.getenv("AWS_ACCESS_KEY_ID", "")

AWS_SECRET_ACCESS_KEY = os.getenv("AWS_SECRET_ACCESS_KEY", "")

AWS_S3_BUCKET_NAME = os.getenv("AWS_S3_BUCKET_NAME", "")

AWS_DEFAULT_REGION = os.getenv("AWS_DEFAULT_REGION", "auto")

AWS_S3_URL_STYLE = os.getenv("AWS_S3_URL_STYLE", "virtual")


# ============================================================
# EMAIL / FRONTEND LINKS
# ============================================================

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000").rstrip("/")

EMAIL_BACKEND = os.getenv(
    "EMAIL_BACKEND",
    "django.core.mail.backends.console.EmailBackend",
)

DEFAULT_FROM_EMAIL = os.getenv(
    "DEFAULT_FROM_EMAIL",
    "GBYT Global Links <no-reply@gbyt.local>",
)

EMAIL_HOST = os.getenv("EMAIL_HOST", "")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = os.getenv("EMAIL_USE_TLS", "True").lower() == "true"

# HTTPS email backends (django-anymail). Use these on hosts that block
# outbound SMTP, such as Railway Free, Trial and Hobby plans.
# Resend: EMAIL_BACKEND=anymail.backends.resend.EmailBackend + RESEND_API_KEY
# Brevo:  EMAIL_BACKEND=anymail.backends.brevo.EmailBackend + BREVO_API_KEY
ANYMAIL = {}

for _anymail_key in ("RESEND_API_KEY", "BREVO_API_KEY"):
    _anymail_value = os.getenv(_anymail_key, "").strip()
    if _anymail_value:
        ANYMAIL[_anymail_key] = _anymail_value


# ============================================================
# ORDERS
# ============================================================

# Unpaid orders older than this are cancelled and their reserved stock
# is released by the cancel_expired_orders management command.
ORDER_PAYMENT_TIMEOUT_MINUTES = int(
    os.getenv("ORDER_PAYMENT_TIMEOUT_MINUTES", "30")
)

# Initial flat shipping fee applied to orders containing physical items.
DEFAULT_SHIPPING_FEE = os.getenv("DEFAULT_SHIPPING_FEE", "0.00")

# Tax rate as a decimal fraction, e.g. "0.075" for 7.5%.
TAX_RATE = os.getenv("TAX_RATE", "0.00")
