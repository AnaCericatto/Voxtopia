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

// Temporary editor demo. Local only; removed in M1.11.
if (app()->environment('local')) {
    Route::get('dev/scene', fn (Request $request) => Inertia::render('dev/scene', [
        'pieces' => PieceResource::collection(
            Piece::query()->where('is_official', true)->orderBy('id')->get()
        ),
        'demo' => $request->boolean('demo'),
    ]))->name('dev.scene');
}

require __DIR__.'/settings.php';
