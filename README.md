# G by T Global Trading Ventures

E-commerce platform for G by T Global Trading Ventures.

## Architecture

- Frontend: Next.js (App Router) + TypeScript + Tailwind CSS
- Backend: Django + Django REST Framework
- Database: MySQL
- Payments: Paystack (initialize, verify, webhook)
- Media storage: Bunny Storage + Bunny CDN
- Static files: WhiteNoise (serves Django admin static files in production)

## Project structure

- `frontend/` — storefront, staff console, and admin interface
- `backend/` — Django REST API
- `backend/apps/` — accounts, catalog, inventory, cart, orders

## Local development

### Backend

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate        # Windows (use source .venv/bin/activate on Linux/macOS)
pip install -r requirements.txt
cp .env.example .env          # then edit the values
python manage.py migrate
python manage.py runserver
```

Set `DJANGO_SETTINGS_MODULE=config.settings.development` in `.env`.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local    # set NEXT_PUBLIC_API_URL
npm run dev
```

## Tests

```bash
cd backend
python manage.py test --settings=config.settings.test
```

The test suite uses SQLite in memory and needs no external services.

## Production deployment (Railway)

Backend (`backend/railway.toml`):

- Build: `bash build.sh` (`collectstatic`)
- Start: `bash start.sh` (`migrate`, then gunicorn)

Required backend environment variables (see `backend/.env.example`):

- `DJANGO_SETTINGS_MODULE=config.settings.production`
- `DJANGO_SECRET_KEY` — long random value; weak keys are rejected
- `DJANGO_ALLOWED_HOSTS` — comma separated backend hosts
- `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_HOST`, `MYSQL_PORT`
- `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL` — the frontend origin
- `EMAIL_BACKEND`, `DEFAULT_FROM_EMAIL` — production rejects the console
  backend and a sender address that is not a real email address
- Email delivery: Railway Free, Trial and Hobby plans block outbound SMTP.
  Use an HTTPS API backend on those plans:
  - Resend: `EMAIL_BACKEND=anymail.backends.resend.EmailBackend` and
    `RESEND_API_KEY`
  - Brevo: `EMAIL_BACKEND=anymail.backends.brevo.EmailBackend` and
    `BREVO_API_KEY`
  - `EMAIL_HOST` is not needed for these backends. On Railway Pro and above,
    SMTP also works with `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`,
    `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`,
    `EMAIL_USE_TLS`
- `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_CALLBACK_URL`
- `BUNNY_STORAGE_ZONE`, `BUNNY_STORAGE_ACCESS_KEY`, `BUNNY_STORAGE_ENDPOINT`,
  `BUNNY_CDN_HOSTNAME`
- `ORDER_PAYMENT_TIMEOUT_MINUTES` (default 30)
- `DEFAULT_SHIPPING_FEE` (flat fee for orders with physical items; default `0.00`)
- `TAX_RATE` (decimal fraction, e.g. `0.075`; default `0.00`)
- `AUTH_THROTTLE_RATE`, `WEBHOOK_THROTTLE_RATE`

Frontend: set `NEXT_PUBLIC_API_URL` to the backend URL plus `/api/v1`.

### Expired unpaid orders

Unpaid orders older than `ORDER_PAYMENT_TIMEOUT_MINUTES` are cancelled and
their reserved stock is released by a scheduled command. Run it on a
schedule (for example every 10 minutes):

```bash
cd backend
bash cron.sh
```

On Railway, create a separate cron service that uses the same repository and
environment, with:

- Build command: (none needed, or `bash build.sh`)
- Start command: `bash cron.sh`
- Cron schedule: `*/10 * * * *`

Without this schedule, unpaid orders keep stock reserved until someone runs
`python manage.py cancel_expired_orders` by hand.

## Notes

- Authentication uses HttpOnly cookie JWTs with CSRF protection.
- Checkout locks the cart and stock rows, reserves stock, and rolls back on
  failure.
- If Paystack cannot start payment, the order is cancelled and the items are
  put back in the cart.
