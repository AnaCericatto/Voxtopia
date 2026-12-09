<?php

use App\Models\Build;
use App\Models\User;
use Illuminate\Database\QueryException;

it('refuses a negative like counter', function () {
    $build = Build::factory()->for(User::factory()->create(), 'owner')->create();

    expect(fn () => $build->forceFill(['likes_count' => -1])->save())->toThrow(QueryException::class);
});

it('refuses an email that is not lowercase', function () {
    expect(fn () => User::factory()->create(['email' => 'Ana@Example.com']))->toThrow(QueryException::class);
});

it('refuses a username that is not 3 to 30 lowercase letters, digits or underscores', function (string $username) {
    expect(fn () => User::factory()->create(['username' => $username]))->toThrow(QueryException::class);
})->with([
    'capital letter' => 'Ana',
    'space' => 'a b',
    'too short' => 'ab',
    'too long' => str_repeat('a', 31),
    'dot' => 'ana.x',
]);
