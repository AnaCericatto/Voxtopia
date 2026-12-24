<?php

use App\Enums\PhotoImportRefusal;
use App\Enums\PhotoImportStatus;
use App\Enums\PhotoProblem;
use App\Models\PhotoImport;
use App\Models\User;
use App\Support\Ai\AiQuota;
use App\Support\Ai\PhotoStore;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    config(['ai.enabled' => true]);
    Storage::fake(config()->string('ai.photo.disk'));
});

// --- a photo that is fine ---

it('keeps a clean copy of the photo and records a queued import', function () {
    config(['ai.photo.max_edge' => 200]); // a small limit, so the test needs a small picture
    $user = User::factory()->create();

    uploadPhoto($user, UploadedFile::fake()->image('house.jpg', 400, 300))->assertSessionHasNoErrors();

    $import = PhotoImport::query()->where('user_id', $user->id)->sole();
    $info = getimagesizefromstring((string) PhotoStore::get($import->id));

    expect($import->status)->toBe(PhotoImportStatus::Queued)
        ->and($import->provider)->toBe(config('ai.provider'))
        ->and($import->photo_deleted_at)->toBeNull()
        ->and(storedPhotos())->toBe([$import->id.'.jpg'])
        ->and([$info[0], $info[1]])->toBe([200, 150])
        ->and($info['mime'])->toBe('image/jpeg');
});

it('takes JPEG, PNG and WebP', function (string $name) {
    $user = User::factory()->create();

    uploadPhoto($user, UploadedFile::fake()->image($name, 400, 300))->assertSessionHasNoErrors();

    expect(PhotoImport::query()->count())->toBe(1)
        ->and(storedPhotos())->toHaveCount(1);
})->with(['a.jpg', 'a.png', 'a.webp']);

it('gives the stored file the name of the import, not the one that was uploaded', function () {
    $user = User::factory()->create();

    uploadPhoto($user, UploadedFile::fake()->image('../../evil name.jpg', 400, 300));

    expect(storedPhotos())->toHaveCount(1)
        ->and(storedPhotos()[0])->toMatch('#^[0-9a-z]{26}\.jpg$#');
});

it('takes a photo exactly at the size limit', function () {
    $user = User::factory()->create();
    $limit = config()->integer('ai.photo.max_kilobytes');

    uploadPhoto($user, UploadedFile::fake()->image('a.jpg', 400, 300)->size($limit))->assertSessionHasNoErrors();

    expect(PhotoImport::query()->count())->toBe(1);
});

// --- what is done to the photo ---

it('turns a phone photo the right way up before the EXIF data is thrown away', function () {
    $user = User::factory()->create();

    // Orientation 6: the phone was on its side, so the picture must be turned a quarter.
    uploadPhoto($user, UploadedFile::fake()->createWithContent('side.jpg', jpegWithExif(markedJpeg(160, 80), 6)));

    $import = PhotoImport::query()->sole();
    $stored = (string) PhotoStore::get($import->id);
    $info = getimagesizefromstring($stored);

    expect([$info[0], $info[1]])->toBe([80, 160])
        ->and(cornerColors($stored)['TR'])->toBe('red');
});

it('removes the location and everything else in the EXIF data', function () {
    $user = User::factory()->create();

    uploadPhoto($user, UploadedFile::fake()->createWithContent('gps.jpg', jpegWithExif(markedJpeg(), 1, 'LOCATION-CANARY 48.137154 11.576124')));

    $stored = (string) PhotoStore::get(PhotoImport::query()->sole()->id);

    expect($stored)->not->toContain('LOCATION-CANARY')->not->toContain('Exif');
});

it('throws away code hidden after a real picture', function () {
    $user = User::factory()->create();

    uploadPhoto($user, realUpload('trick.jpg', markedJpeg()."\n<?php echo 'hello'; ?>"));

    expect((string) PhotoStore::get(PhotoImport::query()->sole()->id))->not->toContain('<?php');
});

// --- what is refused ---

