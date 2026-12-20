<?php

namespace App\Support\PhotoPlans;

use App\Enums\PhotoPlanError;

/**
 * One problem found in a photo plan. `index` is the position of the box the problem belongs to,
 * when there is one.
 */
final readonly class PhotoPlanViolation
{
    public function __construct(
        public PhotoPlanError $code,
        public ?int $index = null,
    ) {}
}
