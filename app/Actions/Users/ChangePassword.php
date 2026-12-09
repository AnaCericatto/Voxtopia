<?php

namespace App\Actions\Users;

use App\Models\User;
use Illuminate\Support\Facades\Auth;

final class ChangePassword
{
    /**
     * Sets a new password for the signed-in user and ends the sessions on their other devices
     * (a stolen or forgotten session stops working), keeping the current one. The current
     * password was checked before, by PasswordUpdateRequest.
     */
    public function handle(User $user, string $password): void
    {
        $user->update(['password' => $password]);

        Auth::logoutOtherDevices($password);
    }
}
