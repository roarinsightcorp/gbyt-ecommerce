#!/usr/bin/env bash
set -o errexit

export DJANGO_SETTINGS_MODULE="${DJANGO_SETTINGS_MODULE:-config.settings.production}"

# Migrations are executed at runtime (see start.sh), because private
# database hosts such as mysql.railway.internal are not reachable from
# Railway's build environment.
python manage.py collectstatic --no-input
