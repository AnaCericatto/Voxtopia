<?php

namespace App\Support\Ai;

use RuntimeException;

/**
 * Picks the adapter named by `config('ai.provider')`. It fails loudly instead of falling back to
 * something else: quietly using the fake because of a typo in AI_PROVIDER would hand every user the same
 * house, and quietly using a paid provider would spend money nobody planned.
 */
final class PhotoProviderFactory
{
    public static function fromConfig(): PhotoToPlanProvider
    {
        $name = config()->string('ai.provider');

        return match ($name) {
            'fake' => self::fake(),
            'claude' => throw new RuntimeException('The "claude" photo provider is not available yet.'),
            default => throw new RuntimeException("Unknown photo provider: {$name}"),
        };
    }

    private static function fake(): FakePhotoToPlanProvider
    {
        if (app()->environment('production') && ! config()->boolean('ai.allow_fake_in_production')) {
            throw new RuntimeException('The fake photo provider cannot run in production. Set AI_ALLOW_FAKE_IN_PRODUCTION=true if that is what you want.');
        }

        $scenario = config()->string('ai.fake.scenario');

        return new FakePhotoToPlanProvider(
            FakePhotoScenario::tryFrom($scenario) ?? throw new RuntimeException("Unknown fake photo scenario: {$scenario}"),
        );
    }
}
