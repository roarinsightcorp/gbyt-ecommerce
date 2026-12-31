#!/usr/bin/env bash
set -o errexit

export DJANGO_SETTINGS_MODULE="${DJANGO_SETTINGS_MODULE:-config.settings.production}"

python manage.py migrate --noinput

exec gunicorn config.wsgi --bind "0.0.0.0:${PORT:-8000}"
