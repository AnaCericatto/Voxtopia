<?php

use App\Http\Controllers\BuildController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    // Where login sends people (and old links). "My builds" is the home of a signed-in user.
    Route::redirect('dashboard', '/builds')->name('dashboard');
    Route::resource('builds', BuildController::class)->except(['create', 'update']);

    // Saving is the heavy request: limited in how often and how big (AppServiceProvider, LimitRequestSize).
    Route::put('builds/{build}', [BuildController::class, 'update'])
        ->middleware(['throttle:build-saves', 'limit.size'])
        ->name('builds.update');

    Route::patch('builds/{build}/sharing', [BuildController::class, 'updateSharing'])
        ->middleware('throttle:build-sharing')
        ->name('builds.sharing.update');
});

require __DIR__.'/settings.php';
