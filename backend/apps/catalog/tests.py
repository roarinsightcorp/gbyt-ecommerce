from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse

from rest_framework import status
from rest_framework.test import APITestCase

from .models import Category, Product, ProductMedia
from .services.bunny import BunnyStorageError, get_bunny_storage


User = get_user_model()


class CatalogAccessTests(APITestCase):
    def setUp(self):
        self.category = Category.objects.create(name="Shoes")
        self.product = Product.objects.create(
            name="Test Shoe",
            description="A test product.",
            category=self.category,
        )
        self.admin = User.objects.create_user(
            email="admin@example.com",
            password="V3ry-Strong-Pass!2026",
            role=User.Role.STAFF,
            is_staff=True,
            is_admin=True,
        )
        self.customer = User.objects.create_user(
            email="customer@example.com",
            password="V3ry-Strong-Pass!2026",
        )

    def test_public_product_list_is_accessible(self):
        response = self.client.get(reverse("product-list"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_customer_cannot_upload_media(self):
        self.client.force_authenticate(user=self.customer)
        response = self.client.post(
            reverse(
                "product-media-upload",
                kwargs={"slug": self.product.slug},
            ),
            {"url": "https://cdn.example.com/image.jpg"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_add_media_by_url(self):
        self.client.force_authenticate(user=self.admin)

        response = self.client.post(
            reverse(
                "product-media-upload",
                kwargs={"slug": self.product.slug},
            ),
            {
                "media_type": "IMAGE",
                "url": "https://cdn.example.com/image.jpg",
                "alt_text": "A test image",
                "is_primary": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        media = ProductMedia.objects.get(pk=response.data["id"])
        self.assertEqual(media.url, "https://cdn.example.com/image.jpg")
        self.assertEqual(media.storage_key, "")
        self.assertTrue(media.is_primary)

    def test_media_requires_file_or_url(self):
        self.client.force_authenticate(user=self.admin)

        response = self.client.post(
            reverse(
                "product-media-upload",
                kwargs={"slug": self.product.slug},
            ),
            {"media_type": "IMAGE"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_missing_bunny_configuration_returns_controlled_502(self):
        self.client.force_authenticate(user=self.admin)
        upload = SimpleUploadedFile(
            "photo.jpg",
            b"fake-image-bytes",
            content_type="image/jpeg",
        )

        with override_settings(
            BUNNY_STORAGE_ZONE="",
            BUNNY_STORAGE_ACCESS_KEY="",
            BUNNY_CDN_HOSTNAME="",
        ):
            response = self.client.post(
                reverse(
                    "product-media-upload",
                    kwargs={"slug": self.product.slug},
                ),
                {"file": upload, "media_type": "IMAGE"},
                format="multipart",
            )

        self.assertEqual(response.status_code, status.HTTP_502_BAD_GATEWAY)
        self.assertEqual(ProductMedia.objects.count(), 0)

    @override_settings(
        BUNNY_STORAGE_ZONE="test-zone",
        BUNNY_STORAGE_ACCESS_KEY="test-key",
        BUNNY_STORAGE_ENDPOINT="https://storage.example.com",
        BUNNY_CDN_HOSTNAME="cdn.example.com",
    )
    def test_file_upload_stores_object_key_and_cdn_url(self):
        self.client.force_authenticate(user=self.admin)
        upload = SimpleUploadedFile(
            "photo.jpg",
            b"fake-image-bytes",
            content_type="image/jpeg",
        )
        fake_response = MagicMock(ok=True, status_code=201, text="")

        with patch(
            "apps.catalog.services.bunny.requests.put",
            return_value=fake_response,
        ) as mock_put:
            response = self.client.post(
                reverse(
                    "product-media-upload",
                    kwargs={"slug": self.product.slug},
                ),
                {"file": upload, "media_type": "IMAGE"},
                format="multipart",
            )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        mock_put.assert_called_once()

        media = ProductMedia.objects.get(pk=response.data["id"])
        self.assertTrue(media.storage_key.startswith("products/"))
        self.assertTrue(media.url.startswith("https://cdn.example.com/"))
        self.assertEqual(
            mock_put.call_args.kwargs["headers"]["AccessKey"],
            "test-key",
        )

    def test_unsupported_file_type_is_rejected(self):
        self.client.force_authenticate(user=self.admin)
        upload = SimpleUploadedFile(
            "script.exe",
            b"not-an-image",
            content_type="application/x-msdownload",
        )

        response = self.client.post(
            reverse(
                "product-media-upload",
                kwargs={"slug": self.product.slug},
            ),
            {"file": upload, "media_type": "IMAGE"},
            format="multipart",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(ProductMedia.objects.count(), 0)

    @override_settings(
        BUNNY_STORAGE_ZONE="",
        BUNNY_STORAGE_ACCESS_KEY="",
        BUNNY_CDN_HOSTNAME="",
    )
    def test_bunny_client_raises_only_when_used(self):
        with self.assertRaises(BunnyStorageError):
            get_bunny_storage()
