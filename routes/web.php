<?php

use App\Http\Controllers\BuildController;
use App\Http\Controllers\BuildLikeController;
use App\Http\Controllers\ExploreController;
use App\Http\Controllers\PhotoImportController;
use App\Http\Controllers\UserProfileController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');
Route::inertia('about', 'about')->name('about');
Route::inertia('help', 'help')->name('help');

// The viewer is open to everyone, signed in or not: BuildPolicy::view decides (a private build
// answers 404). It is kept out of search engines, and limited per visitor because every
// request loads the whole build.
Route::get('builds/{build}', [BuildController::class, 'show'])
    ->middleware(['throttle:build-views', 'noindex'])
    ->name('builds.show');

// A person's public page, open to everyone and kept out of search engines for now, like the viewer.
Route::get('u/{username}', [UserProfileController::class, 'show'])
    ->middleware(['throttle:profile-views', 'noindex'])
    ->name('users.show');

Route::get('explore', [ExploreController::class, 'index'])
    ->middleware(['throttle:explore', 'noindex'])
    ->name('explore');

Route::middleware(['auth', 'verified'])->group(function () {
    // Where login sends people (and old links). "My builds" is the home of a signed-in user.
    Route::redirect('dashboard', '/builds')->name('dashboard');

    // "My builds", the editor, and making and deleting builds. Written out (not a resource) so each
    // route that changes something can have its own rate limit.
    Route::get('builds', [BuildController::class, 'index'])->name('builds.index');
    Route::post('builds', [BuildController::class, 'store'])
        ->middleware('throttle:build-writes')
        ->name('builds.store');
    Route::get('builds/{build}/edit', [BuildController::class, 'edit'])->name('builds.edit');
    Route::delete('builds/{build}', [BuildController::class, 'destroy'])
        ->middleware('throttle:build-writes')
        ->name('builds.destroy');

    // Saving is the heavy request: limited in how often and how big (AppServiceProvider, LimitRequestSize).
    Route::put('builds/{build}', [BuildController::class, 'update'])
        ->middleware(['throttle:build-saves', 'limit.size'])
        ->name('builds.update');

    Route::post('builds/{build}/copy', [BuildController::class, 'copy'])
        ->middleware('throttle:build-copies')
        ->name('builds.copy');

    // Where "Log in to copy" points. A guest is sent to the login page, which brings the person
    // back here, and from here to the build. It changes nothing, so a GET is fine.
    Route::get('builds/{build}/copy', [BuildController::class, 'startCopy'])
        ->name('builds.copy.start');

    // Like and unlike say what the end result is (PUT and DELETE), so repeating one is harmless.
    Route::put('builds/{build}/like', [BuildLikeController::class, 'update'])
        ->middleware('throttle:build-likes')
        ->name('builds.like.update');
    Route::delete('builds/{build}/like', [BuildLikeController::class, 'destroy'])
        ->middleware('throttle:build-likes')
        ->name('builds.like.destroy');

    // Where "Log in to like" points: the same idea as the copy one. Changes nothing.
    Route::get('builds/{build}/like', [BuildLikeController::class, 'start'])
        ->name('builds.like.start');

    Route::patch('builds/{build}/sharing', [BuildController::class, 'updateSharing'])
        ->middleware('throttle:build-sharing')
        ->name('builds.sharing.update');

    // Which game the build is for. Saved at once, like sharing, and not part of Save.
    Route::patch('builds/{build}/game', [BuildController::class, 'updateGame'])
        ->middleware('throttle:build-writes')
        ->name('builds.game.update');

    // The tags of the build, all at once. Saved at once too, and not part of Save.
    Route::put('builds/{build}/tags', [BuildController::class, 'updateTags'])
        ->middleware('throttle:build-writes')
        ->name('builds.tags.update');

    Route::post('photo-imports', [PhotoImportController::class, 'store'])
        ->middleware(['ai.enabled', 'throttle:photo-uploads'])
        ->name('photo-imports.store');
});

require __DIR__.'/settings.php';
