<?php

namespace App\Http\Controllers\Settings;

use App\Actions\Users\RemoveAvatar;
use App\Actions\Users\SetAvatar;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\UpdateAvatarRequest;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Inertia\Inertia;

class AvatarController extends Controller
{
    /** Upload a new photo (the browser already cropped it; the server crops it again anyway). */
    public function store(UpdateAvatarRequest $request, SetAvatar $setAvatar): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        /** @var UploadedFile $file */
        $file = $request->file('avatar');

        $setAvatar->handle($user, $file);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Photo updated.')]);

        return back();
    }

    /** Go back to the initials. */
    public function destroy(Request $request, RemoveAvatar $removeAvatar): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        $removeAvatar->handle($user);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Photo removed.')]);

        return back();
    }
}
