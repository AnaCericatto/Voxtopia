<?php

namespace App\Actions\Ai;

use App\Enums\PhotoImportStatus;
use App\Enums\PhotoProblem;
use App\Models\PhotoImport;
use App\Models\User;
use App\Support\Ai\PhotoImportRefused;
use App\Support\Ai\PhotoReencoder;
use App\Support\Ai\PhotoStore;
use App\Support\Ai\UnusablePhoto;
use Illuminate\Http\UploadedFile;
use Throwable;

/**
 * Takes an uploaded photo and leaves a queued import with its photo waiting on the private disk.
 *
 * The order matters:
 *  1. The photo is decoded and re-encoded first. It costs no database row, so a file that is not a photo
 *     leaves nothing behind and does not use up the person's quota.
 *  2. StartPhotoImport checks the limits of the person and records the `queued` import.
 *  3. Only then is the new file written, under the id of the import.
 *
 * If the write fails, the import is closed as failed (it cost nothing, so it does not count towards the
 * quota and the person can try again) and the error goes on. The original upload is never stored.
 */
final class AcceptPhoto
{
    public function __construct(private readonly StartPhotoImport $startPhotoImport) {}

    /**
     * @throws UnusablePhoto when the file is not a photo we can use
     * @throws PhotoImportRefused when the person has a running import or has used the month's photos
     */
    public function handle(User $user, UploadedFile $file): PhotoImport
    {
        $contents = $file->get();

        if ($contents === false) {
            throw new UnusablePhoto(PhotoProblem::Unreadable);
        }

        $jpeg = PhotoReencoder::fromConfig()->handle($contents);
        unset($contents);

        $import = $this->startPhotoImport->handle($user, config()->string('ai.provider'));

        try {
            PhotoStore::put($import->id, $jpeg);
        } catch (Throwable $exception) {
            PhotoStore::delete($import->id);

            $import->forceFill([
                'status' => PhotoImportStatus::Failed,
                'error_code' => 'photo_not_stored',
                'photo_deleted_at' => now(),
            ])->save();

            throw $exception;
        }

        return $import;
    }
}
