import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';
import type {
    BuildLimits,
    BuildStep,
    PieceDescriptor,
    Rotation,
    SaveBuildPayload,
} from '@/types';

import type { BrushSize } from './brush';
import {
    planAssign,
    planPlace,
    planRemove,
    planReplace,
    planRotate,
    shownBlockAt,
} from './edits';
import type {
    AssignResult,
    PlaceResult,
    RemoveResult,
    ReplaceResult,
} from './edits';
import {
    applyCommand,
    emptyHistory,
    HISTORY_LIMIT,
    mergeChange,
    popRedo,
    popUndo,
    record,
} from './history';
import { clamp } from './math';
import type { CellChange, History } from './history';
import { canUsePiece, usedPieceCount } from './palette';
import { serialize } from './serialize';
import { nextRotation } from './state';
import type { Block, EditorBuild } from './state';
import {
    isStepShown,
    lastShownStep,
    removeStep,
    stepAfterRemoving,
} from './steps';
import type { Tool } from './tool';
import type { ValidationLimits } from './validate';

/** The limits the editor enforces while you build (config/builds.php). */
export type EditorLimits = ValidationLimits & Pick<BuildLimits, 'steps'>;

/** What the editor knows right now. */
export type EditorData = {
    title: string;
    build: EditorBuild;
    currentStep: number;
    selectedPiece: number | null;
    rotation: Rotation;
    tool: Tool;
    layer: number;
    brushHeight: number;
    brushWidth: number;
    dirty: boolean;
    history: History;
    canUndo: boolean;
    canRedo: boolean;

    hideAboveLayer: boolean;
    hideLaterSteps: boolean;
};

