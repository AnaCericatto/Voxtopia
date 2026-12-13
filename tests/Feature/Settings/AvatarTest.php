<?php

use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    Storage::fake('public');
});

// --- uploading ---

it('stores a square 256 pixel WebP, whatever was uploaded', function (string $name, int $width, int $height) {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image($name, $width, $height)])
        ->assertSessionHasNoErrors();

    $path = (string) $user->fresh()->avatar_path;
    $info = getimagesizefromstring(Storage::disk('public')->get($path));

    expect($path)->toStartWith('avatars/')->toEndWith('.webp')
        ->and($info[0])->toBe(256)
        ->and($info[1])->toBe(256)
        ->and($info['mime'])->toBe('image/webp')
        ->and(storedAvatars())->toHaveCount(1);
})->with([
    'a wide jpeg' => ['photo.jpg', 400, 200],
    'a tall png' => ['photo.png', 200, 400],
    'a small square' => ['photo.jpg', 64, 64],
    'a webp' => ['photo.webp', 300, 300],
]);

it('gives the stored file its own name, not the one that was uploaded', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('../../evil name.jpg', 100, 100)]);

    expect($user->fresh()->avatar_path)->toMatch('#^avatars/[0-9a-z]{26}\.webp$#');
});

it('replaces the old photo and deletes its file', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('a.jpg', 100, 100)]);
    $first = $user->fresh()->avatar_path;

    $this->actingAs($user)->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('b.jpg', 100, 100)]);
    $second = $user->fresh()->avatar_path;

    expect($second)->not->toBe($first)
        ->and(Storage::disk('public')->exists((string) $first))->toBeFalse()
        ->and(storedAvatars())->toHaveCount(1);
});

it('only changes the photo of the person asking', function () {
    $other = User::factory()->create();
    $me = User::factory()->create();

    $this->actingAs($me)->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('a.jpg', 100, 100)]);

    expect($other->fresh()->avatar_path)->toBeNull();
});

// --- what is refused ---

it('refuses what is not a JPEG, PNG or WebP photo', function (string $name, string $content) {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->createWithContent($name, $content)])
        ->assertSessionHasErrors('avatar');

    expect($user->fresh()->avatar_path)->toBeNull()->and(storedAvatars())->toBeEmpty();
})->with([
    'php with a photo name' => ['photo.jpg', '<?php echo "hi";'],
    'svg with a png name' => ['photo.png', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
    'html with a jpg name' => ['photo.jpg', '<html><script>alert(1)</script></html>'],
    'plain text' => ['photo.webp', 'hello'],
    'an empty file' => ['photo.png', ''],
]);

it('refuses a GIF', function () {
    $this->actingAs(User::factory()->create())
        ->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('a.gif', 100, 100)])
        ->assertSessionHasErrors('avatar');
});

it('refuses a file that is too heavy', function () {
    $this->actingAs(User::factory()->create())
        ->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('a.jpg', 100, 100)->size(3000)])
        ->assertSessionHasErrors('avatar');
});

it('refuses an image that is too small or too big in pixels', function (int $width, int $height) {
    $this->actingAs(User::factory()->create())
        ->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('a.png', $width, $height)])
        ->assertSessionHasErrors('avatar');
})->with([
    'too small' => [32, 32],
    'too narrow' => [500, 32],
    'too wide' => [2500, 100],
    'too tall' => [100, 2500],
]);

it('refuses a request without a file, or with a list of files', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('avatar.store'), [])->assertSessionHasErrors('avatar');
    $this->actingAs($user)
        ->post(route('avatar.store'), ['avatar' => [UploadedFile::fake()->image('a.jpg', 100, 100)]])
        ->assertSessionHasErrors('avatar');
});

it('ignores an avatar_path sent with the profile form', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->patch(route('profile.update'), profilePayloadFor($user, ['avatar_path' => 'avatars/other.webp']))
        ->assertSessionHasNoErrors();

    expect($user->fresh()->avatar_path)->toBeNull();
});

it('ignores an avatar_path sent with the upload', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('a.jpg', 100, 100), 'avatar_path' => 'avatars/other.webp'])
        ->assertSessionHasNoErrors();

    $path = (string) $user->fresh()->avatar_path;

    expect($path)->toMatch('#^avatars/[0-9a-z]{26}\.webp$#')
        ->and(Storage::disk('public')->exists($path))->toBeTrue();
});

// --- who may ---

it('sends a guest to the login page', function () {
    $this->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('a.jpg', 100, 100)])->assertRedirect(route('login'));
    $this->delete(route('avatar.destroy'))->assertRedirect(route('login'));
});

it('asks a person with an unverified email to verify it first', function () {
    $user = User::factory()->unverified()->create();

    $this->actingAs($user)
        ->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('a.jpg', 100, 100)])
        ->assertRedirect(route('verification.notice'));

    expect(storedAvatars())->toBeEmpty();
});

it('limits how often a person can upload', function () {
    $user = User::factory()->create();

    assertLimitedAfter(5, fn () => $this->actingAs($user)->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('a.jpg', 100, 100)]));
});

// --- removing ---

it('removes the photo and its file', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('a.jpg', 100, 100)]);
    $this->actingAs($user)->delete(route('avatar.destroy'))->assertRedirect();

    expect($user->fresh()->avatar_path)->toBeNull()->and(storedAvatars())->toBeEmpty();
});

it('does nothing when there is no photo to remove', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->delete(route('avatar.destroy'))->assertRedirect();

    expect($user->fresh()->avatar_path)->toBeNull();
});

it('deletes the photo file when the account is deleted', function () {
    $user = User::factory()->create();
    $this->actingAs($user)->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('a.jpg', 100, 100)]);

    $this->actingAs($user)->delete(route('profile.destroy'), ['password' => 'password']);

    expect(storedAvatars())->toBeEmpty();
});

// --- what the pages know ---

it('shares the address of the photo with the pages', function () {
    $user = User::factory()->create();
    $this->actingAs($user)->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('a.jpg', 100, 100)]);
    $url = Storage::disk('public')->url((string) $user->fresh()->avatar_path);

    $this->actingAs($user)->get(route('profile.edit'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('auth.user.avatar_url', $url)
            ->missing('auth.user.avatar_path'));
});

it('shows the photo on the public profile, and only its address', function () {
    $user = User::factory()->create(['username' => 'ana']);
    $this->actingAs($user)->post(route('avatar.store'), ['avatar' => UploadedFile::fake()->image('a.jpg', 100, 100)]);
    $url = Storage::disk('public')->url((string) $user->fresh()->avatar_path);

    $this->get(route('users.show', 'ana'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('profile.avatar_url', $url)
            ->missing('profile.avatar_path'));
});

it('has no address when there is no photo', function () {
    User::factory()->create(['username' => 'ana']);

    $this->get(route('users.show', 'ana'))
        ->assertInertia(fn (Assert $page) => $page->where('profile.avatar_url', null));
});
