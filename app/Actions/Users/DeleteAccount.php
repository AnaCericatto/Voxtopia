<?php

namespace App\Actions\Users;

use App\Actions\Builds\RemoveUserLikes;
use App\Models\PhotoImport;
use App\Models\User;
use App\Support\Ai\PhotoStore;
use App\Support\Avatars;
use Illuminate\Support\Facades\DB;

final class DeleteAccount
{
    public function __construct(private readonly RemoveUserLikes $removeUserLikes) {}

    /**
     * Deletes the user and everything that cannot go by itself (the database removes the rows
     * by cascade). It is all or nothing: if a step fails, the account stays whole. The photo
     * file goes last, after the commit, because a deleted file cannot be brought back.
     * Signing the person out is the caller's job: it depends on the request.
     */
    public function handle(User $user): void
    {
        $avatarPath = $user->avatar_path;
        $imports = PhotoImport::query()->where('user_id', $user->id)->whereNull('photo_deleted_at')->get(['id']);

        DB::transaction(function () use ($user): void {
            // The likes go with the user, and the counters of the builds they liked must follow.
            $this->removeUserLikes->handle($user);

            $user->delete();
        });

        if ($avatarPath !== null) {
            Avatars::disk()->delete($avatarPath);
        }

        foreach ($imports as $import) {
            PhotoStore::delete($import->id);
        }
    }
}
