<?php

use Laravel\Fortify\Features;

// The Fortify tests do not skip when a feature is off. If one is turned off by mistake, this test
// fails and says which, and the tests of that feature fail too, instead of quietly disappearing.
it('has every Fortify feature the app uses turned on', function (string $feature) {
    expect(Features::enabled($feature))->toBeTrue("Fortify feature [{$feature}] is off");
})->with([
    'registration' => fn () => Features::registration(),
    'password reset' => fn () => Features::resetPasswords(),
    'email verification' => fn () => Features::emailVerification(),
    'two-factor login' => fn () => Features::twoFactorAuthentication(),
]);
