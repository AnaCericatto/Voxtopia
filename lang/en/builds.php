<?php

return [
    'limit_reached' => 'You have reached the limit of :limit builds. Delete one to create another.',
    'default_step_title' => 'Step :number',
    'conflict' => 'This build was saved somewhere else (another tab or device) since you opened it. Nothing was overwritten. Reload the page to get the latest version.',
    'share_empty' => 'An empty build cannot be shared. Add at least one block and save the build first.',
    'save_empty_shared' => 'A shared build cannot be saved empty. Add a block, or make the build private first.',
    'copy_title' => 'Copy of :title',
    'copy_not_allowed' => 'The owner of this build does not allow copies.',
    'like_own' => 'You cannot like your own build.',

    'errors' => [
        'data_invalid' => 'The build data is not in the expected format.',
        'version_unsupported' => 'This build was saved with a format version that is not supported.',
        'size_invalid' => 'The build size is not valid.',
        'palette_invalid' => 'The palette is not valid: it must list up to :limit different pieces.',
        'palette_piece_unavailable' => 'Palette entry :number uses a piece that does not exist or is not available to you.',
        'too_many_blocks' => 'The build has more blocks than the limit allows.',
        'block_malformed' => 'Block :number is not valid.',
        'block_out_of_bounds' => 'Block :number is outside the build area.',
        'palette_index_out_of_range' => 'Block :number uses a color that is not in the palette.',
        'rotation_invalid' => 'Block :number has an invalid rotation.',
        'step_out_of_range' => 'Block :number belongs to a step that does not exist.',
        'block_overlap' => 'Block :number is in a cell that is already used.',
    ],
];
