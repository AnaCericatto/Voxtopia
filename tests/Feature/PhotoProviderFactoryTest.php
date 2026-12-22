<?php

use App\Support\Ai\FakePhotoScenario;
use App\Support\Ai\FakePhotoToPlanProvider;
use App\Support\Ai\PhotoProviderException;
use App\Support\Ai\PhotoProviderFactory;
use App\Support\Ai\PhotoToPlanProvider;

it('uses the fake provider when the config says fake', function () {
    config(['ai.provider' => 'fake']);

    expect(PhotoProviderFactory::fromConfig())->toBeInstanceOf(FakePhotoToPlanProvider::class);
});

it('gives the fake the scenario of the config', function () {
    config(['ai.provider' => 'fake', 'ai.fake.scenario' => 'refused']);

    $provider = PhotoProviderFactory::fromConfig();

    expect(fn () => $provider->planFrom(fakePhoto()))->toThrow(PhotoProviderException::class, 'refuse');
});

it('refuses a scenario it does not know', function () {
    config(['ai.provider' => 'fake', 'ai.fake.scenario' => 'chaos']);

    PhotoProviderFactory::fromConfig();
})->throws(RuntimeException::class, 'Unknown fake photo scenario: chaos');

it('refuses a provider it does not know instead of using another one', function () {
    config(['ai.provider' => 'fkae']);

    PhotoProviderFactory::fromConfig();
})->throws(RuntimeException::class, 'Unknown photo provider: fkae');

it('does not have the claude provider yet', function () {
    config(['ai.provider' => 'claude']);

    PhotoProviderFactory::fromConfig();
})->throws(RuntimeException::class, 'not available yet');

it('refuses the fake in production unless that is allowed on purpose', function () {
    config(['ai.provider' => 'fake', 'ai.allow_fake_in_production' => false]);
    app()->instance('env', 'production');

    PhotoProviderFactory::fromConfig();
})->throws(RuntimeException::class, 'cannot run in production');

it('allows the fake in production when that is set on purpose', function () {
    config(['ai.provider' => 'fake', 'ai.allow_fake_in_production' => true]);
    app()->instance('env', 'production');

    expect(PhotoProviderFactory::fromConfig())->toBeInstanceOf(FakePhotoToPlanProvider::class);
});

it('gives the provider of the config when the container is asked for the interface', function () {
    config(['ai.provider' => 'fake', 'ai.fake.scenario' => 'timeout']);

    $first = app(PhotoToPlanProvider::class);
    config(['ai.fake.scenario' => 'house']);
    $second = app(PhotoToPlanProvider::class);

    // Not kept between asks, so a changed config is picked up.
    expect($first)->toBeInstanceOf(FakePhotoToPlanProvider::class)
        ->and($second)->not->toBe($first)
        ->and($second->planFrom(fakePhoto())->plan)->toBe(FakePhotoToPlanProvider::house());
});

it('has the scenarios the config comment lists', function () {
    expect(array_map(fn (FakePhotoScenario $s) => $s->value, FakePhotoScenario::cases()))
        ->toBe(['house', 'invalid_plan', 'unavailable', 'timeout', 'refused']);
});
