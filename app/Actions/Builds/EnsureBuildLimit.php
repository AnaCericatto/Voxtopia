<?php

namespace App\Actions\Builds;

use App\Models\User;
use App\Support\Builds\BuildLimits;
use Illuminate\Validation\ValidationException;

final class EnsureBuildLimit
{
    /**
     * Checks that the user can have one more build. Call it inside a transaction: it locks
     * the user's row, so two requests at the same time cannot both pass the check.
     *
     * @throws ValidationException when the user already has the maximum number of builds
     */
    public function handle(User $user): void
    {
        User::query()->whereKey($user->id)->lockForUpdate()->first();

        $limit = BuildLimits::fromConfig()->buildsPerUser;

        if ($user->builds()->count() >= $limit) {
            throw ValidationException::withMessages([
                'limit' => __('builds.limit_reached', ['limit' => $limit]),
            ]);
        }
    }
}
