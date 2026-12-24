<?php

namespace App\Support\Ai;

use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

/**
 * Where the photo of an import waits for its job. Everything that touches the files goes through here.
 *
 * The name is the id of the import (a ULID we made), never anything the person typed, and the disk is
 * private: there is no URL for a photo. The queue job reads it from here, and it is deleted when the job
 * ends (DeleteImportPhoto).
 */
final class PhotoStore
{
    public static function disk(): FilesystemAdapter
    {
        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk(config()->string('ai.photo.disk'));

        return $disk;
    }

    public static function path(string $importId): string
    {
        return $importId.'.jpg';
    }

    /** @throws RuntimeException when the file cannot be written */
    public static function put(string $importId, string $jpeg): void
    {
        if (! self::disk()->put(self::path($importId), $jpeg, 'private')) {
            throw new RuntimeException('The photo could not be saved.');
        }
    }

    public static function get(string $importId): ?string
    {
        return self::disk()->get(self::path($importId));
    }

    public static function exists(string $importId): bool
    {
        return self::disk()->exists(self::path($importId));
    }

    /** True when the file is gone afterwards, also when there was none. False only when it could not be removed. */
    public static function delete(string $importId): bool
    {
        return self::disk()->delete(self::path($importId));
    }
}
