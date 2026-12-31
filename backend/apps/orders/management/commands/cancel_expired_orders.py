from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.orders.models import Order
from apps.orders.services import cancel_order


class Command(BaseCommand):
    help = (
        "Cancel unpaid orders older than ORDER_PAYMENT_TIMEOUT_MINUTES "
        "and release their reserved inventory."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--minutes",
            type=int,
            default=None,
            help="Override ORDER_PAYMENT_TIMEOUT_MINUTES for this run.",
        )

    def handle(self, *args, **options):
        timeout_minutes = (
            options["minutes"]
            if options["minutes"] is not None
            else settings.ORDER_PAYMENT_TIMEOUT_MINUTES
        )
        cutoff = timezone.now() - timedelta(minutes=timeout_minutes)

        expired_orders = Order.objects.filter(
            status=Order.Status.PENDING_PAYMENT,
            payment_status=Order.PaymentStatus.PENDING,
            created_at__lt=cutoff,
        ).order_by("id")

        cancelled_count = 0

        for order in expired_orders:
            try:
                cancel_order(
                    order,
                    reason=(
                        "Order payment timed out after "
                        f"{timeout_minutes} minutes."
                    ),
                )
                cancelled_count += 1
            except Exception as exc:  # pragma: no cover - defensive logging
                self.stderr.write(
                    f"Failed to cancel order {order.order_number}: {exc}"
                )

        self.stdout.write(
            self.style.SUCCESS(
                f"Cancelled {cancelled_count} expired unpaid order(s)."
            )
        )
