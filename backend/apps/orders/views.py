from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Prefetch, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
import logging


from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsStaffUser

logger = logging.getLogger(__name__)

from .paystack import (
    OrderNotPayableError,
    PaystackClient,
    PaystackError,
    initialize_order_payment,
    verify_and_process_payment,
)
from .throttles import WebhookRateThrottle

from .models import Order, OrderItem, Payment
from .serializers import (
    CheckoutSerializer,
    OrderSerializer,
    StaffOrderSerializer,
    StaffOrderStatusSerializer,
)
from .services import (
    cancel_order,
    create_checkout_order,
    restore_cart_from_order,
)


class StoreConfigView(APIView):
    """Public store settings the checkout needs to show correct totals."""

    permission_classes = []
    authentication_classes = []

    def get(self, request):
        from decimal import Decimal, ROUND_HALF_UP
        from django.conf import settings

        shipping_fee = Decimal(str(settings.DEFAULT_SHIPPING_FEE)).quantize(
            Decimal("0.01"),
            rounding=ROUND_HALF_UP,
        )

        return Response(
            {
                "currency": "NGN",
                "shipping_fee": str(shipping_fee),
                "tax_rate": str(settings.TAX_RATE),
            },
            status=status.HTTP_200_OK,
        )


class CheckoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = CheckoutSerializer(
            data=request.data
        )

        serializer.is_valid(
            raise_exception=True
        )

        try:
            order, payment = create_checkout_order(
                user=request.user,
                shipping_address_id=serializer.validated_data.get(
                    "shipping_address_id"
                ),
                customer_note=serializer.validated_data.get(
                    "customer_note",
                    "",
                ),
            )

        except DjangoValidationError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        order = (
            Order.objects
            .prefetch_related(
                Prefetch(
                    "items",
                    queryset=OrderItem.objects.all(),
                ),
            )
            .select_related("payment")
            .get(pk=order.pk)
        )

        return Response(
            OrderSerializer(order).data,
            status=status.HTTP_201_CREATED,
        )


