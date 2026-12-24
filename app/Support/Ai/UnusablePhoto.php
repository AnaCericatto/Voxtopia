<?php

namespace App\Support\Ai;

use App\Enums\PhotoProblem;
use RuntimeException;

/** The photo cannot be used. An expected answer for the person to read, not a failure of ours. */
final class UnusablePhoto extends RuntimeException
{
    public function __construct(public readonly PhotoProblem $problem)
    {
        parent::__construct("The photo cannot be used: {$problem->value}");
    }
}
