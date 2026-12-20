<?php

namespace App\Enums;

/**
 * Stable codes for problems in a photo plan (the compact plan the AI returns, see
 * docs/m2.5-ai-and-sign-in.md). The Python service reports the same codes, and the shared
 * vectors compare them (tests/fixtures/photo-plan.json).
 */
enum PhotoPlanError: string
{
    case PlanInvalid = 'plan_invalid';
    case VersionUnsupported = 'version_unsupported';
    case SizeInvalid = 'size_invalid';
    case PaletteInvalid = 'palette_invalid';
    case NoBoxes = 'no_boxes';
    case TooManyBoxes = 'too_many_boxes';
    case BoxMalformed = 'box_malformed';
    case BoxOutOfBounds = 'box_out_of_bounds';
    case PaletteIndexOutOfRange = 'palette_index_out_of_range';
    case TooManyBlocks = 'too_many_blocks';
}
