<?php

namespace App\Actions\Users;

use App\Models\User;
use App\Support\Avatars;

final class RemoveAvatar
{
    /**
     * Deletes the user's photo, so the initials show again. Also called before an account is
     * deleted, so no photo is left on the disk without an owner.
     */
    public function handle(User $user): void
    {
        $path = $user->avatar_path;

        if ($path === null) {
            return;
        }

        $user->forceFill(['avatar_path' => null])->save();

        Avatars::disk()->delete($path);
    }
}
