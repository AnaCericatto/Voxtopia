<?php

namespace App\Http\Controllers;

use App\Actions\Builds\ChangeGame;
use App\Actions\Builds\ChangeSharing;
use App\Actions\Builds\ChangeTags;
use App\Actions\Builds\CopyBuild;
use App\Actions\Builds\CreateBuild;
use App\Actions\Builds\DeleteBuild;
use App\Actions\Builds\SaveBuild;
use App\Enums\BuildVisibility;
use App\Http\Requests\StoreBuildRequest;
use App\Http\Requests\UpdateBuildGameRequest;
use App\Http\Requests\UpdateBuildRequest;
use App\Http\Requests\UpdateBuildSharingRequest;
use App\Http\Requests\UpdateBuildTagsRequest;
use App\Http\Resources\BuildResource;
use App\Http\Resources\BuildSummaryResource;
use App\Http\Resources\GameResource;
use App\Http\Resources\PieceResource;
use App\Http\Resources\TagResource;
use App\Models\Build;
use App\Models\Game;
use App\Models\Piece;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/**
 * @phpstan-import-type BuildData from Build
 */
class BuildController extends Controller
{
    /** "My builds". At most 50 per user, so no pagination. */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Build::class);

        /** @var User $user */
        $user = $request->user();

        // Not the `data` column: it can weigh half a megabyte per build.
        $builds = $user->builds()
            ->select(['id', 'user_id', 'title', 'visibility', 'block_count', 'likes_count', 'game_id', 'created_at', 'updated_at'])
            ->with(['game:id,name,slug', 'tags:id,name,slug'])
            ->latest()
            ->orderByDesc('id')
            ->get();

        return Inertia::render('builds/index', [
            'builds' => BuildSummaryResource::collection($builds),
            'limits' => config('builds.limits'),
            'games' => GameResource::collection(Game::query()->orderBy('name')->get()),
        ]);
    }

    /** The "New build" dialog posts here, then the editor opens. */
    public function store(StoreBuildRequest $request, CreateBuild $createBuild): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        $build = $createBuild->handle(
            $user,
            $request->string('title')->toString(),
            $request->integer('size.w'),
            $request->integer('size.h'),
            $request->integer('size.d'),
            $request->filled('game_id') ? $request->string('game_id')->toString() : null,
        );

        return to_route('builds.edit', $build);
    }

    /**
     * The public part of whoever made a build: never the email.
     *
     * @return array{name: string, username: string}|null
     */
    private function author(Build $build): ?array
    {
        $owner = $build->owner;

        return $owner === null ? null : ['name' => $owner->name, 'username' => $owner->username];
    }

    /** "Copy" and "Duplicate": makes a private copy for the signed-in user, then opens it in the editor. */
    public function copy(Request $request, Build $build, CopyBuild $copyBuild): RedirectResponse
    {
        Gate::authorize('copy', $build);

        /** @var User $user */
        $user = $request->user();

        return to_route('builds.edit', $copyBuild->handle($build, $user));
    }

    /** The way back after "Log in to copy": the build's page, where the person presses Copy. */
    public function startCopy(Build $build): RedirectResponse
    {
        Gate::authorize('view', $build);

        return to_route('builds.show', $build);
    }

    /**
     * The viewer: read-only, with the materials list. Open to guests too (see the route).
     * `can.edit` tells the page whether to show the Edit button: only the owner edits.
     * The real guard is still the policy on the edit and update routes.
     */
    public function show(Request $request, Build $build): Response
    {
        Gate::authorize('view', $build);

        $build->load(['steps', 'pieces', 'owner', 'forkedFrom.owner', 'game', 'tags']);

        // A build always has an author (user_id is required and builds go with their user),
        // but the relation type allows null, so a missing one counts as a missing build.
        $author = $this->author($build) ?? abort(404);

        // Where it was copied from, but only when the original is still there and this
        // person may see it. The copy keeps working when the original goes private or is deleted.
        $origin = $build->forkedFrom;
        $viewer = $request->user();
        $originAuthor = $origin !== null && Gate::allows('view', $origin) ? $this->author($origin) : null;

        return Inertia::render('builds/show', [
            'build' => new BuildResource($build),
            'author' => $author,
            'copiedFrom' => $origin !== null && $originAuthor !== null
                ? ['id' => $origin->id, 'title' => $origin->title, 'author' => $originAuthor]
                : null,
            'likes' => fn (): array => [
                'count' => $build->likes_count,
                'liked' => $viewer !== null && $build->likers()->whereKey($viewer->id)->exists(),
            ],
            'can' => [
                'edit' => Gate::allows('update', $build),
                'copy' => Gate::allows('copy', $build),
                'like' => Gate::allows('like', $build),
            ],
            'palette' => PieceResource::collection($build->palettePieces()),
            'materials' => PieceResource::collection($build->pieces),
            'limits' => config('builds.limits'),
        ]);
    }

    public function edit(Build $build): Response
    {
        Gate::authorize('update', $build);

        $build->load(['steps']);

        return Inertia::render('builds/edit', [
            'build' => new BuildResource($build),
            'palette' => PieceResource::collection($build->palettePieces()),
            'officialPieces' => PieceResource::collection(
                Piece::query()->where('is_official', true)->orderBy('id')->get()
            ),
            'limits' => config('builds.limits'),
            'version' => $build->version,
            'games' => GameResource::collection(Game::query()->orderBy('name')->get()),
            'tags' => fn () => TagResource::collection($build->tags()->get()),
            'tagLimits' => ['count' => Tag::MAX_PER_BUILD, 'min' => Tag::MIN_LENGTH, 'max' => Tag::MAX_LENGTH],
        ]);
    }

    /** Save: replaces the title, the data and the steps in one go. */
    public function update(UpdateBuildRequest $request, Build $build, SaveBuild $saveBuild): RedirectResponse
    {
        /** @var BuildData $data */
        $data = $request->validated('data');

        /** @var array<array{title: string, note?: string|null}> $steps */
        $steps = $request->validated('steps');

        $saveBuild->handle($build, $request->string('title')->toString(), $data, $steps, $request->integer('version'));

        return back();
    }

    /** The Share dialog: who can see the build, and whether others may copy it. */
    public function updateSharing(UpdateBuildSharingRequest $request, Build $build, ChangeSharing $changeSharing): RedirectResponse
    {
        $changeSharing->handle(
            $build,
            $request->filled('visibility') ? BuildVisibility::from($request->string('visibility')->toString()) : null,
            $request->filled('allow_copy') ? $request->boolean('allow_copy') : null,
        );

        return back();
    }

    /** The game picker of the editor: the game this build is for, or none. Like sharing, it is saved at once. */
    public function updateGame(UpdateBuildGameRequest $request, Build $build, ChangeGame $changeGame): RedirectResponse
    {
        $changeGame->handle($build, $request->filled('game_id') ? $request->string('game_id')->toString() : null);

        return back();
    }

    /** The tags field of the editor: replaces all the tags of the build. Like sharing, it is saved at once. */
    public function updateTags(UpdateBuildTagsRequest $request, Build $build, ChangeTags $changeTags): RedirectResponse
    {
        /** @var list<string> $tags */
        $tags = $request->validated('tags');

        $changeTags->handle($build, $tags);

        return back();
    }

    public function destroy(Build $build, DeleteBuild $deleteBuild): RedirectResponse
    {
        Gate::authorize('delete', $build);

        $deleteBuild->handle($build);

        return to_route('builds.index');
    }
}
