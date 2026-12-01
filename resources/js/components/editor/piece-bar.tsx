import { useStore } from 'zustand';

import type { EditorStore } from '@/lib/build/store';
import type { PieceDescriptor } from '@/types';

type PieceBarProps = {
    store: EditorStore;
    /** Every piece the user can build with (the official cubes in M1). */
    pieces: PieceDescriptor[];
    /** The most pieces one build can use. */
    maxPieces: number;
    onMessage: (message: string) => void;
};

/**
 * The bar under the canvas, like a game's hotbar. Choosing a piece selects it, and the
 * first time it is chosen it also joins the build's palette (the limit is 32 per build).
 */
export function PieceBar({
    store,
    pieces,
    maxPieces,
    onMessage,
}: PieceBarProps) {
    const palette = useStore(store, (state) => state.build.palette);
    const selected = useStore(store, (state) => state.selectedPiece);

    const selectedId =
        selected === null ? null : (palette[selected]?.id ?? null);

    const choose = (piece: PieceDescriptor) => {
        if (!store.getState().selectPiece(piece)) {
            onMessage(`This build already uses ${maxPieces} pieces.`);
        }
    };

    return (
        <div className="flex items-start gap-4 border-t-2 border-foreground bg-card px-3 py-2">
            <div className="w-24 shrink-0 pt-1">
                <h2 className="text-xs font-bold tracking-wide uppercase">
                    Pieces
                </h2>
                <p className="text-xs text-muted-foreground">
                    {palette.length} / {maxPieces} in this build
                </p>
            </div>

            <div className="flex flex-wrap gap-2 p-1">
                {pieces.map((piece) => (
                    <button
                        key={piece.id}
                        type="button"
                        title={piece.name}
                        aria-label={piece.name}
                        aria-pressed={piece.id === selectedId}
                        onClick={() => choose(piece)}
                        style={{ backgroundColor: piece.base_color }}
                        className="size-9 rounded-md border-2 border-foreground outline-offset-2 transition-transform hover:-translate-y-0.5 aria-pressed:-translate-y-0.5 aria-pressed:shadow-hard aria-pressed:outline-[3px] aria-pressed:outline-secondary"
                    />
                ))}
            </div>
        </div>
    );
}
