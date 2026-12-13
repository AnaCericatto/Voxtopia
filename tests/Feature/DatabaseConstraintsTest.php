<?php

use App\Models\Build;
use App\Models\User;

it('refuses a negative like counter', function () {
    $build = Build::factory()->for(User::factory()->create(), 'owner')->create();

    expect(databaseErrorOf(fn () => $build->forceFill(['likes_count' => -1])->save()))->toBe(DB_CHECK);
});

it('refuses an email that is not lowercase', function () {
    expect(databaseErrorOf(fn () => User::factory()->create(['email' => 'Ana@Example.com'])))->toBe(DB_CHECK);
});

it('refuses a username that is not 3 to 30 lowercase letters, digits or underscores', function (string $username) {
    expect(databaseErrorOf(fn () => User::factory()->create(['username' => $username])))->toBe(DB_CHECK);
})->with([
    'capital letter' => 'Ana',
    'space' => 'a b',
    'too short' => 'ab',
    'dot' => 'ana.x',
]);

// The column is a varchar(30), so the 31st character is stopped by the column, before the rule is asked.
it('refuses a username longer than the column', function () {
    expect(databaseErrorOf(fn () => User::factory()->create(['username' => str_repeat('a', 31)])))->toBe(DB_TOO_LONG);
});

// The other side of each rule. Without it, a rule that refused everything would pass every test above.
it('accepts a username at the edges of the rule', function (string $username) {
    expect(databaseErrorOf(fn () => User::factory()->create(['username' => $username])))->toBeNull();
})->with(['3 characters' => 'abc', '30 characters' => str_repeat('a', 30), 'digits and underscore' => 'a_1']);

it('accepts a like counter of zero and a lowercase email', function () {
    $build = Build::factory()->for(User::factory()->create(['email' => 'ana@example.com']), 'owner')->create();

    expect(databaseErrorOf(fn () => $build->forceFill(['likes_count' => 0])->save()))->toBeNull();
});
