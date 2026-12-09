<?php

namespace App\Actions\Users;

use App\Models\User;
use App\Support\Avatars;
use GdImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

final class SetAvatar
{
    /**
     * Makes the uploaded image the user's photo. The file is never stored as it came: it is
     * decoded, cropped to a square, resized and written again as WebP. That throws away
     * everything that was not pixels (GPS position in the photo, other data, anything hidden in
     * the file), and the name and the place on disk are ours, not the person's. The type and
     * the size were checked before, by UpdateAvatarRequest.
     *
     * @throws ValidationException when the file cannot be read as an image
     */
    public function handle(User $user, UploadedFile $file): void
    {
        $bytes = $this->square($this->decode($file));

        $disk = Avatars::disk();
        // A name nobody can guess, and a new one each time, so a changed photo is never
        // shown from a cache.
        $path = 'avatars/'.Str::lower((string) Str::ulid()).'.webp';

        if (! $disk->put($path, $bytes, 'public')) {
            throw new RuntimeException('The photo could not be saved.');
        }

        try {
            $old = $this->replacePath($user, $path);
        } catch (Throwable $exception) {
            $disk->delete($path);

            throw $exception;
        }

        if ($old !== null) {
            $disk->delete($old);
        }
    }

    /**
     * Stores the new path and returns the one it replaced. The user's row is locked while it
     * is read, so two uploads at the same time cannot both see the same old photo: each
     * deletes the file it really replaced, and none is left on the disk without an owner.
     */
    private function replacePath(User $user, string $path): ?string
    {
        return DB::transaction(function () use ($user, $path): ?string {
            $current = User::query()->whereKey($user->id)->lockForUpdate()->value('avatar_path');

            $user->forceFill(['avatar_path' => $path])->save();

            return is_string($current) ? $current : null;
        });
    }

    private function decode(UploadedFile $file): GdImage
    {
        $contents = $file->get();

        // `@` because a broken file makes GD print a warning, and the answer is already `false`.
        $image = $contents === false ? false : @imagecreatefromstring($contents);

        if ($image === false) {
            throw ValidationException::withMessages(['avatar' => __('avatars.unreadable')]);
        }

        return $image;
    }

    /** The middle square of the image, at the stored size, as WebP bytes. Keeps transparency. */
    private function square(GdImage $image): string
    {
        $width = imagesx($image);
        $height = imagesy($image);
        $side = min($width, $height);
        $size = max(1, config()->integer('avatars.size'));

        $square = imagecreatetruecolor($size, $size);
        $transparent = imagecolorallocatealpha($square, 0, 0, 0, 127);

        if ($transparent === false) {
            throw new RuntimeException('The image could not be prepared.');
        }

        imagealphablending($square, false);
        imagesavealpha($square, true);
        imagefill($square, 0, 0, $transparent);
        imagecopyresampled($square, $image, 0, 0, intdiv($width - $side, 2), intdiv($height - $side, 2), $size, $size, $side, $side);

        ob_start();
        imagewebp($square, null, config()->integer('avatars.quality'));
        $bytes = ob_get_clean();

        if ($bytes === false || $bytes === '') {
            throw new RuntimeException('The image could not be encoded.');
        }

        return $bytes;
    }
}
