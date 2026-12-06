import type {
    BlockTuple,
    BuildDataError,
    BuildLimits,
    BuildSize,
} from '@/types';
import { cellKey, insideGrid } from './state';

/** One problem found in the build data; `index` is the block it belongs to. */
export type BuildDataViolation = {
    code: BuildDataError;
    index?: number;
};

/** The limits the structural rules need. */
export type ValidationLimits = Pick<
    BuildLimits,
    'width' | 'height' | 'depth' | 'blocks' | 'palette'
>;

/** Same as `data_version` and `max_errors` in config/builds.php. */
export const BUILD_DATA_VERSION = 1;
const MAX_ERRORS = 10;

/** Piece ids are lowercase ULIDs (what the server generates). */
const PIECE_ID = /^[0-9a-z]{26}$/;

/**
 * The structural rules for the build data, format v1. This is the twin of
 * App\Support\Builds\BuildDataValidator: both must give the same answer for
 * tests/fixtures/build-validation.json. The server stays the final judge, and it
 * also checks that the palette pieces exist and are visible to the user.
 *
 * @returns the problems found, in block order. An empty list means valid.
 */
export function validateBuildData(
    data: unknown,
    stepCount: number,
    limits: ValidationLimits,
    maxErrors: number = MAX_ERRORS,
): BuildDataViolation[] {
    if (!isObject(data)) {
        return [{ code: 'data_invalid' }];
    }

    // Problems with the frame stop the check: the blocks cannot be read without it.
    if (data.version !== BUILD_DATA_VERSION) {
        return [{ code: 'version_unsupported' }];
    }

    const size = readSize(data.size, limits);
    if (size === null) {
        return [{ code: 'size_invalid' }];
    }

    const palette = data.palette;
    if (!isValidPalette(palette, limits.palette)) {
        return [{ code: 'palette_invalid' }];
    }

    const blocks = data.blocks;
    if (!Array.isArray(blocks)) {
        return [{ code: 'data_invalid' }];
    }

    if (blocks.length > limits.blocks) {
        return [{ code: 'too_many_blocks' }];
    }

    return validateBlocks(
        blocks,
        { size, paletteCount: palette.length, stepCount },
        maxErrors,
    );
}

/** What every block is checked against. */
type BlockRules = {
    size: BuildSize;
    paletteCount: number;
    stepCount: number;
};

function validateBlocks(
    blocks: unknown[],
    rules: BlockRules,
    maxErrors: number,
): BuildDataViolation[] {
    const violations: BuildDataViolation[] = [];
    const occupied = new Set<number>();

    for (let index = 0; index < blocks.length; index++) {
        const block = blocks[index];

        if (!isSixIntegers(block)) {
            violations.push({ code: 'block_malformed', index });
        } else {
            for (const code of brokenRules(block, rules)) {
                violations.push({ code, index });
            }

            // Every block is one whole cell for now (cubes). When shapes arrive,
            // the footprint of each piece replaces this single cell.
            const [x, y, z] = block;

            if (insideGrid(rules.size, x, y, z)) {
                const cell = cellKey(rules.size, x, y, z);

                if (occupied.has(cell)) {
                    violations.push({ code: 'block_overlap', index });
                }
                occupied.add(cell);
            }
        }

        if (violations.length >= maxErrors) {
            break;
        }
    }

    return violations.slice(0, maxErrors);
}

/**
 * The rules one well-formed block breaks, in a fixed order. Overlap is not here: it
 * needs to know the other blocks.
 */
function brokenRules(
    [x, y, z, paletteIndex, rotation, step]: BlockTuple,
    { size, paletteCount, stepCount }: BlockRules,
): BuildDataError[] {
    const broken: BuildDataError[] = [];

    if (!insideGrid(size, x, y, z)) {
        broken.push('block_out_of_bounds');
    }
    if (paletteIndex < 0 || paletteIndex >= paletteCount) {
        broken.push('palette_index_out_of_range');
    }
    if (rotation < 0 || rotation > 3) {
        broken.push('rotation_invalid');
    }
    if (step < 0 || step >= stepCount) {
        broken.push('step_out_of_range');
    }

    return broken;
}

function readSize(size: unknown, limits: ValidationLimits): BuildSize | null {
    if (!isObject(size)) {
        return null;
    }

    const { w, h, d } = size;

    if (
        typeof w !== 'number' ||
        typeof h !== 'number' ||
        typeof d !== 'number' ||
        !Number.isInteger(w) ||
        !Number.isInteger(h) ||
        !Number.isInteger(d)
    ) {
        return null;
    }

    if (
        w < 1 ||
        w > limits.width ||
        h < 1 ||
        h > limits.height ||
        d < 1 ||
        d > limits.depth
    ) {
        return null;
    }

    return { w, h, d };
}

function isValidPalette(value: unknown, max: number): value is string[] {
    if (!Array.isArray(value) || value.length > max) {
        return false;
    }

    for (const id of value) {
        if (typeof id !== 'string' || !PIECE_ID.test(id)) {
            return false;
        }
    }

    return new Set(value).size === value.length;
}

function isSixIntegers(block: unknown): block is BlockTuple {
    return (
        Array.isArray(block) &&
        block.length === 6 &&
        block.every((value) => Number.isInteger(value))
    );
}

/** Like PHP's is_array: objects and arrays both count, null does not. */
function isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}
