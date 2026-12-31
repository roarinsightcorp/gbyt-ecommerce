from rest_framework.throttling import AnonRateThrottle


class WebhookRateThrottle(AnonRateThrottle):
    """Rate limit the public Paystack webhook endpoint."""

    scope = "webhook"
