import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';

import type {
    BuildLimits,
    BuildStep,
    PieceDescriptor,
    Rotation,
    SaveBuildPayload,
} from '@/types';

import {
    applyCommand,
    emptyHistory,
    HISTORY_LIMIT,
    mergeChange,
    popRedo,
    popUndo,
    record,
} from './history';
import type { CellChange, History } from './history';
import { serialize } from './serialize';
import { cellKey, insideGrid } from './state';
import type { Block, EditorBuild } from './state';
import type { ValidationLimits } from './validate';

export type Tool = 'place' | 'remove' | 'replace' | 'rotate' | 'pick';

/** The limits the editor enforces while you build (config/builds.php). */
export type EditorLimits = ValidationLimits & Pick<BuildLimits, 'steps'>;

/** What a place action did, so the UI can say "3 cells were skipped". */
export type PlaceResult = {
    placed: number;
    /** Cells that already had a block. */
    skippedOccupied: number;
    /** Cells above the top of the grid, or outside it. */
    skippedOutside: number;
    /** Cells that would have gone over the block limit. */
    skippedLimit: number;
};

export type RemoveResult = {
    removed: number;
};

export type ReplaceResult = {
    replaced: number;
    unchanged: number;
};

export type EditorState = {
    title: string;
    build: EditorBuild;
    /** The step new blocks go to. Can be any step, not only the last. */
    currentStep: number;
    /** Index in the palette, or null before a piece is chosen. */
    selectedPiece: number | null;
    /** The rotation new blocks get. */
    rotation: Rotation;
    tool: Tool;
    /** The layer shown and edited, shared by the 2D and the 3D view. */
    layer: number;
    /** How many layers a click places or removes (1 = a single block). */
    brushHeight: number;
    brushWidth: number;
    /** True when there are changes that are not saved. */
    dirty: boolean;
    history: History;
    canUndo: boolean;
    canRedo: boolean;

    hideAboveLayer: boolean;

    // Blocks. Each takes the cell that was clicked; the UI decides which cell that is.
    place: (x: number, y: number, z: number) => PlaceResult;
    remove: (x: number, y: number, z: number) => RemoveResult;
    replace: (x: number, y: number, z: number) => ReplaceResult;
    rotateAt: (x: number, y: number, z: number) => boolean;
    pick: (x: number, y: number, z: number) => boolean;

    // Tool settings.
    selectPiece: (piece: PieceDescriptor) => boolean;
    setTool: (tool: Tool) => void;
    setLayer: (layer: number) => void;
    setBrushHeight: (height: number) => void;
    setBrushWidth: (width: number) => void;
    setHideAboveLayer: (hide: boolean) => void;
    setRotation: (rotation: Rotation) => void;
    turnRotation: () => void;

    // Steps.
    addStep: (title?: string) => boolean;
    updateStep: (index: number, changes: Partial<BuildStep>) => boolean;
    setCurrentStep: (index: number) => void;
    deleteStep: (index: number) => boolean;

    // History.
    beginStroke: () => void;
    endStroke: () => void;
    undo: () => boolean;
    redo: () => boolean;

    // The build itself.
    setTitle: (title: string) => void;
    markSaved: () => void;
    toPayload: () => SaveBuildPayload;
};

export type EditorStore = StoreApi<EditorState>;

export type EditorStoreOptions = {
    title: string;
    build: EditorBuild;
    limits: EditorLimits;
    historyLimit?: number;
};

/**
 * One editor store per open build. It holds the state and every rule for changing it:
 * the actions never leave the build in a state the server would reject.
 */
