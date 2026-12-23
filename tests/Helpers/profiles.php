<?php

use App\Models\Build;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/*
|--------------------------------------------------------------------------
| Likes, public profiles and profile photos.
|--------------------------------------------------------------------------
*/

/** How many rows `likes` has for the build. */
function likeRows(Build $build): int
{
    return DB::table('likes')->where('build_id', $build->id)->count();
}

/** A user with a name, a username and a bio, as a profile shows them. */
function ana(): User
{
    return User::factory()->create([
        'name' => 'Ana',
        'username' => 'ana',
        'bio' => 'I build small houses.',
        'email' => 'secret@example.com',
    ]);
}

/**
 * A build of this user with the given visibility, without going through the editor.
 *
 * @param  array<string, mixed>  $attributes
 */
function profileBuild(User $user, string $visibility, array $attributes = []): Build
{
    return Build::factory()->for($user, 'owner')->create(['visibility' => $visibility] + $attributes);
}

/** Three public builds: oldest and most liked, middle, and newest and least liked. */
function threeBuilds(User $user): void
{
    profileBuild($user, 'public', ['title' => 'Oldest', 'likes_count' => 9, 'created_at' => now()->subDays(3)]);
    profileBuild($user, 'public', ['title' => 'Middle', 'likes_count' => 5, 'created_at' => now()->subDays(2)]);
    profileBuild($user, 'public', ['title' => 'Newest', 'likes_count' => 1, 'created_at' => now()->subDay()]);
}

/** The stored files, as paths on the fake disk. */
function storedAvatars(): array
{
    return Storage::disk('public')->allFiles('avatars');
}
