<?php

namespace App\Actions\Builds;

use App\Models\Build;
use App\Models\User;
use Illuminate\Support\Facades\DB;

final class SetLike
{
    /**
     * Makes the user's like on the build be `$liked`. It says what the end state is, not "toggle",
     * so a double click or a retried request changes nothing the second time. The counter moves
     * by the number of rows that really changed, in the same transaction, so it always matches
     * the rows in `likes` and never goes below zero. Whether the user may like is decided before,
     * by BuildPolicy::like.
     */
    public function handle(Build $build, User $user, bool $liked): void
    {
        DB::transaction(function () use ($build, $user, $liked): void {
            $changed = $liked
                // The primary key makes a second insert do nothing, even when two requests run at once.
                ? DB::table('likes')->insertOrIgnore([
                    ['user_id' => $user->id, 'build_id' => $build->id, 'created_at' => now()],
                ])
                : DB::table('likes')->where('user_id', $user->id)->where('build_id', $build->id)->delete();

            if ($changed === 0) {
                return;
            }

            // Through the query builder, so updated_at stays as it was: a like is not an edit.
            $counter = Build::withTrashed()->whereKey($build->id)->toBase();

            if ($liked) {
                $counter->increment('likes_count', $changed);
            } else {
                $counter->decrement('likes_count', $changed);
            }
        });
    }
}
