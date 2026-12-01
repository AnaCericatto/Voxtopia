<?php

use App\Http\Controllers\BuildController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
    Route::resource('builds', BuildController::class)->except('create');
});

// Temporary demo for the 3D scene. Local only.
// Todo: Remove later
if (app()->environment('local')) {
    Route::inertia('dev/scene', 'dev/scene')->name('dev.scene');
}

require __DIR__.'/settings.php';
