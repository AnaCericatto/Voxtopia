<?php

namespace App\Support\Ai;

use App\Enums\PhotoProviderError;
use RuntimeException;

/**
 * The provider could not give a plan. This is about the provider (down, slow, said no), not about the
 * plan: a plan that comes back but breaks a rule is the validator's business (InvalidPhotoPlan).
 */
final class PhotoProviderException extends RuntimeException
{
    public function __construct(public readonly PhotoProviderError $reason, string $message = '')
    {
        parent::__construct($message !== '' ? $message : "The photo provider failed: {$reason->value}");
    }
}
