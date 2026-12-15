<?php

namespace App\Http\Controllers;

use App\Http\Resources\BuildCardResource;
use App\Http\Resources\GameResource;
use App\Models\Game;
use App\Queries\BuildSearch;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ExploreController extends Controller
{
    /**
     * The search page: public builds, narrowed by what the address says (see BuildSearch::fromRequest).
     * Open to guests (see the route). Unlisted and private builds never appear here.
     */
    public function index(Request $request): Response
    {
        $search = BuildSearch::fromRequest($request);

        return Inertia::render('explore', [
            'builds' => BuildCardResource::collection($search->paginate()),
            // What was understood, so the page shows what is applied (a tag typed as "Pixel Art" shows as pixel-art).
            'filters' => [
                'q' => $search->q ?? '',
                'author' => $search->author ?? '',
                'tags' => $search->tags,
                'game' => $search->game ?? '',
                'sort' => $search->sort->value,
            ],
            // A closure, so changing a filter (which asks for only builds and filters) does not send the games again.
            'games' => fn () => GameResource::collection(Game::query()->orderBy('name')->get()),
        ]);
    }
}
