from django.urls import path

from .views import (
    CheckoutView,
    OrderDetailView,
    OrderListView,
    PaymentInitializeView,
    PaymentVerifyView,
    PaystackWebhookView,
    StoreConfigView,
    StaffOrderCancelView,
    StaffOrderDetailView,
    StaffOrderListView,
    StaffOrderStatusUpdateView,
)

urlpatterns = [
    path(
        "store/config/",
        StoreConfigView.as_view(),
        name="store-config",
    ),

    path(
        "checkout/",
        CheckoutView.as_view(),
        name="checkout",
    ),

    # Customer order routes
    path(
        "orders/",
        OrderListView.as_view(),
        name="order-list",
    ),
    path(
        "orders/<str:order_number>/",
        OrderDetailView.as_view(),
        name="order-detail",
    ),

    # Staff order routes
    path(
        "staff/orders/",
        StaffOrderListView.as_view(),
        name="staff-order-list",
    ),
    path(
        "staff/orders/<str:order_number>/",
        StaffOrderDetailView.as_view(),
        name="staff-order-detail",
    ),
    path(
        "staff/orders/<str:order_number>/status/",
        StaffOrderStatusUpdateView.as_view(),
        name="staff-order-status-update",
    ),
    path(
        "staff/orders/<str:order_number>/cancel/",
        StaffOrderCancelView.as_view(),
        name="staff-order-cancel",
    ),

    # Payment routes
    path(
        "payments/initialize/",
        PaymentInitializeView.as_view(),
        name="payment-initialize",
    ),
    path(
        "payments/verify/<str:reference>/",
        PaymentVerifyView.as_view(),
        name="payment-verify",
    ),
    path(
        "payments/webhook/",
        PaystackWebhookView.as_view(),
        name="paystack-webhook",
    ),
]
