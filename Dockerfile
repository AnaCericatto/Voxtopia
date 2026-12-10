# syntax=docker/dockerfile:1

# The image of the demo server: Laravel served by FrankenPHP (PHP and a web server in one program).
# Build it from the project folder:  docker build -t voxtopia .
# GitHub Actions builds and publishes it (.github/workflows/image.yml).

# ---------------------------------------------------------------------------------------
# 1. PHP and the extensions Voxtopia needs.
#    pdo_pgsql = PostgreSQL, gd = resizing profile photos (WebP), intl and zip = Laravel packages.
# ---------------------------------------------------------------------------------------
FROM dunglas/frankenphp:1-php8.4 AS base

RUN install-php-extensions pdo_pgsql gd intl zip opcache bcmath

# ---------------------------------------------------------------------------------------
# 2. PHP packages, without the development tools.
# ---------------------------------------------------------------------------------------
FROM base AS vendor

RUN apt-get update \
    && apt-get install -y --no-install-recommends git unzip \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app

# The package list first: this step is cached until composer.lock changes.
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --no-interaction --prefer-dist

COPY . .
RUN composer dump-autoload --no-dev --no-scripts --optimize --classmap-authoritative

# ---------------------------------------------------------------------------------------
# 3. The scripts and styles (Vite). It needs PHP too: the Wayfinder plugin asks Laravel for
#    the list of routes while it builds.
# ---------------------------------------------------------------------------------------
FROM base AS assets

COPY --from=node:22-slim /usr/local/bin/node /usr/local/bin/node
COPY --from=node:22-slim /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm

WORKDIR /app

COPY --from=vendor /app /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci

COPY . .
RUN npm run build

# ---------------------------------------------------------------------------------------
# 4. The image that runs.
# ---------------------------------------------------------------------------------------
FROM base AS runtime

# Links the package on GitHub to the repository.
LABEL org.opencontainers.image.source="https://github.com/anacericatto/voxtopia"

ENV APP_ENV=production \
    APP_DEBUG=false \
    SERVER_NAME=":8080" \
    CADDY_GLOBAL_OPTIONS="auto_https off"

WORKDIR /app

RUN cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
COPY docker/php.ini "$PHP_INI_DIR/conf.d/zz-voxtopia.ini"

COPY --from=vendor /app /app
COPY --from=assets /app/public/build /app/public/build
COPY docker/entrypoint.sh /usr/local/bin/entrypoint
RUN chmod +x /usr/local/bin/entrypoint

# Discover the packages now, so the first request does not have to.
RUN php artisan package:discover --ansi

# The program runs as a normal user, not as root. It needs to write to these folders.
RUN mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs \
    && chown -R www-data:www-data storage bootstrap/cache public /data /config

USER www-data

EXPOSE 8080

ENTRYPOINT ["entrypoint"]
CMD ["frankenphp", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]