<?php

namespace App\Http\Controllers;

use App\Actions\Ai\AcceptPhoto;
use App\Http\Requests\StorePhotoImportRequest;
use App\Models\User;
use App\Support\Ai\PhotoImportRefused;
use App\Support\Ai\UnusablePhoto;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class PhotoImportController extends Controller
{
    /**
     * Upload the photo for a build. The job that reads it and the screen that shows the progress come
     * in a later task; for now the photo is accepted, re-encoded and kept, and the person is told.
     */
    public function store(StorePhotoImportRequest $request, AcceptPhoto $acceptPhoto): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        /** @var UploadedFile $file */
        $file = $request->file('photo');

        try {
            $acceptPhoto->handle($user, $file);
        } catch (UnusablePhoto $problem) {
            throw ValidationException::withMessages([
                'photo' => __('ai.photo.'.$problem->problem->value, [
                    'min' => config()->integer('ai.photo.min_edge'),
                    'megapixels' => intdiv(config()->integer('ai.photo.max_pixels'), 1_000_000),
                ]),
            ]);
        } catch (PhotoImportRefused $refused) {
            throw ValidationException::withMessages([
                'photo' => __('ai.refused.'.$refused->reason->value),
            ]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('ai.photo.received')]);

        return back();
    }
}
