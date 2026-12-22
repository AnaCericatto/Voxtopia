<?php

namespace App\Enums;

/**
 * Why a provider could not give a plan for a photo. The queue job decides what to do from this
 * (retry, or tell the user), so the reason is a code and not a message.
 */
enum PhotoProviderError: string
{
    case Unavailable = 'provider_unavailable';
    case Timeout = 'provider_timeout';
    case Refused = 'provider_refused';

    /**
     * Whether trying again can help. A refusal will be the same the second time, and trying again
     * would only spend money.
     */
    public function retryable(): bool
    {
        return match ($this) {
            self::Unavailable, self::Timeout => true,
            self::Refused => false,
        };
    }
}
