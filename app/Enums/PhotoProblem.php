<?php

namespace App\Enums;

/**
 * What can be wrong with an uploaded photo once its content has been looked at. The word is also the
 * key of the message in lang/en/ai.php (`ai.photo.<word>`), and a test fails if a case has no message.
 */
enum PhotoProblem: string
{
    /** Not a JPEG, PNG or WebP that can be decoded, whatever the name or the browser said. */
    case Unreadable = 'unreadable';

    /** Too few pixels on one side to see a building. */
    case TooSmall = 'too_small';

    /** So many pixels that decoding it could use all the memory of the process. */
    case TooManyPixels = 'too_many_pixels';
}
