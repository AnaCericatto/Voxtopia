<?php

namespace App\Support\Ai;

use InvalidArgumentException;

/**
 * The photo a provider looks at: the bytes and the type, after upload has checked and re-encoded it.
 * Keeping it a plain value means a provider never needs to know how or where the photo is stored.
 */
final readonly class PhotoInput
{
    public const MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

    public function __construct(public string $bytes, public string $mimeType)
    {
        if ($bytes === '') {
            throw new InvalidArgumentException('A photo cannot be empty.');
        }

        if (! in_array($mimeType, self::MIME_TYPES, true)) {
            throw new InvalidArgumentException("Not a photo type we accept: {$mimeType}");
        }
    }
}
