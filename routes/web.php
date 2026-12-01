<?php

use App\Http\Controllers\BuildController;
use App\Http\Resources\PieceResource;
use App\Models\Piece;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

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

// Temporary editor demo (M1.9/M1.10). Local only; removed in M1.11.
if (app()->environment('local')) {
    Route::get('dev/scene', fn (Request $request) => Inertia::render('dev/scene', [
        'pieces' => PieceResource::collection(
            Piece::query()->where('is_official', true)->orderBy('id')->get()
        ),
        'demo' => $request->boolean('demo'),
    ]))->name('dev.scene');
}

require __DIR__.'/settings.php';
