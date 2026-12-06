import type {
    BlockTuple,
    BuildData,
    BuildStep,
    PieceDescriptor,
    Rotation,
} from '@/types';
import { pruneUnused } from './palette';
import { cellKey } from './state';
import type { Block, EditorBuild } from './state';
import { BUILD_DATA_VERSION, validateBuildData } from './validate';
import type { BuildDataViolation, ValidationLimits } from './validate';

/** Thrown when saved data cannot be turned into an editor build. */
export class BuildFormatError extends Error {
    violations: BuildDataViolation[];

    constructor(message: string, violations: BuildDataViolation[] = []) {
        super(message);
        this.name = 'BuildFormatError';
        this.violations = violations;
    }
}

/**
 * From the editor to what the server stores. Blocks come out in a fixed order (layer,
 * row, column), so saving the same build twice gives the same JSON.
 */
export function serialize(build: EditorBuild): {
    data: BuildData;
    steps: BuildStep[];
} {
    const { size } = build;
    const { palette, indexes } = pruneUnused(build.palette, build.blocks);

    const blocks = [...build.blocks.values()]
        .sort(
            (a, b) =>
                cellKey(size, a.x, a.y, a.z) - cellKey(size, b.x, b.y, b.z),
        )
        .map((block): BlockTuple => [
            block.x,
            block.y,
            block.z,
            indexes[block.piece] ?? block.piece,
            block.rotation,
            block.step,
        ]);

    return {
        data: {
            version: BUILD_DATA_VERSION,
            size: { w: size.w, h: size.h, d: size.d },
            palette: palette.map((piece) => piece.id),
            blocks,
        },
        steps: build.steps.map((step) => ({
            title: step.title,
            note: step.note,
        })),
    };
}

/**
 * From what the server sends to an editor build. The data is checked with the same
 * rules as the server, so unknown versions and broken blocks are rejected here.
 *
 * @param palette the palette pieces in palette order (the `palette` prop of the page)
 * @throws BuildFormatError
 */
export function deserialize(
    data: unknown,
    steps: BuildStep[],
    palette: PieceDescriptor[],
    limits: ValidationLimits,
): EditorBuild {
    if (steps.length === 0) {
        throw new BuildFormatError('A build needs at least one step.');
    }

    const violations = validateBuildData(data, steps.length, limits);

    if (violations.length > 0) {
        const codes = violations.map((violation) => violation.code).join(', ');

        throw new BuildFormatError(`Invalid build data: ${codes}`, violations);
    }

    // The checks above guarantee the shape.
    const valid = data as BuildData;

    if (!samePieceIds(palette, valid.palette)) {
        throw new BuildFormatError(
            'The palette pieces do not match the build data.',
        );
    }

    const blocks = new Map<number, Block>();

    for (const [x, y, z, piece, rotation, step] of valid.blocks) {
        blocks.set(cellKey(valid.size, x, y, z), {
            x,
            y,
            z,
            piece,
            rotation: rotation as Rotation,
            step,
        });
    }

    return {
        size: { w: valid.size.w, h: valid.size.h, d: valid.size.d },
        palette: [...palette],
        blocks,
        steps: steps.map((step) => ({ title: step.title, note: step.note })),
    };

    /** Whether the pieces have exactly these ids, in this order. */
    function samePieceIds(pieces: PieceDescriptor[], ids: string[]): boolean {
        return (
            pieces.length === ids.length &&
            pieces.every((piece, index) => piece.id === ids[index])
        );
    }
}
