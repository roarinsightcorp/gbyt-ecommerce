#!/usr/bin/env bash
set -o errexit

# Scheduled job entrypoint. Run this from a Railway cron service or any
# scheduler (every 5-10 minutes). It cancels unpaid orders older than
# ORDER_PAYMENT_TIMEOUT_MINUTES and releases their reserved stock.
export DJANGO_SETTINGS_MODULE="${DJANGO_SETTINGS_MODULE:-config.settings.production}"

python manage.py cancel_expired_orders
