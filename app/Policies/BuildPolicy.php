<?php

namespace App\Policies;

use App\Enums\BuildVisibility;
use App\Models\Build;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class BuildPolicy
{
    public function viewAny(User $user): bool
    {
        return true; // the list is always scoped to the owner's own builds
    }

    /** The owner always; everyone else only when the build is unlisted or public. */
    public function view(?User $user, Build $build): Response
    {
        return $build->visibility !== BuildVisibility::Private
            ? Response::allow()
            : $this->ownerOnly($user, $build);
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(?User $user, Build $build): Response
    {
        return $this->ownerOnly($user, $build);
    }

    public function delete(?User $user, Build $build): Response
    {
        return $this->ownerOnly($user, $build);
    }

    /** Changing who can see the build, and whether it can be copied. */
    public function share(?User $user, Build $build): Response
    {
        return $this->ownerOnly($user, $build);
    }

    /**
     * Copying. The owner can always copy their own build (a duplicate). Anyone else only when
     * they can see the build and its owner allows copies. A private build answers 404, as everywhere.
     */
    public function copy(User $user, Build $build): Response
    {
        if ($build->user_id === $user->id) {
            return Response::allow();
        }

        if ($build->visibility === BuildVisibility::Private) {
            return Response::denyAsNotFound();
        }

        return $build->allow_copy ? Response::allow() : Response::deny(__('builds.copy_not_allowed'));
    }

    /**
     * Liking: only public builds, and not your own. Anything that is not public answers 404, as
     * everywhere, so an unlisted or private build is never confirmed to a stranger.
     */
    public function like(User $user, Build $build): Response
    {
        if ($build->visibility !== BuildVisibility::Public) {
            return Response::denyAsNotFound();
        }

        return $build->user_id === $user->id ? Response::deny(__('builds.like_own')) : Response::allow();
    }

    // Someone else's private build answers 404, so nobody learns that it exists.
    private function ownerOnly(?User $user, Build $build): Response
    {
        return $user !== null && $build->user_id === $user->id
            ? Response::allow()
            : Response::denyAsNotFound();
    }
}
