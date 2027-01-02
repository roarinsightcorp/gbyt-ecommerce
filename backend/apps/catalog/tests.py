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


class CatalogMediaBucketTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.category = Category.objects.create(name="Office")
        cls.product = Product.objects.create(
            name="Bucket Product",
            description="A product with legacy media.",
            category=cls.category,
            status=Product.Status.ACTIVE,
            is_active=True,
        )
        cls.media = ProductMedia.objects.create(
            product=cls.product,
            url="catalog/school-supplies.jpg",
            alt_text="School supplies",
            is_primary=True,
        )

    @override_settings(
        AWS_ENDPOINT_URL="https://t3.storageapi.dev",
        AWS_S3_BUCKET_NAME="gbyt-media-test",
        AWS_ACCESS_KEY_ID="test-access",
        AWS_SECRET_ACCESS_KEY="test-secret",
        AWS_DEFAULT_REGION="auto",
        AWS_S3_URL_STYLE="virtual",
        BUNNY_CDN_HOSTNAME="",
    )
    def test_product_detail_uses_media_proxy_url(self):
        response = self.client.get(
            reverse("product-detail", kwargs={"slug": self.product.slug})
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        media = response.data["media"][0]
        self.assertEqual(
            media["url"],
            "http://testserver/api/v1/media/catalog/school-supplies.jpg",
        )

    @override_settings(
        BUNNY_CDN_HOSTNAME="cdn.example.com",
        AWS_S3_BUCKET_NAME="",
        AWS_ACCESS_KEY_ID="",
        AWS_SECRET_ACCESS_KEY="",
    )
    def test_product_detail_falls_back_to_cdn(self):
        response = self.client.get(
            reverse("product-detail", kwargs={"slug": self.product.slug})
        )
        media = response.data["media"][0]
        self.assertEqual(
            media["url"],
            "https://cdn.example.com/catalog/school-supplies.jpg",
        )

    @override_settings(AWS_S3_BUCKET_NAME="gbyt-media-test")
    def test_media_proxy_streams_bucket_object(self):
        body = MagicMock()
        body.iter_chunks.return_value = iter([b"abc", b"def"])
        fake_client = MagicMock()
        fake_client.get_object.return_value = {
            "Body": body,
            "ContentType": "image/jpeg",
            "ContentLength": 6,
        }

        with patch(
            "apps.catalog.storage_views.get_storage_client",
            return_value=fake_client,
        ):
            response = self.client.get(
                reverse(
                    "catalog-media",
                    kwargs={"key": "catalog/school-supplies.jpg"},
                )
            )
            content = b"".join(response.streaming_content)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(content, b"abcdef")
        self.assertEqual(response["Content-Type"], "image/jpeg")
        fake_client.get_object.assert_called_once_with(
            Bucket="gbyt-media-test",
            Key="catalog/school-supplies.jpg",
        )

    def test_media_proxy_rejects_other_keys(self):
        response = self.client.get(
            reverse("catalog-media", kwargs={"key": "secrets/key.txt"})
        )
        self.assertEqual(response.status_code, 404)

        response = self.client.get("/api/v1/media/catalog/../secret.jpg")
        self.assertEqual(response.status_code, 404)

    @override_settings(AWS_S3_BUCKET_NAME="gbyt-media-test")
    def test_media_proxy_maps_missing_object_to_404(self):
        from botocore.exceptions import ClientError

        fake_client = MagicMock()
        fake_client.get_object.side_effect = ClientError(
            {
                "Error": {"Code": "NoSuchKey"},
                "ResponseMetadata": {"HTTPStatusCode": 404},
            },
            "GetObject",
        )

        with patch(
            "apps.catalog.storage_views.get_storage_client",
            return_value=fake_client,
        ):
            response = self.client.get(
                reverse("catalog-media", kwargs={"key": "catalog/missing.jpg"})
            )

        self.assertEqual(response.status_code, 404)


class SyncMediaBucketCommandTests(APITestCase):
    @override_settings(
        AWS_ENDPOINT_URL="https://t3.storageapi.dev",
        AWS_S3_BUCKET_NAME="gbyt-media-test",
        AWS_ACCESS_KEY_ID="test-access",
        AWS_SECRET_ACCESS_KEY="test-secret",
    )
    def test_command_matches_and_updates_rows(self):
        from io import StringIO

        from django.core.management import call_command

        category = Category.objects.create(name="Sync Category")
        product = Product.objects.create(
            name="Sync Product",
            category=category,
            status=Product.Status.ACTIVE,
            is_active=True,
        )
        exact = ProductMedia.objects.create(
            product=product, url="catalog/exact.jpg"
        )
        by_name = ProductMedia.objects.create(
            product=product, url="catalog/renamed.jpg"
        )
        missing = ProductMedia.objects.create(
            product=product, url="catalog/missing.jpg"
        )

        bucket_keys = [
            "catalog/exact.jpg",
            "catalog/sub/renamed.jpg",
            "catalog/unused.jpg",
        ]

        with patch(
            "apps.catalog.management.commands.sync_media_bucket."
            "list_bucket_keys",
            return_value=bucket_keys,
        ):
            dry_out = StringIO()
            call_command("sync_media_bucket", stdout=dry_out)
            self.assertIn("Dry run only", dry_out.getvalue())

            by_name.refresh_from_db()
            self.assertEqual(by_name.storage_key, "")

            apply_out = StringIO()
            call_command("sync_media_bucket", "--apply", stdout=apply_out)
            self.assertIn("catalog/unused.jpg", apply_out.getvalue())
            self.assertIn(f"#{missing.id}", apply_out.getvalue())

        exact.refresh_from_db()
        by_name.refresh_from_db()
        missing.refresh_from_db()

        self.assertEqual(exact.storage_key, "catalog/exact.jpg")
        self.assertEqual(exact.url, "catalog/exact.jpg")
        self.assertEqual(by_name.storage_key, "catalog/sub/renamed.jpg")
        self.assertEqual(by_name.storage_key, "catalog/sub/renamed.jpg")
        self.assertEqual(missing.storage_key, "")
