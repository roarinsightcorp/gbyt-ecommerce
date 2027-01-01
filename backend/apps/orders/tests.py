from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse

from rest_framework import status
from rest_framework.test import APITestCase

from .models import Order, Payment


User = get_user_model()


class StaffOrderAPITests(APITestCase):
    def setUp(self):
        self.staff = User.objects.create_user(
            email="staff.orders@example.com",
            password="TestPassword123!",
            first_name="Order",
            last_name="Staff",
            role="STAFF",
            is_staff=True,
        )

        self.customer = User.objects.create_user(
            email="customer.orders@example.com",
            password="TestPassword123!",
            first_name="Jane",
            last_name="Customer",
        )

        self.other_customer = User.objects.create_user(
            email="other.customer@example.com",
            password="TestPassword123!",
        )

        self.order = Order.objects.create(
            order_number="GBYT-STAFF-001",
            user=self.customer,
            status=Order.Status.PROCESSING,
            payment_status=Order.PaymentStatus.PAID,
            currency="NGN",
            total_amount=Decimal("25000.00"),
            shipping_first_name="Jane",
            shipping_last_name="Customer",
            shipping_city="Lagos",
            shipping_country="Nigeria",
        )

        self.other_order = Order.objects.create(
            order_number="GBYT-STAFF-002",
            user=self.other_customer,
            status=Order.Status.PENDING_PAYMENT,
            payment_status=Order.PaymentStatus.PENDING,
            currency="NGN",
            total_amount=Decimal("15000.00"),
        )

        self.payment = Payment.objects.create(
            order=self.order,
            reference="PAY-STAFF-TEST-001",
            provider="PAYSTACK",
            status=Payment.Status.SUCCESS,
            amount=Decimal("25000.00"),
            currency="NGN",
            authorization_url="https://example.com/secret-payment-url",
            access_code="secret-access-code",
            gateway_response={"secret": "gateway-data"},
        )

        self.list_url = reverse("staff-order-list")
        self.detail_url = reverse(
            "staff-order-detail",
            kwargs={"order_number": self.order.order_number},
        )
        self.status_url = reverse(
            "staff-order-status-update",
            kwargs={"order_number": self.order.order_number},
        )

    def test_staff_can_list_all_customer_orders(self):
        self.client.force_authenticate(user=self.staff)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        returned_numbers = {
            item["order_number"]
            for item in response.data["results"]
        }

        self.assertIn(self.order.order_number, returned_numbers)
        self.assertIn(self.other_order.order_number, returned_numbers)

    def test_staff_can_retrieve_order_with_customer_summary(self):
        self.client.force_authenticate(user=self.staff)

        response = self.client.get(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["customer"]["email"],
            self.customer.email,
        )
        self.assertEqual(
            response.data["customer"]["first_name"],
            "Jane",
        )

    def test_staff_response_does_not_expose_payment_credentials(self):
        self.client.force_authenticate(user=self.staff)

        response = self.client.get(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        payment_data = response.data["payment"]

        self.assertIn("reference", payment_data)
        self.assertIn("status", payment_data)
        self.assertNotIn("authorization_url", payment_data)
        self.assertNotIn("access_code", payment_data)
        self.assertNotIn("gateway_response", payment_data)

    def test_customer_cannot_access_staff_order_list(self):
        self.client.force_authenticate(user=self.customer)

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_customer_cannot_access_staff_order_detail(self):
        self.client.force_authenticate(user=self.customer)

        response = self.client.get(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_customer_cannot_update_staff_order_status(self):
        self.client.force_authenticate(user=self.customer)

        response = self.client.patch(
            self.status_url,
            {"status": Order.Status.SHIPPED},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_staff_can_ship_processing_order(self):
        self.client.force_authenticate(user=self.staff)

        response = self.client.patch(
            self.status_url,
            {"status": Order.Status.SHIPPED},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.order.refresh_from_db()

        self.assertEqual(
            self.order.status,
            Order.Status.SHIPPED,
        )
        self.assertEqual(
            self.order.payment_status,
            Order.PaymentStatus.PAID,
        )

    def test_staff_can_deliver_shipped_order(self):
        self.order.status = Order.Status.SHIPPED
        self.order.save(update_fields=["status"])

        self.client.force_authenticate(user=self.staff)

        response = self.client.patch(
            self.status_url,
            {"status": Order.Status.DELIVERED},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.order.refresh_from_db()

        self.assertEqual(
            self.order.status,
            Order.Status.DELIVERED,
        )

    def test_staff_cannot_skip_fulfilment_transition(self):
        self.client.force_authenticate(user=self.staff)

        response = self.client.patch(
            self.status_url,
            {"status": Order.Status.DELIVERED},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.order.refresh_from_db()

        self.assertEqual(
            self.order.status,
            Order.Status.PROCESSING,
        )

    def test_staff_cannot_change_payment_status(self):
        self.client.force_authenticate(user=self.staff)

        response = self.client.patch(
            self.status_url,
            {"payment_status": Order.PaymentStatus.REFUNDED},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.order.refresh_from_db()

        self.assertEqual(
            self.order.payment_status,
            Order.PaymentStatus.PAID,
        )

    def test_customer_order_list_remains_scoped_to_customer(self):
        self.client.force_authenticate(user=self.customer)

        response = self.client.get(reverse("order-list"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        returned_numbers = {
            item["order_number"]
            for item in response.data["results"]
        }

        self.assertIn(self.order.order_number, returned_numbers)
        self.assertNotIn(self.other_order.order_number, returned_numbers)


# ---------------------------------------------------------------------
# Checkout, payment, cancellation and webhook integrity tests
# ---------------------------------------------------------------------

from datetime import timedelta
from unittest.mock import patch

from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.management import call_command
from django.test import override_settings
from django.utils import timezone

from apps.accounts.models import Address
from apps.cart.services import add_to_cart
from apps.catalog.models import Category, Product, ProductVariant
from apps.inventory.models import InventoryItem, InventoryLocation
from apps.inventory.services import reserve_stock

from .paystack import (
    OrderNotPayableError,
    PaystackError,
    initialize_order_payment,
    process_successful_payment,
)
from .services import cancel_order, create_checkout_order


class OrderIntegrityTestMixin:
    def build_catalog(self, quantity=10, price="1000.00", sku="ORD-TEST-001"):
        self.category = Category.objects.create(name=f"Category {sku}")
        self.product = Product.objects.create(
            name=f"Product {sku}",
            description="Product for order tests.",
            category=self.category,
            has_physical_item=True,
            status=Product.Status.ACTIVE,
        )
        self.variant = ProductVariant.objects.create(
            product=self.product,
            name="Default",
            sku=sku,
            price=price,
        )
        self.location = InventoryLocation.objects.create(
            name=f"Warehouse {sku}",
            code=f"WH-{sku}",
        )
        self.inventory = InventoryItem.objects.create(
            variant=self.variant,
            location=self.location,
            quantity=quantity,
        )

        self.customer = User.objects.create_user(
            email=f"buyer-{sku.lower()}@example.com",
            password="V3ry-Strong-Pass!2026",
        )
        self.address = Address.objects.create(
            user=self.customer,
            address_type=Address.AddressType.SHIPPING,
            first_name="Buyer",
            last_name="One",
            phone_number="08000000000",
            address_line_1="1 Test Street",
            city="Lagos",
            state="Lagos",
            country="Nigeria",
        )

    def make_checkout(self, quantity=2):
        add_to_cart(self.customer, self.variant.pk, quantity)
        return create_checkout_order(
            self.customer,
            shipping_address_id=self.address.pk,
        )

    def gateway_data(self, payment, order, **overrides):
        data = {
            "status": "success",
            "reference": payment.reference,
            "amount": int(Decimal(order.total_amount) * 100),
            "currency": "NGN",
        }
        data.update(overrides)
        return data


class CheckoutIntegrityTests(OrderIntegrityTestMixin, APITestCase):
    def setUp(self):
        self.build_catalog()

    def test_checkout_reserves_stock_and_clears_cart(self):
        order, payment = self.make_checkout(quantity=3)

        self.inventory.refresh_from_db()
        self.assertEqual(self.inventory.reserved_quantity, 3)
        self.assertEqual(self.inventory.quantity, 10)
        self.assertEqual(order.status, Order.Status.PENDING_PAYMENT)
        self.assertEqual(order.subtotal, Decimal("3000.00"))
        self.assertEqual(order.items.count(), 1)
        self.assertFalse(
            self.customer.cart.items.exists()
        )

    def test_second_checkout_is_rejected_when_cart_is_empty(self):
        self.client.force_authenticate(user=self.customer)
        add_to_cart(self.customer, self.variant.pk, 1)

        first = self.client.post(
            reverse("checkout"),
            {"shipping_address_id": self.address.pk},
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)

        second = self.client.post(
            reverse("checkout"),
            {"shipping_address_id": self.address.pk},
            format="json",
        )
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Order.objects.count(), 1)
        self.inventory.refresh_from_db()
        self.assertEqual(self.inventory.reserved_quantity, 1)

    def test_insufficient_stock_rolls_back_order_and_preserves_cart(self):
        add_to_cart(self.customer, self.variant.pk, 5)
        reserve_stock(
            inventory_item_id=self.inventory.pk,
            quantity=6,
            reference="OTHER-ORDER",
        )

        with self.assertRaises(DjangoValidationError):
            create_checkout_order(
                self.customer,
                shipping_address_id=self.address.pk,
            )

        self.assertEqual(Order.objects.count(), 0)
        self.assertTrue(
            self.customer.cart.items.filter(
                variant=self.variant,
                quantity=5,
            ).exists()
        )
        self.inventory.refresh_from_db()
        self.assertEqual(self.inventory.reserved_quantity, 6)

    def test_physical_order_requires_shipping_address(self):
        add_to_cart(self.customer, self.variant.pk, 1)

        with self.assertRaises(DjangoValidationError):
            create_checkout_order(self.customer)

        self.assertEqual(Order.objects.count(), 0)

    @override_settings(
        DEFAULT_SHIPPING_FEE="500.00",
        TAX_RATE="0.075",
    )
    def test_checkout_applies_configured_shipping_and_tax(self):
        order, _ = self.make_checkout(quantity=2)

        self.assertEqual(order.subtotal, Decimal("2000.00"))
        self.assertEqual(order.shipping_fee, Decimal("500.00"))
        self.assertEqual(order.tax_amount, Decimal("150.00"))
        self.assertEqual(order.total_amount, Decimal("2650.00"))

    def test_successful_payment_finalizes_inventory_once(self):
        order, payment = self.make_checkout(quantity=2)
        gateway = self.gateway_data(payment, order)

        process_successful_payment(
            payment=payment,
            gateway_data=gateway,
        )

        order.refresh_from_db()
        payment.refresh_from_db()
        self.inventory.refresh_from_db()

        self.assertEqual(order.payment_status, Order.PaymentStatus.PAID)
        self.assertEqual(order.status, Order.Status.PROCESSING)
        self.assertEqual(payment.status, Payment.Status.SUCCESS)
        self.assertEqual(self.inventory.quantity, 8)
        self.assertEqual(self.inventory.reserved_quantity, 0)

        # Duplicate webhook.
        process_successful_payment(
            payment=payment,
            gateway_data=gateway,
        )

        self.inventory.refresh_from_db()
        self.assertEqual(self.inventory.quantity, 8)
        self.assertEqual(self.inventory.reserved_quantity, 0)

    def test_payment_amount_mismatch_is_rejected(self):
        order, payment = self.make_checkout(quantity=1)
        gateway = self.gateway_data(
            payment,
            order,
            amount=int(Decimal(order.total_amount) * 100) - 1,
        )

        with self.assertRaises(PaystackError):
            process_successful_payment(
                payment=payment,
                gateway_data=gateway,
            )

        order.refresh_from_db()
        self.inventory.refresh_from_db()
        self.assertEqual(
            order.payment_status,
            Order.PaymentStatus.PENDING,
        )
        self.assertEqual(self.inventory.reserved_quantity, 1)
        self.assertEqual(self.inventory.quantity, 10)

    def test_cancelled_order_cannot_be_paid(self):
        order, payment = self.make_checkout(quantity=2)
        cancel_order(order, reason="Customer cancelled.")

        order.refresh_from_db()
        self.inventory.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CANCELLED)
        self.assertEqual(self.inventory.reserved_quantity, 0)

        with self.assertRaises(OrderNotPayableError):
            process_successful_payment(
                payment=payment,
                gateway_data=self.gateway_data(payment, order),
            )

        order.refresh_from_db()
        payment.refresh_from_db()
        self.inventory.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CANCELLED)
        self.assertEqual(
            order.payment_status,
            Order.PaymentStatus.PENDING,
        )
        self.assertEqual(payment.status, Payment.Status.PENDING)
        self.assertEqual(self.inventory.quantity, 10)
        self.assertEqual(self.inventory.reserved_quantity, 0)

    def test_paid_order_cannot_be_cancelled_as_unpaid(self):
        order, payment = self.make_checkout(quantity=1)
        process_successful_payment(
            payment=payment,
            gateway_data=self.gateway_data(payment, order),
        )

        with self.assertRaises(DjangoValidationError):
            cancel_order(order)

        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.PROCESSING)

    @override_settings(PAYSTACK_SECRET_KEY="sk_test_dummy")
    def test_initialize_payment_rejects_cancelled_order(self):
        order, _ = self.make_checkout(quantity=1)
        order = cancel_order(order)

        with self.assertRaises(OrderNotPayableError):
            initialize_order_payment(order)

    @override_settings(ORDER_PAYMENT_TIMEOUT_MINUTES=30)
    def test_cancel_expired_orders_releases_stock(self):
        order, _ = self.make_checkout(quantity=4)
        Order.objects.filter(pk=order.pk).update(
            created_at=timezone.now() - timedelta(minutes=120)
        )

        call_command("cancel_expired_orders")

        order.refresh_from_db()
        self.inventory.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CANCELLED)
        self.assertIsNotNone(order.cancelled_at)
        self.assertEqual(self.inventory.reserved_quantity, 0)
        self.assertEqual(self.inventory.quantity, 10)

    @override_settings(ORDER_PAYMENT_TIMEOUT_MINUTES=30)
    def test_recent_pending_order_is_not_expired(self):
        order, _ = self.make_checkout(quantity=1)

        call_command("cancel_expired_orders")

        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.PENDING_PAYMENT)
        self.inventory.refresh_from_db()
        self.assertEqual(self.inventory.reserved_quantity, 1)

    @override_settings(PAYSTACK_SECRET_KEY="sk_test_dummy")
    def test_webhook_rejects_invalid_signature(self):
        order, payment = self.make_checkout(quantity=1)

        with patch(
            "apps.orders.views.PaystackClient.verify_webhook_signature",
            return_value=False,
        ):
            response = self.client.post(
                reverse("paystack-webhook"),
                {
                    "event": "charge.success",
                    "data": {"reference": payment.reference},
                },
                format="json",
                HTTP_X_PAYSTACK_SIGNATURE="bad",
            )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.PENDING_PAYMENT)

    @override_settings(PAYSTACK_SECRET_KEY="sk_test_dummy")
    def test_late_webhook_for_cancelled_order_is_acknowledged_without_changes(
        self,
    ):
        order, payment = self.make_checkout(quantity=2)
        cancel_order(order)

        with patch(
            "apps.orders.views.PaystackClient.verify_webhook_signature",
            return_value=True,
        ), patch(
            "apps.orders.paystack.PaystackClient.verify_transaction",
            return_value={
                "data": self.gateway_data(payment, order)
            },
        ):
            response = self.client.post(
                reverse("paystack-webhook"),
                {
                    "event": "charge.success",
                    "data": {"reference": payment.reference},
                },
                format="json",
                HTTP_X_PAYSTACK_SIGNATURE="valid",
            )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        payment.refresh_from_db()
        self.inventory.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CANCELLED)
        self.assertEqual(
            order.payment_status,
            Order.PaymentStatus.PENDING,
        )
        self.assertEqual(payment.status, Payment.Status.PENDING)
        self.assertEqual(self.inventory.quantity, 10)
        self.assertEqual(self.inventory.reserved_quantity, 0)


class StoreConfigTests(APITestCase):
    @override_settings(
        DEFAULT_SHIPPING_FEE="500.00",
        TAX_RATE="0.075",
    )
    def test_store_config_is_public_and_matches_settings(self):
        response = self.client.get(reverse("store-config"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["shipping_fee"], "500.00")
        self.assertEqual(response.data["tax_rate"], "0.075")


class PaymentInitializeRollbackTests(OrderIntegrityTestMixin, APITestCase):
    def setUp(self):
        self.build_catalog()

    @override_settings(PAYSTACK_SECRET_KEY="sk_test_dummy")
    def test_payment_init_failure_cancels_order_and_restores_cart(self):
        self.client.force_authenticate(user=self.customer)
        add_to_cart(self.customer, self.variant.pk, 2)

        with patch(
            "apps.orders.paystack.PaystackClient.initialize_transaction",
            side_effect=PaystackError("Paystack is down."),
        ):
            response = self.client.post(
                reverse("checkout"),
                {"shipping_address_id": self.address.pk},
                format="json",
            )
            self.assertEqual(
                response.status_code,
                status.HTTP_201_CREATED,
            )
            order_number = response.data["order_number"]

            init_response = self.client.post(
                reverse("payment-initialize"),
                {"order_number": order_number},
                format="json",
            )

        self.assertEqual(
            init_response.status_code,
            status.HTTP_502_BAD_GATEWAY,
        )

        order = Order.objects.get(order_number=order_number)
        self.assertEqual(order.status, Order.Status.CANCELLED)

        self.inventory.refresh_from_db()
        self.assertEqual(self.inventory.reserved_quantity, 0)
        self.assertEqual(self.inventory.quantity, 10)

        self.assertTrue(
            self.customer.cart.items.filter(
                variant=self.variant,
                quantity=2,
            ).exists()
        )


class StaffOrderLifecycleTests(OrderIntegrityTestMixin, APITestCase):
    def setUp(self):
        self.build_catalog()
        self.staff = User.objects.create_user(
            email="lifecycle.staff@example.com",
            password="V3ry-Strong-Pass!2026",
            role=User.Role.STAFF,
            is_staff=True,
        )
        self.client.force_authenticate(user=self.staff)

    def test_staff_can_cancel_unpaid_order_and_release_stock(self):
        order, _ = self.make_checkout(quantity=2)
        url = reverse(
            "staff-order-cancel",
            kwargs={"order_number": order.order_number},
        )

        response = self.client.post(
            url,
            {"reason": "Out of stock"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.inventory.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CANCELLED)
        self.assertEqual(self.inventory.reserved_quantity, 0)

    def test_customer_cannot_cancel_order_via_staff_endpoint(self):
        order, _ = self.make_checkout(quantity=1)
        self.client.force_authenticate(user=self.customer)

        response = self.client.post(
            reverse(
                "staff-order-cancel",
                kwargs={"order_number": order.order_number},
            ),
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_staff_cannot_cancel_paid_order(self):
        order, payment = self.make_checkout(quantity=1)
        process_successful_payment(
            payment=payment,
            gateway_data=self.gateway_data(payment, order),
        )

        response = self.client.post(
            reverse(
                "staff-order-cancel",
                kwargs={"order_number": order.order_number},
            ),
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.PROCESSING)

    def test_full_lifecycle_records_audit_fields(self):
        order, payment = self.make_checkout(quantity=1)
        process_successful_payment(
            payment=payment,
            gateway_data=self.gateway_data(payment, order),
        )
        status_url = reverse(
            "staff-order-status-update",
            kwargs={"order_number": order.order_number},
        )

        # Simulate a legacy order stuck in PAID status.
        Order.objects.filter(pk=order.pk).update(status=Order.Status.PAID)

        response = self.client.patch(
            status_url,
            {"status": Order.Status.PROCESSING},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        response = self.client.patch(
            status_url,
            {"status": Order.Status.SHIPPED},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertIsNotNone(order.shipped_at)
        self.assertEqual(order.shipped_by_id, self.staff.pk)

        response = self.client.patch(
            status_url,
            {"status": Order.Status.DELIVERED},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.DELIVERED)
        self.assertIsNotNone(order.delivered_at)
        self.assertEqual(order.delivered_by_id, self.staff.pk)

    def test_staff_list_rejects_invalid_status_filter(self):
        response = self.client.get(
            reverse("staff-order-list"),
            {"status": "NOT_A_STATUS"},
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_staff_list_rejects_invalid_payment_status_filter(self):
        response = self.client.get(
            reverse("staff-order-list"),
            {"payment_status": "BOGUS"},
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
