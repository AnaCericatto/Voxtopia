<?php

use App\Models\User;
use Database\Seeders\DatabaseSeeder;

it('creates the test user with a known password only in the local environment', function () {
    app()->detectEnvironment(fn () => 'local');

    (new DatabaseSeeder)->setContainer(app())->run();

    expect(User::query()->where('email', 'test@example.com')->exists())->toBeTrue();
});

it('does not create the test user anywhere else', function () {
    app()->detectEnvironment(fn () => 'production');

    (new DatabaseSeeder)->setContainer(app())->run();

    expect(User::query()->where('email', 'test@example.com')->exists())->toBeFalse();
});
