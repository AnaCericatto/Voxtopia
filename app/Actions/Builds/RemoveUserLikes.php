<?php

namespace App\Actions\Builds;

use App\Models\Build;
use App\Models\User;
use Illuminate\Support\Facades\DB;

final class RemoveUserLikes
{
    /**
     * Takes the user's likes off the counters of the builds they liked. Call it right before
     * deleting the user: the database removes the rows by itself (cascade), but it cannot
     * fix the counters.
     */
    public function handle(User $user): void
    {
        DB::transaction(function () use ($user): void {
            Build::withTrashed()
                ->whereIn('id', DB::table('likes')->where('user_id', $user->id)->select('build_id'))
                ->toBase()
                ->decrement('likes_count');

            DB::table('likes')->where('user_id', $user->id)->delete();
        });
    }
}