it('refuses what is not a photo by looking inside the file, whatever its name says', function (string $name, string $content) {
    $user = User::factory()->create();

    uploadPhoto($user, realUpload($name, $content))->assertSessionHasErrors(['photo' => __('ai.photo.type')]);

    expect(PhotoImport::query()->count())->toBe(0)
        ->and(storedPhotos())->toBeEmpty();
})->with([
    'a PHP file renamed to .jpg' => ['shell.jpg', "<?php echo 'hello'; ?>"],
    'a PHP file renamed to .png' => ['shell.png', "<?php echo 'hello'; ?>"],
    'an SVG with a script' => ['drawing.jpg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
    'a GIF' => ['moving.jpg', base64_decode('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7')],
    'a PDF' => ['paper.jpg', "%PDF-1.4\n1 0 obj\n<< >>\nendobj\n"],
    'plain text' => ['notes.jpg', 'just some words'],
    'an empty file' => ['empty.jpg', ''],
]);

// The type check above is the first wall. If it were fooled (the test double below says "image/jpeg"
// because of the name), re-encoding is the second: it needs a picture it can decode.
it('also refuses, one step later, a file that looks like a photo to the type check but is not', function (string $content) {
    $user = User::factory()->create();

    uploadPhoto($user, UploadedFile::fake()->createWithContent('shell.jpg', $content))
        ->assertSessionHasErrors(['photo' => __('ai.photo.unreadable')]);

    expect(PhotoImport::query()->count())->toBe(0)->and(storedPhotos())->toBeEmpty();
})->with([
    'PHP code' => ["<?php echo 'hello'; ?>"],
    'plain text' => ['just some words'],
]);

it('takes a real JPEG file, checked by its content', function () {
    $user = User::factory()->create();

    uploadPhoto($user, realUpload('photo.jpg', markedJpeg()))->assertSessionHasNoErrors();

    expect(PhotoImport::query()->count())->toBe(1);
});

it('refuses a photo that is too big', function () {
    $user = User::factory()->create();
    $limit = config()->integer('ai.photo.max_kilobytes');

    uploadPhoto($user, UploadedFile::fake()->image('a.jpg', 400, 300)->size($limit + 1))
        ->assertSessionHasErrors(['photo' => __('ai.photo.too_large', ['mb' => intdiv($limit, 1024)])]);

    expect(PhotoImport::query()->count())->toBe(0)->and(storedPhotos())->toBeEmpty();
});

it('refuses a photo that is too small', function () {
    $user = User::factory()->create();
    $min = config()->integer('ai.photo.min_edge');

    uploadPhoto($user, UploadedFile::fake()->image('a.jpg', 32, 32))
        ->assertSessionHasErrors(['photo' => __('ai.photo.too_small', ['min' => $min])]);

    expect(PhotoImport::query()->count())->toBe(0)->and(storedPhotos())->toBeEmpty();
});

it('refuses a photo with too many pixels', function () {
    config(['ai.photo.max_pixels' => 10_000]);
    $user = User::factory()->create();

    uploadPhoto($user, UploadedFile::fake()->image('a.jpg', 200, 100))
        ->assertSessionHasErrors(['photo' => __('ai.photo.too_many_pixels', ['megapixels' => 0])]);

    expect(PhotoImport::query()->count())->toBe(0)->and(storedPhotos())->toBeEmpty();
});

it('asks for a photo', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('photo-imports.store'), [])->assertSessionHasErrors('photo');
});

it('has a message for every problem and every refusal', function () {
    foreach (PhotoProblem::cases() as $problem) {
        expect(__('ai.photo.'.$problem->value))->not->toBe('ai.photo.'.$problem->value);
    }

    foreach (PhotoImportRefusal::cases() as $refusal) {
        expect(__('ai.refused.'.$refusal->value))->not->toBe('ai.refused.'.$refusal->value);
    }
});

// --- the limits of the person ---

it('refuses a second photo while the first is still waiting, and keeps only the first file', function () {
    $user = User::factory()->create();

    uploadPhoto($user, UploadedFile::fake()->image('one.jpg', 400, 300))->assertSessionHasNoErrors();
    uploadPhoto($user, UploadedFile::fake()->image('two.jpg', 400, 300))
        ->assertSessionHasErrors(['photo' => __('ai.refused.already_running')]);

    expect(PhotoImport::query()->count())->toBe(1)->and(storedPhotos())->toHaveCount(1);
});

