<?php

namespace App\Support\Ai;

use App\Enums\PhotoImportRefusal;
use RuntimeException;

/**
 * A photo import was stopped by one of our own limits. This is an expected answer, not a failure:
 * the screen shows a message for `$reason`.
 */
final class PhotoImportRefused extends RuntimeException
{
    public function __construct(public readonly PhotoImportRefusal $reason)
    {
        parent::__construct("The photo import was refused: {$reason->value}");
    }
}
