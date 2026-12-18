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
import { ClientOnly, SceneFallback } from '@/components/client-only';
import { ErrorBoundary } from '@/components/error-boundary';
import { useMediaQuery } from '@/hooks/use-media-query';
import { usePanelOpen } from '@/hooks/use-panel-open';
import { CollapsiblePanel } from './collapsible-panel';

type EditorWorkspaceProps = {
    store: EditorStore;
    pieces: PieceDescriptor[];
    limits: EditorLimits & Pick<BuildLimits, 'step_title' | 'step_note'>;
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
}: EditorWorkspaceProps) {
    const canvasArea = useRef<HTMLElement>(null);
    const [painter] = useState(() => createPainter(store));
    const [status, setStatus] = useState('');
    const [view, setView] = useState<EditorView>('3d');

    // Same width as Tailwind's `lg`: from here the panels push the canvas instead of covering it.
    const largeScreen = useMediaQuery('(min-width: 1024px)');
    const [toolsOpen, setToolsOpen] = usePanelOpen('tools', largeScreen);
    const [piecesOpen, setPiecesOpen] = usePanelOpen('pieces', largeScreen);

    // Two panels floating over a small screen would cover each other, so one at a time.
    const changeTools = (open: boolean) => {
        setToolsOpen(open);

        if (open && !largeScreen) {
            setPiecesOpen(false);
        }
    };
    const changePieces = (open: boolean) => {
        setPiecesOpen(open);

        if (open && !largeScreen) {
            setToolsOpen(false);
        }
    };

    useEditorShortcuts(store, canvasArea);

    // Both views report their strokes here, so one painter serves them both.
    const strokeStart = (hover: Hover) => painter.start(hover);
    const strokeMove = (hover: Hover, straight: boolean) =>
        painter.move(hover, straight);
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

            <div className="relative flex min-h-0 flex-1">
                <CollapsiblePanel
                    id="tools-panel"
                    label="Tools"
                    side="left"
                    open={toolsOpen}
                    onOpenChange={changeTools}
                    largeScreen={largeScreen}
                    className="gap-6 overflow-y-auto"
                >
                    <ToolPanel store={store} />
                    <BrushPanel store={store} />
                    <LayerPanel store={store} />
                    <StepsPanel store={store} limits={limits} />
                </CollapsiblePanel>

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
                                <ClientOnly fallback={<SceneFallback />}>
                                    <Scene
                                        store={store}
                                        onStrokeStart={strokeStart}
                                        onStrokeMove={strokeMove}
                                        onStrokeEnd={strokeEnd}
                                    />
                                </ClientOnly>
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

                <CollapsiblePanel
                    id="pieces-panel"
                    label="Pieces"
                    side="right"
                    open={piecesOpen}
                    onOpenChange={changePieces}
                    largeScreen={largeScreen}
                    className="gap-3"
                >
                    <PiecePanel
                        store={store}
                        pieces={pieces}
                        maxPieces={limits.palette}
                        onMessage={setStatus}
                    />
                </CollapsiblePanel>
            </div>
        </div>
    );
}