it('refuses a photo when the month is used up, and stores nothing', function () {
    $user = User::factory()->create();
    PhotoImport::factory()->done(1000)->count(config()->integer('ai.quota.photos_per_month'))->create(['user_id' => $user->id]);

    uploadPhoto($user, UploadedFile::fake()->image('a.jpg', 400, 300))
        ->assertSessionHasErrors(['photo' => __('ai.refused.quota_exceeded')]);

    expect(PhotoImport::query()->count())->toBe(config()->integer('ai.quota.photos_per_month'))
        ->and(storedPhotos())->toBeEmpty();
});

it('does not use up a photo of the month when the file is not a photo', function () {
    $user = User::factory()->create();

    uploadPhoto($user, UploadedFile::fake()->createWithContent('shell.jpg', '<?php echo 1;'));

    expect(AiQuota::fromConfig()->remaining($user))->toBe(config()->integer('ai.quota.photos_per_month'));
});

it('closes the import and gives the photo back when the file cannot be written', function () {
    $user = User::factory()->create();

    // A disk that says no to every write.
    $broken = Mockery::mock(FilesystemAdapter::class);
    $broken->shouldReceive('put')->andReturn(false);
    $broken->shouldReceive('delete')->andReturn(true);
    Storage::shouldReceive('disk')->with(config()->string('ai.photo.disk'))->andReturn($broken);

    uploadPhoto($user, UploadedFile::fake()->image('a.jpg', 400, 300))->assertServerError();

    $import = PhotoImport::query()->sole();

    expect($import->status)->toBe(PhotoImportStatus::Failed)
        ->and($import->error_code)->toBe('photo_not_stored')
        ->and($import->photo_deleted_at)->not->toBeNull()
        ->and($import->status->isActive())->toBeFalse()
        ->and(AiQuota::fromConfig()->remaining($user))->toBe(config()->integer('ai.quota.photos_per_month'));
});

// --- who may ---

it('sends a guest to the login page', function () {
    $this->post(route('photo-imports.store'), ['photo' => UploadedFile::fake()->image('a.jpg', 400, 300)])
        ->assertRedirect(route('login'));

    expect(storedPhotos())->toBeEmpty();
});

it('asks a person with an unverified email to verify it first', function () {
    $user = User::factory()->unverified()->create();

    uploadPhoto($user, UploadedFile::fake()->image('a.jpg', 400, 300))->assertRedirect(route('verification.notice'));

    expect(PhotoImport::query()->count())->toBe(0)->and(storedPhotos())->toBeEmpty();
});

it('answers 404 when the photo import is switched off', function () {
    config(['ai.enabled' => false]);
    $user = User::factory()->create();

    uploadPhoto($user, UploadedFile::fake()->image('a.jpg', 400, 300))->assertNotFound();

    expect(PhotoImport::query()->count())->toBe(0)->and(storedPhotos())->toBeEmpty();
});

it('limits how often a person can upload', function () {
    $user = User::factory()->create();

    assertLimitedAfter(3, fn () => uploadPhoto($user, UploadedFile::fake()->image('a.jpg', 400, 300)));
});

// --- the photo is never served ---

it('has no address for a photo', function () {
    $user = User::factory()->create();

    uploadPhoto($user, UploadedFile::fake()->image('a.jpg', 400, 300));

    $name = storedPhotos()[0];
    $disk = config()->array('filesystems.disks.'.config()->string('ai.photo.disk'));

    // The disk itself: no public URL, not served by Laravel, and not under public/.
    expect($disk)->not->toHaveKey('url')
        ->and($disk['serve'] ?? null)->toBeFalse()
        ->and($disk['visibility'] ?? null)->toBe('private')
        ->and(str_starts_with((string) $disk['root'], public_path()))->toBeFalse();

    foreach (['/storage/'.$name, '/storage/photo-imports/'.$name, '/photo-imports/'.$name] as $address) {
        expect($this->actingAs($user)->get($address)->status())->toBeIn([403, 404], "{$address} must not give the photo");
    }

    $this->actingAs($user)->get(route('photo-imports.store'))->assertMethodNotAllowed();
});

it('only has the one route, and it only receives', function () {
    $routes = array_filter(
        Route::getRoutes()->getRoutes(),
        fn ($route) => str_contains($route->uri(), 'photo'),
    );

    expect($routes)->toHaveCount(1)
        ->and(array_values($routes)[0]->methods())->toBe(['POST']);
});
