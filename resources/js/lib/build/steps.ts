import type { Block } from './state';

/**
 * How many blocks each step has. The result has one number per step, in step order, so
 * `counts[2]` is the number of blocks in the third step. A block that points at a step
 * that does not exist is ignored (the store never makes one, and the validators reject
 * it on the server).
 */
export function countByStep(
    blocks: Map<number, Block>,
    stepCount: number,
): number[] {
    const counts = Array.from({ length: stepCount }, () => 0);

    for (const block of blocks.values()) {
        if (block.step >= 0 && block.step < stepCount) {
            counts[block.step] = (counts[block.step] ?? 0) + 1;
        }
    }

    return counts;
}

/**
 * Where a step number goes when step `removed` is deleted: its own blocks go to the
 * previous step, and the later steps move down by one.
 */
export function stepAfterRemoving(step: number, removed: number): number {
    if (step === removed) {
        return removed - 1;
    }

    return step > removed ? step - 1 : step;
}

/** The blocks after deleting a step. Blocks that keep their step are not copied. */
export function removeStep(
    blocks: Map<number, Block>,
    removed: number,
): Map<number, Block> {
    const next = new Map<number, Block>();

    for (const [key, block] of blocks) {
        const step = stepAfterRemoving(block.step, removed);

        next.set(key, step === block.step ? block : { ...block, step });
    }

    return next;
}

/**
 * The last step whose blocks are shown, or null when every step is shown. This is the
 * value the views pass on: "hide later steps" with step 2 current means "show steps 0
 * to 2".
 */
export function lastShownStep(
    hideLaterSteps: boolean,
    currentStep: number,
): number | null {
    return hideLaterSteps ? currentStep : null;
}

/**
 * Whether a block can be seen, and so can be changed. A block of a later step is hidden
 * while "hide later steps" is on, and what is hidden cannot be removed, replaced,
 * turned, picked or moved by accident.
 */
export function isStepShown(
    blockStep: number,
    lastShown: number | null,
): boolean {
    return lastShown === null || blockStep <= lastShown;
}
