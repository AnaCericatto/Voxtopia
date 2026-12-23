<?php

namespace App\Enums;

/**
 * Why a photo import was not started or not allowed to spend money. These are codes, not messages:
 * the screen turns them into words.
 */
enum PhotoImportRefusal: string
{
    /** The user has used all their photos for this calendar month. */
    case QuotaExceeded = 'quota_exceeded';

    /** Everybody together has spent (or reserved) the month's money. */
    case BudgetExceeded = 'budget_exceeded';

    /** The user already has an import that is queued or running. */
    case AlreadyRunning = 'already_running';
}
