from django.contrib.auth import get_user_model
from django.urls import reverse

from rest_framework import status
from rest_framework.test import APITestCase

from apps.catalog.models import Category, Product, ProductVariant
from apps.inventory.models import InventoryItem, InventoryLocation

from .models import CartItem


User = get_user_model()


class CartAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="cart@example.com",
            password="V3ry-Strong-Pass!2026",
        )
        self.category = Category.objects.create(name="Cart Category")
        self.product = Product.objects.create(
            name="Cart Product",
            description="Product for cart tests.",
            category=self.category,
            has_physical_item=True,
            status=Product.Status.ACTIVE,
        )
        self.variant = ProductVariant.objects.create(
            product=self.product,
            name="Default",
            sku="CART-TEST-001",
            price="5000.00",
        )
        self.location = InventoryLocation.objects.create(
            name="Cart Warehouse",
            code="CART-WH",
        )
        self.inventory = InventoryItem.objects.create(
            variant=self.variant,
            location=self.location,
            quantity=5,
        )
        self.client.force_authenticate(user=self.user)

    def test_unauthenticated_request_is_rejected(self):
        self.client.force_authenticate(user=None)
        response = self.client.get(reverse("cart"))
        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_add_update_and_remove_cart_item(self):
        response = self.client.post(
            reverse("cart-item-create"),
            {"variant": self.variant.pk, "quantity": 2},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        item_id = response.data["id"]

        response = self.client.patch(
            reverse("cart-item-detail", kwargs={"pk": item_id}),
            {"quantity": 3},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["quantity"], 3)

        cart_response = self.client.get(reverse("cart"))
        self.assertEqual(cart_response.data["item_count"], 3)

        response = self.client.delete(
            reverse("cart-item-detail", kwargs={"pk": item_id}),
        )
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(CartItem.objects.count(), 0)

    def test_cannot_add_more_than_available_stock(self):
        response = self.client.post(
            reverse("cart-item-create"),
            {"variant": self.variant.pk, "quantity": 6},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(CartItem.objects.count(), 0)

    def test_clear_cart(self):
        self.client.post(
            reverse("cart-item-create"),
            {"variant": self.variant.pk, "quantity": 1},
            format="json",
        )

        response = self.client.delete(reverse("cart"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(CartItem.objects.count(), 0)
