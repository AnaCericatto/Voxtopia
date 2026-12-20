<?php

namespace App\Support\PhotoPlans;

use RuntimeException;

/**
 * A plan that breaks a rule. The plan is refused as a whole: nothing is clipped or repaired, because
 * a plan the AI got wrong is not something to guess about.
 */
final class InvalidPhotoPlan extends RuntimeException
{
    /**
     * @param  list<PhotoPlanViolation>  $violations
     */
    public function __construct(public readonly array $violations)
    {
        parent::__construct('The photo plan is not valid: '.implode(', ', array_map(
            fn (PhotoPlanViolation $violation): string => $violation->code->value.($violation->index === null ? '' : " (box {$violation->index})"),
            $violations,
        )));
    }
}
