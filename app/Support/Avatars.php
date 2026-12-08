<?php

namespace App\Support;

use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Support\Facades\Storage;

/** Where profile photos live. Everything that touches the files goes through here. */
final class Avatars
{
    public static function disk(): FilesystemAdapter
    {
        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk(config()->string('avatars.disk'));

        return $disk;
    }

    /** The public address of a stored photo, or null when the person has none. */
    public static function url(?string $path): ?string
    {
        return $path === null ? null : self::disk()->url($path);
    }
}
