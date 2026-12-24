<?php

return [
    // One line for each case of App\Enums\PhotoProblem, named after its value.
    'photo' => [
        'received' => 'Photo received.',
        'type' => 'Use a JPEG, PNG or WebP photo.',
        'too_large' => 'That photo is bigger than :mb MB. Choose a smaller one.',
        'unreadable' => 'That file could not be read as a photo. Try a JPEG, PNG or WebP photo.',
        'too_small' => 'That photo is too small. It needs at least :min pixels on each side.',
        'too_many_pixels' => 'That photo has too many pixels (more than :megapixels million). Choose a smaller one.',
    ],

    // One line for each case of App\Enums\PhotoImportRefusal, named after its value.
    'refused' => [
        'quota_exceeded' => 'You have used all your photos for this month. They come back on the 1st.',
        'budget_exceeded' => 'Photos are paused for the rest of this month. Try again next month.',
        'already_running' => 'A photo is already being turned into a build. Wait for it to finish.',
    ],
];