class OrderListView(ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = OrderSerializer

    def get_queryset(self):
        return (
            Order.objects
            .filter(user=self.request.user)
            .select_related("payment")
            .prefetch_related("items")
        )


class OrderDetailView(RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = OrderSerializer

    def get_queryset(self):
        return (
            Order.objects
            .filter(user=self.request.user)
            .select_related("payment")
            .prefetch_related("items")
        )

    lookup_field = "order_number"
    
class PaymentInitializeView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        order_number = request.data.get("order_number")

        if not order_number:
            return Response(
                {
                    "detail": "order_number is required."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            order = (
                Order.objects
                .select_related("payment", "user")
                .get(
                    order_number=order_number,
                    user=request.user,
                )
            )
        except Order.DoesNotExist:
            return Response(
                {
                    "detail": "Order not found."
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        if order.payment_status == Order.PaymentStatus.PAID:
            return Response(
                {
                    "detail": "This order has already been paid."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            payment = initialize_order_payment(order)

        except PaystackError as exc:
            logger.exception(
                "Paystack initialization failed for order %s: %s",
                order.order_number,
                exc,
            )

            # Payment could not start. Cancel the unpaid order (release
            # reserved stock) and put the items back in the cart so the
            # customer can try again.
            try:
                restore_cart_from_order(order)
                cancel_order(
                    order,
                    reason="Payment initialization failed.",
                )
            except Exception:
                logger.exception(
                    "Failed to roll back order %s after payment "
                    "initialization error.",
                    order.order_number,
                )

            return Response(
                {
                    "detail": str(exc)
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        except Exception:
            logger.exception(
                "Unexpected error initializing payment "
                "for order %s.",
                order.order_number,
            )

            return Response(
                {
                    "detail": (
                        "An unexpected error occurred while "
                        "initializing payment."
                    )
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {
                "order_number": order.order_number,
                "payment_reference": payment.reference,
                "authorization_url": payment.authorization_url,
                "access_code": payment.access_code,
                "amount": payment.amount,
                "currency": payment.currency,
            },
            status=status.HTTP_200_OK,
        )
        
class PaymentVerifyView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, reference):
        from .models import Payment

        try:
            payment = (
                Payment.objects
                .select_related("order")
                .get(
                    reference=reference,
                    order__user=request.user,
                )
            )
        except Payment.DoesNotExist:
            return Response(
                {
                    "detail": "Payment not found."
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        try:
            order, payment, gateway_data = (
                verify_and_process_payment(reference)
            )
        except PaystackError as exc:
            return Response(
                {
                    "detail": str(exc)
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        except Exception:
            return Response(
                {
                    "detail": (
                        "Unable to verify payment at this time."
                    )
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {
                "order_number": order.order_number,
                "payment_reference": payment.reference,
                "payment_status": payment.status,
                "order_status": order.status,
                "gateway_status": gateway_data.get("status"),
            },
            status=status.HTTP_200_OK,
        )
        
        
class PaystackWebhookView(APIView):
    """
    Paystack webhook endpoint.

    This endpoint is intentionally public because Paystack
    must be able to reach it.

    Security comes from HMAC SHA512 signature verification.
    """

    authentication_classes = []
    permission_classes = []
    throttle_classes = [WebhookRateThrottle]

    def post(self, request):
        signature = request.headers.get(
            "x-paystack-signature"
        )

        try:
            client = PaystackClient()
        except PaystackError:
            return Response(
                {
                    "detail": "Paystack is not configured."
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        if not client.verify_webhook_signature(
            request.body,
            signature,
        ):
            return Response(
                {
                    "detail": "Invalid signature."
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        event = request.data

        event_name = event.get("event")
        event_data = event.get("data") or {}

        if event_name == "charge.success":
            reference = event_data.get("reference")

            if not reference:
                return Response(
                    {
                        "detail": "Missing payment reference."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            try:
                verify_and_process_payment(reference)
            except Payment.DoesNotExist:
                logger.warning(
                    "Received Paystack webhook for unknown "
                    "payment reference: %s",
                    reference,
                )

                # Return 200 so Paystack does not keep retrying
                # an event that belongs to another system.
                return Response(
                    {"status": True},
                    status=status.HTTP_200_OK,
                )

            except OrderNotPayableError:
                # A late payment landed on a cancelled/refunded order.
                # Acknowledge the webhook (retrying cannot succeed) and
                # leave the order untouched; the payment needs a manual
                # refund in the Paystack dashboard.
                logger.critical(
                    "Payment received for cancelled/refunded order. "
                    "Manual refund required. Payment reference: %s",
                    reference,
                )

                return Response(
                    {"status": True},
                    status=status.HTTP_200_OK,
                )

            except PaystackError:
                logger.exception(
                    "Paystack webhook payment processing failed."
                )

                return Response(
                    {
                        "detail": "Payment processing failed."
                    },
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )

        return Response(
            {
                "status": True
            },
            status=status.HTTP_200_OK,
        )
# ---------------------------------------------------------------------
# Staff order management
# ---------------------------------------------------------------------


class StaffOrderListView(ListAPIView):
    """
    List all customer orders for authorized staff.
    """

    permission_classes = [IsStaffUser]
    serializer_class = StaffOrderSerializer

    def get_queryset(self):
        queryset = (
            Order.objects
            .select_related("user", "payment")
            .prefetch_related("items")
            .all()
        )

        order_status = (
            self.request.query_params.get("status", "").strip().upper()
        )
        payment_status = (
            self.request.query_params.get("payment_status", "")
            .strip()
            .upper()
        )
        search = self.request.query_params.get("search", "").strip()

        if order_status:
            if order_status not in Order.Status.values:
                raise ValidationError(
                    {"status": "Invalid order status filter."}
                )
            queryset = queryset.filter(status=order_status)

        if payment_status:
            if payment_status not in Order.PaymentStatus.values:
                raise ValidationError(
                    {
                        "payment_status": (
                            "Invalid payment status filter."
                        )
                    }
                )
            queryset = queryset.filter(
                payment_status=payment_status
            )

        if search:
            queryset = queryset.filter(
                Q(order_number__icontains=search)
                | Q(user__email__icontains=search)
                | Q(user__first_name__icontains=search)
                | Q(user__last_name__icontains=search)
            )

        return queryset


class StaffOrderDetailView(RetrieveAPIView):
    """
    Retrieve any customer order for authorized staff.
    """

    permission_classes = [IsStaffUser]
    serializer_class = StaffOrderSerializer
    lookup_field = "order_number"

    def get_queryset(self):
        return (
            Order.objects
            .select_related("user", "payment")
            .prefetch_related("items")
        )


class StaffOrderStatusUpdateView(APIView):
    """
    Update order fulfilment status without changing payment
    or inventory records.

    Allowed transitions:
        PAID -> PROCESSING   (legacy orders created before auto-processing)
        PROCESSING -> SHIPPED
        SHIPPED -> DELIVERED
    """

    permission_classes = [IsStaffUser]

    def patch(self, request, order_number):
        serializer = StaffOrderStatusSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        requested_status = serializer.validated_data["status"]

        allowed_transitions = {
            Order.Status.PAID: Order.Status.PROCESSING,
            Order.Status.PROCESSING: Order.Status.SHIPPED,
            Order.Status.SHIPPED: Order.Status.DELIVERED,
        }

        with transaction.atomic():
            order = get_object_or_404(
                Order.objects.select_for_update(),
                order_number=order_number,
            )

            expected_status = allowed_transitions.get(
                order.status
            )

            if expected_status != requested_status:
                raise ValidationError({
                    "status": (
                        f"Cannot change order status from "
                        f"{order.status} to {requested_status}."
                    )
                })

            now = timezone.now()
            update_fields = ["status", "updated_at"]

            order.status = requested_status

            if requested_status == Order.Status.SHIPPED:
                order.shipped_at = now
                order.shipped_by = request.user
                update_fields.extend(["shipped_at", "shipped_by"])

            if requested_status == Order.Status.DELIVERED:
                order.delivered_at = now
                order.delivered_by = request.user
                update_fields.extend(["delivered_at", "delivered_by"])

            order.save(update_fields=update_fields)

        order = (
            Order.objects
            .select_related("user", "payment")
            .prefetch_related("items")
            .get(pk=order.pk)
        )

        return Response(
            StaffOrderSerializer(order).data,
            status=status.HTTP_200_OK,
        )


class StaffOrderCancelView(APIView):
    """
    Cancel an unpaid order and release its reserved inventory.
    """

    permission_classes = [IsStaffUser]

    def post(self, request, order_number):
        with transaction.atomic():
            order = get_object_or_404(
                Order.objects.select_for_update(),
                order_number=order_number,
            )

            if order.status != Order.Status.PENDING_PAYMENT:
                raise ValidationError({
                    "status": (
                        "Only unpaid orders awaiting payment can be "
                        "cancelled."
                    )
                })

            reason = str(request.data.get("reason", "")).strip()

            try:
                cancel_order(order, reason=reason)
            except DjangoValidationError as exc:
                raise ValidationError({"detail": str(exc)}) from exc

        order = (
            Order.objects
            .select_related("user", "payment")
            .prefetch_related("items")
            .get(pk=order.pk)
        )

        return Response(
            StaffOrderSerializer(order).data,
            status=status.HTTP_200_OK,
        )
