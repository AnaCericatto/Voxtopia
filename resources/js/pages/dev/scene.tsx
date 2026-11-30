import { Head } from '@inertiajs/react';
import { useState } from 'react';
import { useStore } from 'zustand';

import { Scene } from '@/components/editor/scene';
import { makeDemoBuild } from '@/lib/build/demo';
import { createEditorStore } from '@/lib/build/store';
import type { Tool } from '@/lib/build/store';
import { createPainter } from '@/lib/build/paint';
import type { PaintTotals } from '@/lib/build/paint';

const limits = {
    width: 64,
    height: 32,
    depth: 64,
    blocks: 20000,
    palette: 32,
    steps: 100,
};
const tools: Tool[] = ['place', 'remove', 'rotate', 'pick'];

/**
 * TEMPORARY demo page for M1.9 (local environment only): a block pyramid, to look
 * at the 3D scene before the editor page exists.
 * Todo: Remove later
 */
export default function SceneDemo() {
    const [store] = useState(() =>
        createEditorStore({ title: 'Demo', build: makeDemoBuild(), limits }),
    );
    const [painter] = useState(() => createPainter(store));
    const [message, setMessage] = useState('Left click to use the tool.');

    const tool = useStore(store, (state) => state.tool);
    const layer = useStore(store, (state) => state.layer);
    const brushHeight = useStore(store, (state) => state.brushHeight);
    const brushWidth = useStore(store, (state) => state.brushWidth);
    const hideAbove = useStore(store, (state) => state.hideAboveLayer);
    const count = useStore(store, (state) => state.build.blocks.size);
    const palette = useStore(store, (state) => state.build.palette);
    const selected = useStore(store, (state) => state.selectedPiece);
    const size = useStore(store, (state) => state.build.size);

    function describe(totals: PaintTotals): string {
        switch (totals.tool) {
            case 'place':
                return `placed ${totals.placed}, skipped ${totals.skipped}`;
            case 'remove':
                return `removed ${totals.removed}`;
            case 'rotate':
                return `rotated ${totals.rotated}`;
            case 'pick':
                return totals.picked ? 'picked' : 'nothing to pick';
        }
    }

    return (
        <div className="flex h-screen">
            <Head title="Scene demo" />

            <aside className="flex w-56 shrink-0 flex-col gap-4 overflow-y-auto border-r-2 border-black bg-white p-3 text-sm">
                <div>
                    <div className="mb-1 font-bold">Tool</div>
                    <div className="grid grid-cols-2 gap-2">
                        {tools.map((name) => (
                            <button
                                key={name}
                                className={`border-2 border-black px-2 py-1 ${tool === name ? 'bg-yellow-300' : ''}`}
                                onClick={() => store.getState().setTool(name)}
                            >
                                {name}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <div className="mb-1 font-bold">Piece</div>
                    <div className="grid grid-cols-3 gap-2">
                        {palette.map((piece, index) => (
                            <button
                                key={piece.id}
                                title={piece.name}
                                aria-label={piece.name}
                                className={`h-10 border-2 border-black ${selected === index ? 'outline-4 outline-black' : ''}`}
                                style={{ backgroundColor: piece.base_color }}
                                onClick={() =>
                                    store.getState().selectPiece(piece)
                                }
                            />
                        ))}
                    </div>
                </div>

                <label className="flex flex-col gap-1">
                    <span className="font-bold">Layer {layer}</span>
                    <input
                        type="range"
                        min={0}
                        max={size.h - 1}
                        value={layer}
                        onChange={(event) =>
                            store
                                .getState()
                                .setLayer(Number(event.target.value))
                        }
                    />
                </label>

                <label className="flex items-center gap-2">
                    <input
                        type="checkbox"
                        checked={hideAbove}
                        onChange={(event) =>
                            store
                                .getState()
                                .setHideAboveLayer(event.target.checked)
                        }
                    />
                    Hide above layer
                </label>

                <label className="flex flex-col gap-1">
                    <span className="font-bold">Brush width {brushWidth}</span>
                    <input
                        type="range"
                        min={1}
                        max={Math.min(size.w, size.d)}
                        value={brushWidth}
                        onChange={(event) =>
                            store
                                .getState()
                                .setBrushWidth(Number(event.target.value))
                        }
                    />
                </label>

                <label className="flex flex-col gap-1">
                    <span className="font-bold">
                        Brush height {brushHeight}
                    </span>
                    <input
                        type="range"
                        min={1}
                        max={size.h}
                        value={brushHeight}
                        onChange={(event) =>
                            store
                                .getState()
                                .setBrushHeight(Number(event.target.value))
                        }
                    />
                </label>

                <div className="grid grid-cols-2 gap-2">
                    <button
                        className="border-2 border-black px-2 py-1"
                        onClick={() => store.getState().undo()}
                    >
                        Undo
                    </button>
                    <button
                        className="border-2 border-black px-2 py-1"
                        onClick={() => store.getState().redo()}
                    >
                        Redo
                    </button>
                </div>

                <div className="mt-auto text-gray-600">
                    <div>{count} blocks</div>
                    <div>{message}</div>
                </div>
            </aside>

            <Scene
                store={store}
                onStrokeStart={(hover) => painter.start(hover)}
                onStrokeMove={(hover) => painter.move(hover)}
                onStrokeEnd={() => {
                    const totals = painter.end();

                    if (totals !== null) {
                        setMessage(describe(totals));
                    }
                }}
                stats
                className="flex-1"
            />
        </div>
    );
}
