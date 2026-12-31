from rest_framework.throttling import AnonRateThrottle


class AuthRateThrottle(AnonRateThrottle):
    """Rate limit authentication endpoints (login, register, refresh)."""

    scope = "auth"
