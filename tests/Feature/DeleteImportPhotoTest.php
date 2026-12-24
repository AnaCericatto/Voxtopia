<?php

use App\Actions\Ai\DeleteImportPhoto;
use App\Models\PhotoImport;
use App\Models\User;
use App\Support\Ai\PhotoStore;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake(config()->string('ai.photo.disk'));
});

it('deletes the photo and records when, whatever the result of the job', function (string $state) {
    $import = PhotoImport::factory()->{$state}()->create();
    PhotoStore::put($import->id, 'jpeg bytes');

    (new DeleteImportPhoto)->handle($import);

    expect(PhotoStore::exists($import->id))->toBeFalse()
        ->and(storedPhotos())->toBeEmpty()
        ->and($import->fresh()?->photo_deleted_at)->not->toBeNull();
})->with(['done', 'failed', 'blocked']);

it('only deletes the photo of that import', function () {
    $finished = PhotoImport::factory()->done()->create();
    $waiting = PhotoImport::factory()->create();
    PhotoStore::put($finished->id, 'one');
    PhotoStore::put($waiting->id, 'two');

    (new DeleteImportPhoto)->handle($finished);

    expect(storedPhotos())->toBe([$waiting->id.'.jpg'])
        ->and($waiting->fresh()?->photo_deleted_at)->toBeNull();
});

it('can be called again, and keeps the first time', function () {
    $import = PhotoImport::factory()->done()->create();
    PhotoStore::put($import->id, 'jpeg bytes');

    (new DeleteImportPhoto)->handle($import);
    $first = $import->fresh()?->photo_deleted_at;

    $this->travel(1)->hour();
    (new DeleteImportPhoto)->handle($import->fresh() ?? $import);

    expect($first)->not->toBeNull()
        ->and($import->fresh()?->photo_deleted_at?->equalTo($first))->toBeTrue();
});

it('is not an error when the photo was never there', function () {
    $import = PhotoImport::factory()->failed()->create();

    (new DeleteImportPhoto)->handle($import);

    expect($import->fresh()?->photo_deleted_at)->not->toBeNull();
});

it('does not say the photo is deleted when it could not be', function () {
    $import = PhotoImport::factory()->done()->create();

    $stuck = Mockery::mock(FilesystemAdapter::class);
    $stuck->shouldReceive('delete')->andReturn(false);
    Storage::shouldReceive('disk')->with(config()->string('ai.photo.disk'))->andReturn($stuck);

    expect(fn () => (new DeleteImportPhoto)->handle($import))->toThrow(RuntimeException::class)
        ->and($import->fresh()?->photo_deleted_at)->toBeNull();
});

it('removes the waiting photos of an account that is deleted, and only those', function () {
    $leaving = User::factory()->create();
    $staying = User::factory()->create();
    $mine = PhotoImport::factory()->create(['user_id' => $leaving->id]);
    $theirs = PhotoImport::factory()->create(['user_id' => $staying->id]);
    PhotoStore::put($mine->id, 'one');
    PhotoStore::put($theirs->id, 'two');

    $this->actingAs($leaving)->delete(route('profile.destroy'), ['password' => 'password']);

    expect(User::query()->find($leaving->id))->toBeNull()
        ->and(storedPhotos())->toBe([$theirs->id.'.jpg']);
});
