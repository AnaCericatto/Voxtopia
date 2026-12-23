<?php

namespace App\Enums;

/**
 * Where a photo import is. The same words are in the database check `photo_imports_status_check`
 * (migration create_photo_imports_table), and a test fails if the two drift apart.
 */
enum PhotoImportStatus: string
{
    /** Accepted and waiting for the queue worker. */
    case Queued = 'queued';

    /** The job is running. It holds a budget reservation. */
    case Processing = 'processing';

    /** A build was made from the photo. */
    case Done = 'done';

    /** The job ended without a build (the provider failed, the plan was refused, ...). */
    case Failed = 'failed';

    /** Refused by one of our own limits before the provider was called. Never costs, never counts. */
    case Blocked = 'blocked';

    /**
     * Whether the import is still running. A user can have one of these at a time, and only these
     * may hold a budget reservation.
     */
    public function isActive(): bool
    {
        return match ($this) {
            self::Queued, self::Processing => true,
            self::Done, self::Failed, self::Blocked => false,
        };
    }

    /**
     * The words of the active statuses, for queries.
     *
     * @return list<string>
     */
    public static function activeValues(): array
    {
        return array_map(
            fn (self $status): string => $status->value,
            array_values(array_filter(self::cases(), fn (self $status): bool => $status->isActive())),
        );
    }
}
