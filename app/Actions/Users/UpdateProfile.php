<?php

namespace App\Actions\Users;

use App\Models\User;

final class UpdateProfile
{
    /**
     * Saves the name, username, email and bio. A new email address is not verified yet, so the
     * verification is cleared and the person has to confirm it again. The fields were validated
     * before, by ProfileUpdateRequest (which also asks for the password when the email changes).
     *
     * @param  array<mixed>  $attributes
     */
    public function handle(User $user, array $attributes): void
    {
        $user->fill($attributes);

        if ($user->isDirty('email')) {
            $user->email_verified_at = null;
        }

        $user->save();
    }
}
