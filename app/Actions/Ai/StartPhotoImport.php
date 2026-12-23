<?php

namespace App\Actions\Ai;

use App\Enums\PhotoImportRefusal;
use App\Enums\PhotoImportStatus;
use App\Models\PhotoImport;
use App\Models\User;
use App\Support\Ai\AiQuota;
use App\Support\Ai\PhotoImportRefused;
use Illuminate\Support\Facades\DB;

/**
 * Accepts a photo: checks the two limits that belong to the user and, if both pass, records a queued import.
 *
 *  - one import at a time (queued or running);
 *  - the month's quota of photos.
 *
 * The user's row is locked first, like EnsureBuildLimit does, so two requests from the same person at
 * the same moment cannot both pass. The database has a second wall behind this one: a unique index on
 * the active imports of a user (see the migration).
 *
 * The global money limit is not checked here. It is the job's business (AiBudget::reserve), because it
 * is about the call, and the user is only told "no" for it if the call really cannot be paid.
 */
final class StartPhotoImport
{
    /**
     * @throws PhotoImportRefused when the user already has a running import or has used the month's photos
     */
    public function handle(User $user, string $provider): PhotoImport
    {
        return DB::transaction(function () use ($user, $provider): PhotoImport {
            User::query()->whereKey($user->id)->lockForUpdate()->first();

            if (PhotoImport::query()->where('user_id', $user->id)->active()->exists()) {
                throw new PhotoImportRefused(PhotoImportRefusal::AlreadyRunning);
            }

            if (AiQuota::fromConfig()->remaining($user) < 1) {
                throw new PhotoImportRefused(PhotoImportRefusal::QuotaExceeded);
            }

            $import = new PhotoImport;
            $import->forceFill([
                'user_id' => $user->id,
                'status' => PhotoImportStatus::Queued,
                'provider' => $provider,
            ])->save();

            $import->refresh();

            return $import;
        });
    }
}
