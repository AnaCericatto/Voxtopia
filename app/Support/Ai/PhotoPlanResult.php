<?php

namespace App\Support\Ai;

/**
 * What a provider gives back: the plan it wrote and what that cost in tokens.
 *
 * `$plan` is **not trusted**. It is whatever the model wrote, already decoded from JSON, and it may be
 * anything. The caller must pass it through `PhotoPlanValidator` (or `PhotoPlanExpander::expand()`,
 * which does) before using it.
 */
final readonly class PhotoPlanResult
{
    public function __construct(
        public mixed $plan,
        public int $inputTokens,
        public int $outputTokens,
    ) {}
}
