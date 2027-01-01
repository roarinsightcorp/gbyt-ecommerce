import re

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import override_settings
from django.urls import reverse

from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from .models import Address, CustomerProfile


User = get_user_model()

STRONG_PASSWORD = "V3ry-Strong-Pass!2026"


class AuthFlowAPITests(APITestCase):
    def setUp(self):
        self.client = APIClient(enforce_csrf_checks=True)
        self.user = User.objects.create_user(
            email="customer@example.com",
            password=STRONG_PASSWORD,
            first_name="Test",
            last_name="Customer",
        )
        CustomerProfile.objects.create(user=self.user)

    def get_csrf(self):
        response = self.client.get(reverse("csrf"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        return response.data["csrfToken"]

    def login(self, email="customer@example.com", password=STRONG_PASSWORD):
        token = self.get_csrf()
        return self.client.post(
            reverse("login"),
            {"email": email, "password": password},
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )

    def test_login_without_csrf_header_is_rejected(self):
        self.get_csrf()

        response = self.client.post(
            reverse("login"),
            {"email": self.user.email, "password": STRONG_PASSWORD},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertNotIn("gbyt_access", response.cookies)

    def test_login_with_csrf_sets_httponly_cookies(self):
        response = self.login(email="  CUSTOMER@Example.com  ")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("gbyt_access", response.cookies)
        self.assertIn("gbyt_refresh", response.cookies)

        access_cookie = response.cookies["gbyt_access"]
        refresh_cookie = response.cookies["gbyt_refresh"]

        self.assertTrue(access_cookie["httponly"])
        self.assertTrue(refresh_cookie["httponly"])
        self.assertEqual(access_cookie["path"], "/")
        self.assertEqual(refresh_cookie["path"], "/api/v1/auth/")

        me_response = self.client.get(reverse("me"))
        self.assertEqual(me_response.status_code, status.HTTP_200_OK)
        self.assertEqual(me_response.data["email"], "customer@example.com")

    def test_cookie_authenticated_unsafe_request_requires_csrf(self):
        self.assertEqual(self.login().status_code, status.HTTP_200_OK)

        response = self.client.patch(
            reverse("me"),
            {"first_name": "NoToken"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        token = self.get_csrf()
        response = self.client.patch(
            reverse("me"),
            {"first_name": "WithToken"},
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertEqual(self.user.first_name, "WithToken")

    def test_me_update_updates_phone_number(self):
        self.assertEqual(self.login().status_code, status.HTTP_200_OK)
        token = self.get_csrf()

        response = self.client.patch(
            reverse("me"),
            {"phone_number": "+2348000000000"},
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.customer_profile.refresh_from_db()
        self.assertEqual(
            self.user.customer_profile.phone_number,
            "+2348000000000",
        )

    def test_logout_succeeds_with_invalid_access_token_and_clears_cookies(self):
        self.assertEqual(self.login().status_code, status.HTTP_200_OK)
        token = self.get_csrf()

        # Simulate an expired/corrupt access token while the refresh cookie
        # is still valid.
        self.client.cookies["gbyt_access"] = "expired-access-token"

        response = self.client.post(
            reverse("logout"),
            HTTP_X_CSRFTOKEN=token,
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.cookies["gbyt_access"].value, "")
        self.assertEqual(response.cookies["gbyt_refresh"].value, "")

        refresh_response = self.client.post(
            reverse("token_refresh"),
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(
            refresh_response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_refresh_requires_csrf(self):
        self.assertEqual(self.login().status_code, status.HTTP_200_OK)

        response = self.client.post(reverse("token_refresh"))

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_register_rejects_weak_password(self):
        token = self.get_csrf()

        response = self.client.post(
            reverse("register"),
            {
                "email": "weak@example.com",
                "first_name": "Weak",
                "last_name": "Password",
                "password": "password",
                "password_confirm": "password",
            },
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("password", response.data)
        self.assertFalse(
            User.objects.filter(email="weak@example.com").exists()
        )

    def test_register_normalizes_email_and_verifies_email(self):
        token = self.get_csrf()

        response = self.client.post(
            reverse("register"),
            {
                "email": "Mixed.Case@Example.COM",
                "first_name": "New",
                "last_name": "Customer",
                "password": STRONG_PASSWORD,
                "password_confirm": STRONG_PASSWORD,
            },
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        user = User.objects.get(email="mixed.case@example.com")
        self.assertFalse(user.is_email_verified)
        self.assertEqual(len(mail.outbox), 1)

        match = re.search(
            r"uid=([^&\s]+)&token=([^\s]+)",
            mail.outbox[0].body,
        )
        self.assertIsNotNone(match)
        uid, verify_token = match.groups()

        response = self.client.post(
            reverse("verify-email"),
            {"uid": uid, "token": verify_token},
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertTrue(user.is_email_verified)

    def test_register_accepts_email_login_case_insensitively(self):
        token = self.get_csrf()
        response = self.client.post(
            reverse("register"),
            {
                "email": "CaseTest@Example.com",
                "first_name": "Case",
                "last_name": "Test",
                "password": STRONG_PASSWORD,
                "password_confirm": STRONG_PASSWORD,
            },
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        response = self.login(
            email="CASETEST@EXAMPLE.COM",
            password=STRONG_PASSWORD,
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)


class AddressDefaultTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="address@example.com",
            password=STRONG_PASSWORD,
        )
        self.client.force_authenticate(user=self.user)
        self.address = Address.objects.create(
            user=self.user,
            address_type=Address.AddressType.SHIPPING,
            first_name="Existing",
            last_name="Default",
            phone_number="08000000000",
            address_line_1="1 Default Street",
            city="Lagos",
            state="Lagos",
            country="Nigeria",
            is_default=True,
        )

    def payload(self, **overrides):
        data = {
            "address_type": Address.AddressType.SHIPPING,
            "first_name": "New",
            "last_name": "Address",
            "phone_number": "08000000001",
            "address_line_1": "2 New Street",
            "city": "Abuja",
            "state": "FCT",
            "country": "Nigeria",
            "is_default": True,
        }
        data.update(overrides)
        return data

    def test_invalid_default_address_does_not_unset_existing_default(self):
        response = self.client.post(
            reverse("address-list-create"),
            self.payload(first_name=""),
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.address.refresh_from_db()
        self.assertTrue(self.address.is_default)

    def test_creating_new_default_unsets_previous_default(self):
        response = self.client.post(
            reverse("address-list-create"),
            self.payload(),
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.address.refresh_from_db()
        self.assertFalse(self.address.is_default)

        new_address = Address.objects.get(pk=response.data["id"])
        self.assertTrue(new_address.is_default)


class AdminUserPermissionTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            email="admin@example.com",
            password=STRONG_PASSWORD,
        )
        self.customer = User.objects.create_user(
            email="plain@example.com",
            password=STRONG_PASSWORD,
        )

    def test_customer_cannot_create_staff(self):
        self.client.force_authenticate(user=self.customer)

        response = self.client.post(
            reverse("admin-create-staff"),
            {
                "email": "staff1@example.com",
                "password": STRONG_PASSWORD,
                "first_name": "Staff",
                "last_name": "One",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_create_staff_and_weak_password_is_rejected(self):
        self.client.force_authenticate(user=self.admin)

        weak = self.client.post(
            reverse("admin-create-staff"),
            {
                "email": "staff-weak@example.com",
                "password": "password",
                "first_name": "Staff",
                "last_name": "Weak",
            },
            format="json",
        )
        self.assertEqual(weak.status_code, status.HTTP_400_BAD_REQUEST)

        response = self.client.post(
            reverse("admin-create-staff"),
            {
                "email": "Staff.One@Example.com",
                "password": STRONG_PASSWORD,
                "first_name": "Staff",
                "last_name": "One",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        staff = User.objects.get(email="staff.one@example.com")
        self.assertEqual(staff.role, User.Role.STAFF)
        self.assertTrue(staff.staff_profile.employee_id.startswith("GBT-STAFF-"))


class PasswordResetFlowTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="reset.user@example.com",
            password="Old-Password-123!",
        )
        self.csrf_url = reverse("csrf")
        self.client.get(self.csrf_url)
        self.csrf_token = self.client.cookies["csrftoken"].value

    def post(self, url, data):
        return self.client.post(
            url,
            data,
            format="json",
            HTTP_X_CSRFTOKEN=self.csrf_token,
        )

    def test_request_returns_generic_message_for_unknown_email(self):
        response = self.post(
            reverse("password-reset"),
            {"email": "nobody@example.com"},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("If an account exists", response.data["message"])

    def test_reset_link_changes_password(self):
        from django.contrib.auth.tokens import default_token_generator
        from django.utils.encoding import force_bytes
        from django.utils.http import urlsafe_base64_encode

        response = self.post(
            reverse("password-reset"),
            {"email": self.user.email},
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        uid = urlsafe_base64_encode(force_bytes(self.user.pk))
        token = default_token_generator.make_token(self.user)

        confirm = self.post(
            reverse("password-reset-confirm"),
            {
                "uid": uid,
                "token": token,
                "password": "New-Strong-Password-456!",
                "password_confirm": "New-Strong-Password-456!",
            },
        )
        self.assertEqual(confirm.status_code, status.HTTP_200_OK)

        self.user.refresh_from_db()
        self.assertTrue(
            self.user.check_password("New-Strong-Password-456!")
        )

        # The same link cannot be used twice.
        reuse = self.post(
            reverse("password-reset-confirm"),
            {
                "uid": uid,
                "token": token,
                "password": "Another-Password-789!",
                "password_confirm": "Another-Password-789!",
            },
        )
        self.assertEqual(reuse.status_code, status.HTTP_400_BAD_REQUEST)


@override_settings(
    AUTH_PASSWORD_VALIDATORS=[
        {
            "NAME": (
                "django.contrib.auth.password_validation."
                "MinimumLengthValidator"
            ),
            "OPTIONS": {"min_length": 12},
        },
    ]
)
class PasswordValidatorConfigurationTests(APITestCase):
    def test_configured_minimum_length_is_used(self):
        client = APIClient(enforce_csrf_checks=True)
        token = client.get(reverse("csrf")).data["csrfToken"]

        response = client.post(
            reverse("register"),
            {
                "email": "short@example.com",
                "first_name": "Short",
                "last_name": "Password",
                "password": "Abcdefgh1!",
                "password_confirm": "Abcdefgh1!",
            },
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("password", response.data)
