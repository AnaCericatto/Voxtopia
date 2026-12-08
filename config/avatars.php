<?php

return [
    // Where the photos are kept: a disk from config/filesystems.php. "public" is a folder on
    // this server. To move them to S3 or Cloudflare R2 later, change this one value.
    'disk' => env('AVATAR_DISK', 'public'),

    // The photo that is stored: a square of this many pixels, whatever the person uploads.
    'size' => 256,

    // What an upload may be. The file is checked before it is opened: a 2 MB image can still be
    // a 30000 x 30000 picture that needs gigabytes to decode, so the size in pixels is limited too.
    'max_kilobytes' => 2048,
    'min_pixels' => 64,
    'max_pixels' => 2048,

    // WebP quality of the stored photo, 0 to 100.
    'quality' => 85,
];
