from rest_framework import exceptions
from rest_framework.authentication import CSRFCheck
from rest_framework_simplejwt.authentication import JWTAuthentication


def enforce_csrf(request):
    """
    Enforce Django's CSRF validation for cookie-authenticated requests.

    DRF APIViews are CSRF-exempt by default. When authentication relies on
    cookies (which browsers attach automatically), we must explicitly run
    Django's CSRF check. Header-based clients (Authorization: Bearer ...) do
    not need CSRF because the browser never attaches that header
    automatically.
    """

    def dummy_get_response(request):  # pragma: no cover
        return None

    check = CSRFCheck(dummy_get_response)
    check.process_request(request)
    reason = check.process_view(request, None, (), {})
    if reason:
        raise exceptions.PermissionDenied(f"CSRF Failed: {reason}")


class CookieJWTAuthentication(JWTAuthentication):
    """
    JWT authentication for browser and API clients.

    Browser requests authenticate with the HttpOnly ``gbyt_access`` cookie.
    Because cookies are sent automatically by the browser, cookie-based
    authentication requires a valid CSRF token.

    The standard ``Authorization: Bearer <token>`` header remains supported
    as a fallback for API clients and development tools; header-authenticated
    requests are not vulnerable to CSRF and are therefore exempt from the
    CSRF check.
    """

    access_cookie_name = "gbyt_access"

    def authenticate(self, request):
        # Preserve normal SimpleJWT Authorization-header support first.
        header_result = super().authenticate(request)

        if header_result is not None:
            return header_result

        # Browser authentication uses the HttpOnly cookie.
        raw_token = request.COOKIES.get(self.access_cookie_name)

        if not raw_token:
            return None

        validated_token = self.get_validated_token(
            raw_token.encode("utf-8")
        )

        # Cookies are attached automatically, so require a valid CSRF token
        # for the request method when authenticating via cookie.
        enforce_csrf(request)

        return (
            self.get_user(validated_token),
            validated_token,
        )
