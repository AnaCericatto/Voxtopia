<?php

namespace App\Actions\Ai;

use App\Models\PhotoImport;
use App\Support\Ai\PhotoStore;
use RuntimeException;

/**
 * Deletes the photo of an import and records when. The job calls it when it ends, whatever the result
 * (done, failed or blocked), so no photo stays on the disk after its job.
 *
 * It can be called again: a photo that is already gone is not an error, and the first time stays.
 * `photo_deleted_at` is only set once the file is really gone, so it never says "deleted" about a
 * photo that is still there. When the file cannot be removed it throws, so the job's own retry (or the
 * person looking at the logs) sees it instead of it being forgotten.
 */
final class DeleteImportPhoto
{
    /** @throws RuntimeException when the file could not be removed */
    public function handle(PhotoImport $import): void
    {
        if (! PhotoStore::delete($import->id)) {
            throw new RuntimeException("The photo of import {$import->id} could not be deleted.");
        }

        if ($import->photo_deleted_at === null) {
            $import->forceFill(['photo_deleted_at' => now()])->save();
        }
    }
}
