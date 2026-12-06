<?php

use App\Support\Builds\BuildLimits;

it('reads the limits from the config as numbers', function () {
    config(['builds.limits.width' => 12, 'builds.max_errors' => 4]);

    $limits = BuildLimits::fromConfig();

    expect($limits->width)->toBe(12)
        ->and($limits->maxErrors)->toBe(4)
        ->and($limits->blocks)->toBe(20_000)
        ->and($limits->buildsPerUser)->toBe(50);
});

it('picks up a config that changes after it was read', function () {
    $before = BuildLimits::fromConfig();

    config(['builds.limits.palette' => 8]);

    expect(BuildLimits::fromConfig()->palette)->toBe(8)
        ->and($before->palette)->toBe(32);
});

it('refuses a limit that is not a whole number', function () {
    config(['builds.limits.width' => 'wide']);

    BuildLimits::fromConfig();
})->throws(InvalidArgumentException::class);
