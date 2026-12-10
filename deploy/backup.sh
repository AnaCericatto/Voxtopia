#!/bin/sh
# Makes a copy of the database and of the profile photos in ./backups.
# Run it on the server from this folder:  ./backup.sh
# Then download the files to your computer (see docs/deployment-demo.md).
set -eu

cd "$(dirname "$0")"
stamp=$(date +%Y%m%d-%H%M%S)
mkdir -p backups

docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "backups/voxtopia-$stamp.sql.gz"
docker compose exec -T app tar -C storage/app -czf - public > "backups/photos-$stamp.tar.gz"

# Keep the last 7 of each, so the disk does not fill up.
ls -1t backups/voxtopia-*.sql.gz 2>/dev/null | tail -n +8 | xargs -r rm --
ls -1t backups/photos-*.tar.gz 2>/dev/null | tail -n +8 | xargs -r rm --

echo "Done: backups/voxtopia-$stamp.sql.gz and backups/photos-$stamp.tar.gz"