/** Everything the editor can do. Each action keeps the build valid. */
export type EditorActions = {
    // Blocks. Each takes the cell that was clicked; the UI decides which cell that is.
    place: (x: number, y: number, z: number) => PlaceResult;
    remove: (x: number, y: number, z: number) => RemoveResult;
    replace: (x: number, y: number, z: number) => ReplaceResult;
    assignAt: (x: number, y: number, z: number) => AssignResult;
    rotateAt: (x: number, y: number, z: number) => boolean;
    pick: (x: number, y: number, z: number) => boolean;

    // Tool settings.
    selectPiece: (piece: PieceDescriptor) => boolean;
    setTool: (tool: Tool) => void;
    setLayer: (layer: number) => void;
    setBrushHeight: (height: number) => void;
    setBrushWidth: (width: number) => void;
    setHideAboveLayer: (hide: boolean) => void;
    setHideLaterSteps: (hide: boolean) => void;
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

export type EditorState = EditorData & EditorActions;

export type EditorStore = StoreApi<EditorState>;

export type EditorStoreOptions = {
    title: string;
    build: EditorBuild;
    limits: EditorLimits;
    historyLimit?: number;
};

/**
 * One editor store per open build. It holds the state and applies every change to it:
 * the actions never leave the build in a state the server would reject. The rules of the
 * editing tools are in `edits.ts`, the ones for steps in `steps.ts`.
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

        /** Applies changes and records them for undo, or adds them to the stroke. */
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

        /** Goes one command back (undo) or forward (redo) in the history. */
        const travel = (direction: 'undo' | 'redo'): boolean => {
            endStroke();

            const popped =
                direction === 'undo'
                    ? popUndo(get().history)
                    : popRedo(get().history);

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
                        direction,
                    ),
                },
                dirty: true,
                ...withHistory(popped.history),
            });

            return true;
        };

        const clampWhole = (value: number, min: number, max: number): number =>
            clamp(Math.trunc(value), min, max);

        const isShown = (block: Block): boolean => {
            const { hideLaterSteps, currentStep } = get();

            return isStepShown(
                block.step,
                lastShownStep(hideLaterSteps, currentStep),
            );
        };

        const brushSize = (): BrushSize => {
            const { brushWidth, brushHeight } = get();

            return { width: brushWidth, height: brushHeight };
        };

        /** The selected piece, when blocks of it may be placed now (see `canUsePiece`). */
        const usablePiece = (): number | null => {
            const { build, selectedPiece } = get();

            return selectedPiece !== null &&
                canUsePiece(build.blocks, selectedPiece, limits.palette)
                ? selectedPiece
                : null;
        };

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
            hideLaterSteps: false,
            dirty: false,
            ...withHistory(emptyHistory),

            place: (x, y, z) => {
                const { build, rotation, currentStep } = get();
                const piece = usablePiece();
                const { changes, result } = planPlace(
                    build,
                    { x, y, z },
                    brushSize(),
                    piece === null
                        ? null
                        : { piece, rotation, step: currentStep },
                    limits.blocks,
                );

                commit(changes);

                return result;
            },

            remove: (x, y, z) => {
                const { changes, result } = planRemove(
                    get().build,
                    { x, y, z },
                    brushSize(),
                    isShown,
                );

                commit(changes);

                return result;
            },

            replace: (x, y, z) => {
                const { changes, result } = planReplace(
                    get().build,
                    { x, y, z },
                    brushSize(),
                    isShown,
                    usablePiece(),
                );

                commit(changes);

                return result;
            },

            assignAt: (x, y, z) => {
                const { build, currentStep } = get();
                const { changes, result } = planAssign(
                    build,
                    { x, y, z },
                    brushSize(),
                    isShown,
                    currentStep,
                );

                commit(changes);

                return result;
            },

            rotateAt: (x, y, z) => {
                const changes = planRotate(get().build, { x, y, z }, isShown);

                commit(changes);

                return changes.length > 0;
            },

            pick: (x, y, z) => {
                const hit = shownBlockAt(get().build, { x, y, z }, isShown);

                if (hit === undefined) {
                    return false;
                }

                // Picking is a way to choose a piece, so go back to placing with it.
                set({
                    selectedPiece: hit.block.piece,
                    rotation: hit.block.rotation,
                    tool: 'place',
                });

                return true;
            },

            selectPiece: (piece) => {
                const { build } = get();
                const index = build.palette.findIndex((p) => p.id === piece.id);

                if (index !== -1) {
                    // Choosing a piece uses no slot, but one the build does not use yet
                    // cannot be placed when all the slots are taken.
                    if (!canUsePiece(build.blocks, index, limits.palette)) {
                        return false;
                    }

                    set({ selectedPiece: index });

                    return true;
                }

                if (usedPieceCount(build.blocks) >= limits.palette) {
                    return false;
                }

                // The piece joins the palette the first time it is chosen. It is not a
                // change to save: only pieces with blocks are stored (see serialize).
                set({
                    build: { ...build, palette: [...build.palette, piece] },
                    selectedPiece: build.palette.length,
                });

                return true;
            },

            setTool: (tool) => set({ tool }),

            setLayer: (layer) =>
                set({ layer: clampWhole(layer, 0, get().build.size.h - 1) }),

            setBrushHeight: (height) =>
                set({ brushHeight: clampWhole(height, 1, get().build.size.h) }),

            setBrushWidth: (width) => {
                const { w, d } = get().build.size;

                set({ brushWidth: clampWhole(width, 1, Math.min(w, d)) });
            },

            setHideAboveLayer: (hide) => set({ hideAboveLayer: hide }),

            setHideLaterSteps: (hide) => set({ hideLaterSteps: hide }),

            setRotation: (rotation) => set({ rotation }),

            turnRotation: () => set({ rotation: nextRotation(get().rotation) }),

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

                // Old commands remember the old step numbers, so the history is cleared.
                stroke = null;

                set({
                    build: {
                        ...build,
                        steps: build.steps.filter((_, i) => i !== index),
                        blocks: removeStep(build.blocks, index),
                    },
                    currentStep: stepAfterRemoving(currentStep, index),
                    dirty: true,
                    ...withHistory(emptyHistory),
                });

                return true;
            },

            beginStroke: () => {
                stroke ??= new Map();
            },

            endStroke,

            undo: () => travel('undo'),

            redo: () => travel('redo'),

            setTitle: (title) => set({ title, dirty: true }),

            markSaved: () => set({ dirty: false }),

            toPayload: () => ({
                title: get().title,
                ...serialize(get().build),
            }),
        };
    });
}