export function createEditorStore(options: EditorStoreOptions): EditorStore {
    const { limits, historyLimit = HISTORY_LIMIT } = options;

    let stroke: Map<number, CellChange> | null = null;

    return createStore<EditorState>()((set, get) => {
        const withHistory = (history: History) => ({
            history,
            canUndo: history.undo.length > 0,
            canRedo: history.redo.length > 0,
        });

        /** Applies changes to the blocks and records them for undo (or adds them to the stroke). */
        const commit = (changes: CellChange[]): void => {
            if (changes.length === 0) {
                return;
            }

            const { build, history } = get();
            const blocks = applyCommand(build.blocks, changes, 'redo');

            if (stroke !== null) {
                for (const change of changes) {
                    mergeChange(stroke, change);
                }

                set({ build: { ...build, blocks }, dirty: true });

                return;
            }

            set({
                build: { ...build, blocks },
                dirty: true,
                ...withHistory(record(history, changes, historyLimit)),
            });
        };

        const endStroke = (): void => {
            if (stroke === null) {
                return;
            }

            const command = [...stroke.values()];
            stroke = null;

            if (command.length > 0) {
                set(withHistory(record(get().history, command, historyLimit)));
            }
        };

        const clamp = (value: number, min: number, max: number): number =>
            Math.min(Math.max(Math.trunc(value), min), max);

        return {
            title: options.title,
            build: options.build,
            currentStep: 0,
            selectedPiece: options.build.palette.length > 0 ? 0 : null,
            rotation: 0,
            tool: 'place',
            layer: 0,
            brushHeight: 1,
            brushWidth: 1,
            hideAboveLayer: false,
            dirty: false,
            ...withHistory(emptyHistory),

            place: (x, y, z) => {
                const {
                    build,
                    selectedPiece,
                    rotation,
                    currentStep,
                    brushHeight,
                    brushWidth,
                } = get();
                const result: PlaceResult = {
                    placed: 0,
                    skippedOccupied: 0,
                    skippedOutside: 0,
                    skippedLimit: 0,
                };

                if (selectedPiece === null) {
                    return result;
                }

                const changes: CellChange[] = [];
                let count = build.blocks.size;

                // The clicked cell is the bottom corner of the brush: the brush fills the
                // cells from there upwards (height) and towards +x and +z (width).
                for (let dy = 0; dy < brushHeight; dy++) {
                    for (let dx = 0; dx < brushWidth; dx++) {
                        for (let dz = 0; dz < brushWidth; dz++) {
                            const cx = x + dx;
                            const cy = y + dy;
                            const cz = z + dz;

                            if (!insideGrid(build.size, cx, cy, cz)) {
                                result.skippedOutside++;
                                continue;
                            }

                            const key = cellKey(build.size, cx, cy, cz);

                            if (build.blocks.has(key)) {
                                result.skippedOccupied++;
                                continue;
                            }

                            if (count >= limits.blocks) {
                                result.skippedLimit++;
                                continue;
                            }

                            changes.push({
                                key,
                                before: undefined,
                                after: {
                                    x: cx,
                                    y: cy,
                                    z: cz,
                                    piece: selectedPiece,
                                    rotation,
                                    step: currentStep,
                                },
                            });
                            count++;
                        }
                    }
                }

                result.placed = changes.length;
                commit(changes);

                return result;
            },

            remove: (x, y, z) => {
                const { build, brushHeight, brushWidth } = get();
                const changes: CellChange[] = [];

                for (let dy = 0; dy < brushHeight; dy++) {
                    for (let dx = 0; dx < brushWidth; dx++) {
                        for (let dz = 0; dz < brushWidth; dz++) {
                            if (
                                !insideGrid(build.size, x + dx, y + dy, z + dz)
                            ) {
                                continue;
                            }

                            const key = cellKey(
                                build.size,
                                x + dx,
                                y + dy,
                                z + dz,
                            );
                            const block = build.blocks.get(key);

                            if (block !== undefined) {
                                changes.push({
                                    key,
                                    before: block,
                                    after: undefined,
                                });
                            }
                        }
                    }
                }

                commit(changes);

                return { removed: changes.length };
            },

            replace: (x, y, z) => {
                const { build, selectedPiece, brushHeight, brushWidth } = get();
                const result: ReplaceResult = { replaced: 0, unchanged: 0 };

                if (selectedPiece === null) {
                    return result;
                }

                const changes: CellChange[] = [];

                // The same box as place and remove. Only cells that already have a block
                // change: an empty cell stays empty.
                for (let dy = 0; dy < brushHeight; dy++) {
                    for (let dx = 0; dx < brushWidth; dx++) {
                        for (let dz = 0; dz < brushWidth; dz++) {
                            if (
                                !insideGrid(build.size, x + dx, y + dy, z + dz)
                            ) {
                                continue;
                            }

                            const key = cellKey(
                                build.size,
                                x + dx,
                                y + dy,
                                z + dz,
                            );
                            const block = build.blocks.get(key);

                            if (block === undefined) {
                                continue;
                            }

                            if (block.piece === selectedPiece) {
                                result.unchanged++;
                                continue;
                            }

                            // Only the piece changes: the block keeps its place, its
                            // rotation and the step it belongs to.
                            changes.push({
                                key,
                                before: block,
                                after: { ...block, piece: selectedPiece },
                            });
                        }
                    }
                }

                result.replaced = changes.length;
                commit(changes);

                return result;
            },

            rotateAt: (x, y, z) => {
                const { build } = get();

                if (!insideGrid(build.size, x, y, z)) {
                    return false;
                }

                const key = cellKey(build.size, x, y, z);
                const block = build.blocks.get(key);

                if (block === undefined) {
                    return false;
                }

                const after: Block = {
                    ...block,
                    rotation: ((block.rotation + 1) % 4) as Rotation,
                };

                commit([{ key, before: block, after }]);

                return true;
            },

            pick: (x, y, z) => {
                const { build } = get();

                if (!insideGrid(build.size, x, y, z)) {
                    return false;
                }

                const block = build.blocks.get(cellKey(build.size, x, y, z));

                if (block === undefined) {
                    return false;
                }

                // Picking is a way to choose a piece, so go back to placing with it.
                set({
                    selectedPiece: block.piece,
                    rotation: block.rotation,
                    tool: 'place',
                });

                return true;
            },

            selectPiece: (piece) => {
                const { build } = get();
                const index = build.palette.findIndex((p) => p.id === piece.id);

                if (index !== -1) {
                    set({ selectedPiece: index });

                    return true;
                }

                if (build.palette.length >= limits.palette) {
                    return false;
                }

                // A piece joins the build's palette the first time it is chosen.
                set({
                    build: { ...build, palette: [...build.palette, piece] },
                    selectedPiece: build.palette.length,
                    dirty: true,
                });

                return true;
            },

            setTool: (tool) => set({ tool }),

            setLayer: (layer) =>
                set({ layer: clamp(layer, 0, get().build.size.h - 1) }),

            setBrushHeight: (height) =>
                set({ brushHeight: clamp(height, 1, get().build.size.h) }),

            setBrushWidth: (width) => {
                const { w, d } = get().build.size;

                set({ brushWidth: clamp(width, 1, Math.min(w, d)) });
            },
            setHideAboveLayer: (hide) => set({ hideAboveLayer: hide }),

            setRotation: (rotation) => set({ rotation }),

            turnRotation: () =>
                set({ rotation: ((get().rotation + 1) % 4) as Rotation }),

            addStep: (title) => {
                const { build } = get();

                if (build.steps.length >= limits.steps) {
                    return false;
                }

                const steps = [
                    ...build.steps,
                    {
                        title: title ?? `Step ${build.steps.length + 1}`,
                        note: null,
                    },
                ];

                // New blocks go to the new step from now on.
                set({
                    build: { ...build, steps },
                    currentStep: steps.length - 1,
                    dirty: true,
                });

                return true;
            },

            updateStep: (index, changes) => {
                const { build } = get();

                if (index < 0 || index >= build.steps.length) {
                    return false;
                }

                const steps = build.steps.map((step, i) =>
                    i === index ? { ...step, ...changes } : step,
                );

                set({ build: { ...build, steps }, dirty: true });

                return true;
            },

            setCurrentStep: (index) => {
                if (index >= 0 && index < get().build.steps.length) {
                    set({ currentStep: index });
                }
            },

            deleteStep: (index) => {
                const { build, currentStep } = get();

                // The first step stays (D10), and so does a build's only step.
                if (index <= 0 || index >= build.steps.length) {
                    return false;
                }

                // Its blocks go to the previous step; the later steps move down by one.
                const blocks = new Map<number, Block>();

                for (const [key, block] of build.blocks) {
                    let step = block.step;

                    if (step === index) {
                        step = index - 1;
                    } else if (step > index) {
                        step = step - 1;
                    }

                    blocks.set(
                        key,
                        step === block.step ? block : { ...block, step },
                    );
                }

                let nextStep = currentStep;

                if (currentStep === index) {
                    nextStep = index - 1;
                } else if (currentStep > index) {
                    nextStep = currentStep - 1;
                }

                // Older commands remember the old step numbers, so the history is cleared.
                stroke = null;

                set({
                    build: {
                        ...build,
                        steps: build.steps.filter((_, i) => i !== index),
                        blocks,
                    },
                    currentStep: nextStep,
                    dirty: true,
                    ...withHistory(emptyHistory),
                });

                return true;
            },

            beginStroke: () => {
                stroke ??= new Map();
            },

            endStroke,

            undo: () => {
                endStroke();

                const popped = popUndo(get().history);

                if (popped === null) {
                    return false;
                }

                const { build } = get();

                set({
                    build: {
                        ...build,
                        blocks: applyCommand(
                            build.blocks,
                            popped.command,
                            'undo',
                        ),
                    },
                    dirty: true,
                    ...withHistory(popped.history),
                });

                return true;
            },

            redo: () => {
                endStroke();

                const popped = popRedo(get().history);

                if (popped === null) {
                    return false;
                }

                const { build } = get();

                set({
                    build: {
                        ...build,
                        blocks: applyCommand(
                            build.blocks,
                            popped.command,
                            'redo',
                        ),
                    },
                    dirty: true,
                    ...withHistory(popped.history),
                });

                return true;
            },

            setTitle: (title) => set({ title, dirty: true }),

            markSaved: () => set({ dirty: false }),

            toPayload: () => ({
                title: get().title,
                ...serialize(get().build),
            }),
        };
    });
}
