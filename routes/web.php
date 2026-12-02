<?php

use App\Http\Controllers\BuildController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    // Where login sends people (and old links). "My builds" is the home of a signed-in user.
    Route::redirect('dashboard', '/builds')->name('dashboard');
    Route::resource('builds', BuildController::class)->except('create');
});

require __DIR__.'/settings.php';
