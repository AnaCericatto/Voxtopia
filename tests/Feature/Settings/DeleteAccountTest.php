<?php

use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('public');
});

it('leaves everything as it was when the account cannot be deleted', function () {
    $owner = User::factory()->create();
    $build = sharedBuild($owner, 'public');
    $leaving = User::factory()->create();

    $this->actingAs($leaving)->put(route('builds.like.update', $build));
    $this->actingAs($leaving)->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('a.jpg', 100, 100)]);

    // The user cannot be deleted: the like counter must not stay lowered, and the photo must stay.
    User::deleting(fn () => throw new RuntimeException('database failed'));

    $this->withoutExceptionHandling();

    expect(fn () => $this->actingAs($leaving)->delete(route('profile.destroy'), ['password' => 'password']))
        ->toThrow(RuntimeException::class);

    expect($leaving->fresh())->not->toBeNull()
        ->and($build->fresh()->likes_count)->toBe(1)
        ->and(likeRows($build))->toBe(1)
        ->and(storedAvatars())->toHaveCount(1);

});
