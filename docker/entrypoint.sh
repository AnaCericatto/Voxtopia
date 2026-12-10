#!/bin/sh
# Runs when a container starts. The web server container prepares the app first;
# any other command (the scheduler) just runs.
set -e

if [ "$1" = "frankenphp" ]; then
    cd /app

    # The folder for the photos is a volume, so it may be empty the first time.
    mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs

    # public/storage -> storage/app/public (the address of the profile photos)
    php artisan storage:link --force

    # Creates and updates the tables. Safe to run again: it only does what is missing.
    php artisan migrate --force

    # Reads the settings and the route list once, not on every request.
    php artisan config:cache
    php artisan route:cache
    php artisan view:cache
    php artisan event:cache
fi

exec "$@"