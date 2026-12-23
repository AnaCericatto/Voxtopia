<?php

namespace App\Support\Ai;

use App\Models\PhotoImport;
use App\Models\User;
use Carbon\CarbonInterface;

/**
 * How many photos a user may turn into builds in a calendar month (`ai.quota.photos_per_month`).
 *
 * The count comes from the database every time, never from a counter that could drift. An import uses
 * up a photo from the moment it is accepted, unless it was blocked or failed before spending anything
 * (see PhotoImport::scopeCountingTowardQuota). The month is the calendar month of the app's timezone (UTC).
 *
 * This only answers the question. Making two requests at the same time agree on the answer is the job of
 * StartPhotoImport, which locks the user before it asks.
 */
final class AiQuota
{
    public function __construct(private readonly int $photosPerMonth) {}

    public static function fromConfig(): self
    {
        return new self(config()->integer('ai.quota.photos_per_month'));
    }

    public function limit(): int
    {
        return $this->photosPerMonth;
    }

    public function used(User $user, ?CarbonInterface $at = null): int
    {
        return PhotoImport::query()
            ->where('user_id', $user->id)
            ->inMonth($at ?? now())
            ->countingTowardQuota()
            ->count();
    }

    public function remaining(User $user, ?CarbonInterface $at = null): int
    {
        return max(0, $this->photosPerMonth - $this->used($user, $at));
    }
}
