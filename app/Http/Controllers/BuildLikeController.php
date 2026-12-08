<?php

namespace App\Http\Controllers;

use App\Actions\Builds\SetLike;
use App\Models\Build;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class BuildLikeController extends Controller
{
    /** Like. Saying it twice is fine: the second time changes nothing. */
    public function update(Request $request, Build $build, SetLike $setLike): RedirectResponse
    {
        Gate::authorize('like', $build);

        /** @var User $user */
        $user = $request->user();

        $setLike->handle($build, $user, true);

        return back();
    }

    /**
     * Remove the like. Needs the same visibility as looking at the build, so a private build
     * still answers 404 and nobody learns that it exists.
     */
    public function destroy(Request $request, Build $build, SetLike $setLike): RedirectResponse
    {
        Gate::authorize('view', $build);

        /** @var User $user */
        $user = $request->user();

        $setLike->handle($build, $user, false);

        return back();
    }

    /** The way back after "Log in to like": the build's page, where the person presses Like. */
    public function start(Build $build): RedirectResponse
    {
        Gate::authorize('view', $build);

        return to_route('builds.show', $build);
    }
}
