<?php

use App\Http\Controllers\Settings\AvatarController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth'])->group(function () {
    Route::redirect('settings', '/settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');

    Route::patch('settings/profile', [ProfileController::class, 'update'])
        ->middleware('throttle:account-writes')
        ->name('profile.update');
});

Route::middleware(['auth'])->group(function () {
    Route::redirect('settings', '/settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');

    Route::patch('settings/profile', [ProfileController::class, 'update'])
        ->middleware('throttle:account-writes')
        ->name('profile.update');

    // These need a login but not a verified email: someone who typed the wrong address at
    // sign-up must still be able to leave, and to change their password.
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])
        ->middleware('throttle:account-writes')
        ->name('profile.destroy');

    Route::get('settings/security', [SecurityController::class, 'edit'])
        ->middleware(RequirePassword::class)
        ->name('security.edit');

    Route::put('settings/password', [SecurityController::class, 'update'])
        ->middleware('throttle:6,1')
        ->name('user-password.update');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::post('settings/avatar', [AvatarController::class, 'store'])
        ->middleware('throttle:avatar-uploads')
        ->name('avatar.store');

    Route::delete('settings/avatar', [AvatarController::class, 'destroy'])
        ->middleware('throttle:account-writes')
        ->name('avatar.destroy');

    Route::inertia('settings/appearance', 'settings/appearance')->name('appearance.edit');
});
