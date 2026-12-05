import { useRef, useState } from 'react';
import { createPainter, describeStroke } from '@/lib/build/paint';
import type { EditorLimits, EditorStore } from '@/lib/build/store';
import type { BuildLimits, PieceDescriptor } from '@/types';
import { BrushPanel } from './brush-panel';
import { HistoryBar } from './history-bar';
import { LayerPanel } from './layer-panel';
import { PiecePanel } from './piece-panel';
import { Scene } from './scene';
import { StepsPanel } from './steps-panel';
import { ToolPanel } from './tool-panel';
import { useEditorShortcuts } from './use-editor-shortcuts';
import type { Hover } from '@/lib/build/picking';
import { cn } from '@/lib/utils';
import { PlanCanvas } from './plan-canvas';
import type { EditorView } from './view-switch';
import { ErrorBoundary } from '@/components/error-boundary';

type EditorWorkspaceProps = {
    store: EditorStore;
    pieces: PieceDescriptor[];
    limits: EditorLimits & Pick<BuildLimits, 'step_title' | 'step_note'>;
    /** Shows an FPS counter on the canvas (for the demo page). */
    stats?: boolean;
};

/**
 * The whole editor screen: a slim bar on top, tools on the left, the pieces on the
 * right and the 3D view in the middle. It fills its parent, so the parent must have a
 * fixed height (the viewport, or the viewport minus a nav bar). Only the 3D view
 * changes size.
 */
export function EditorWorkspace({
    store,
    pieces,
    limits,
    stats = false,
}: EditorWorkspaceProps) {
    const canvasArea = useRef<HTMLElement>(null);
    const [painter] = useState(() => createPainter(store));
    const [status, setStatus] = useState('');
    const [view, setView] = useState<EditorView>('3d');

    useEditorShortcuts(store, canvasArea);

    // Both views report their strokes here, so one painter serves them both.
    const strokeStart = (hover: Hover) => painter.start(hover);
    const strokeMove = (hover: Hover) => painter.move(hover);
    const strokeEnd = () => {
        const totals = painter.end();

        if (totals !== null) {
            setStatus(describeStroke(totals));
        }
    };

    return (
        <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-background">
            <HistoryBar
                store={store}
                maxBlocks={limits.blocks}
                status={status}
                view={view}
                onViewChange={setView}
            />

            <div className="flex min-h-0 flex-1">
                <aside className="flex w-64 shrink-0 flex-col gap-6 overflow-y-auto border-r-2 border-foreground bg-card p-3">
                    <ToolPanel store={store} />
                    <BrushPanel store={store} />
                    <LayerPanel store={store} />
                    <StepsPanel store={store} limits={limits} />
                </aside>

                <main
                    ref={canvasArea}
                    className="relative min-h-0 min-w-0 flex-1"
                >
                    {/* The views fill whatever space is left, however big the window is. */}
                    <div className="absolute inset-0 flex">
                        {view !== '2d' && (
                            <div
                                className={cn(
                                    'relative min-w-0 flex-1',
                                    view === 'split' &&
                                        'border-r-2 border-foreground',
                                )}
                            >
                                <ErrorBoundary name="The 3D view">
                                    <Scene
                                        store={store}
                                        stats={stats}
                                        onStrokeStart={strokeStart}
                                        onStrokeMove={strokeMove}
                                        onStrokeEnd={strokeEnd}
                                    />
                                </ErrorBoundary>
                            </div>
                        )}

                        <div
                            className={cn(
                                'relative min-w-0 flex-1',
                                view === '3d' && 'hidden',
                            )}
                        >
                            <div className="absolute inset-0">
                                <ErrorBoundary name="The plan view">
                                    <PlanCanvas
                                        store={store}
                                        onStrokeStart={strokeStart}
                                        onStrokeMove={strokeMove}
                                        onStrokeEnd={strokeEnd}
                                    />
                                </ErrorBoundary>
                            </div>
                        </div>
                    </div>
                </main>

                <PiecePanel
                    store={store}
                    pieces={pieces}
                    maxPieces={limits.palette}
                    onMessage={setStatus}
                />
            </div>
        </div>
    );
}
