import { OrbitControls } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { useCallback, useMemo, useRef, useState } from 'react';
import { MOUSE } from 'three';
import { useStore } from 'zustand';
import { pieceColor } from '@/lib/build/palette';
import { resolveHover, sameHover } from '@/lib/build/picking';
import type { Hover } from '@/lib/build/picking';
import type { Block, Cell } from '@/lib/build/state';
import { lastShownStep } from '@/lib/build/steps';
import type { EditorStore } from '@/lib/build/store';
import { usesBrush } from '@/lib/build/tool';
import { visibleBlocksByPiece } from '@/lib/build/visible';
import { BlockLayers } from './block-layers';
import { Cursor } from './cursor';
import { makeEdgeTexture } from './edge-texture';
import { Floor } from './floor';
import { SceneCanvas, SceneLights } from './scene-setup';
import { useStroke } from './use-stroke';
import type { StrokeHandlers } from './use-stroke';

type SceneProps = StrokeHandlers & {
    store: EditorStore;
    className?: string;
};

/**
 * The 3D view of a build. It only draws what is in the store and reports where the
 * mouse points; what a stroke does is decided by the painter (lib/build/paint.ts).
 *
 * Controls: hold the left button to use the tool (it reports a stroke), right-drag
 * rotates the camera, Shift + right-drag or middle-drag pans it, the wheel zooms.
 */
export function Scene({
    store,
    onStrokeStart,
    onStrokeMove,
    onStrokeEnd,
    className,
}: SceneProps) {
    const size = useStore(store, (state) => state.build.size);

    const [hover, setHover] = useState<Hover | null>(null);
    const hoverRef = useRef<Hover | null>(null);
    const { start, move, end } = useStroke({
        onStrokeStart,
        onStrokeMove,
        onStrokeEnd,
    });

    // Only re-render when the cell under the mouse really changes. With the button held,
    // each new cell is part of the stroke.
    const updateHover = useCallback(
        (next: Hover | null) => {
            if (sameHover(hoverRef.current, next)) {
                return;
            }

            hoverRef.current = next;
            setHover(next);

            if (next !== null) {
                move(next);
            }
        },
        [move],
    );

    return (
        <SceneCanvas
            className={className}
            cameraPosition={[size.w * 1.2, size.h * 1.6, size.d * 1.6]}
            onContextMenu={(event) => event.preventDefault()}
            onPointerLeave={() => {
                updateHover(null);
                end();
            }}
            onPointerDown={(event) => {
                if (event.button === 0 && hoverRef.current !== null) {
                    start(hoverRef.current);
                }
            }}
            onPointerUp={(event) => {
                if (event.button === 0) {
                    end();
                }
            }}
        >
            <SceneContents
                store={store}
                hover={hover}
                updateHover={updateHover}
            />
        </SceneCanvas>
    );
}

type SceneContentsProps = {
    store: EditorStore;
    hover: Hover | null;
    updateHover: (hover: Hover | null) => void;
};

/** Everything inside the canvas. It reads the store directly, so it needs no context. */
function SceneContents({ store, hover, updateHover }: SceneContentsProps) {
    const size = useStore(store, (state) => state.build.size);
    const palette = useStore(store, (state) => state.build.palette);
    const blocks = useStore(store, (state) => state.build.blocks);
    const layer = useStore(store, (state) => state.layer);
    const hideAbove = useStore(store, (state) => state.hideAboveLayer);
    const hideLater = useStore(store, (state) => state.hideLaterSteps);
    const currentStep = useStore(store, (state) => state.currentStep);
    const tool = useStore(store, (state) => state.tool);
    const brushHeight = useStore(store, (state) => state.brushHeight);
    const brushWidth = useStore(store, (state) => state.brushWidth);
    const selectedPiece = useStore(store, (state) => state.selectedPiece);
    const texture = useMemo(() => makeEdgeTexture(), []);
    const lastShown = lastShownStep(hideLater, currentStep);
    const groups = useMemo(
        () =>
            visibleBlocksByPiece(
                blocks,
                palette.length,
                hideAbove ? layer : null,
                lastShown,
            ),
        [blocks, palette.length, hideAbove, layer, lastShown],
    );

    const handleBlock = (block: Block, normal: Cell) => {
        updateHover(
            resolveHover(
                {
                    kind: 'block',
                    block: { x: block.x, y: block.y, z: block.z },
                    normal: { x: normal.x, y: normal.y, z: normal.z },
                },
                tool,
                size,
                layer,
            ),
        );
    };

    const handlePlane = (event: ThreeEvent<PointerEvent>) => {
        // The tools that work on an area (place, remove, replace, assign step) point at
        // the current layer, even over empty space. Rotate and pick need a block, so
        // let the mouse fall through to the blocks under the plane.
        if (!usesBrush(tool)) {
            return;
        }

        event.stopPropagation();
        updateHover(
            resolveHover(
                {
                    kind: 'floor',
                    point: {
                        x: event.point.x,
                        y: event.point.y,
                        z: event.point.z,
                    },
                },
                tool,
                size,
                layer,
            ),
        );
    };

    return (
        <>
            <SceneLights size={size} />

            <BlockLayers
                palette={palette}
                groups={groups}
                texture={texture}
                onBlockPointer={handleBlock}
            />
            <Floor
                size={size}
                layer={layer}
                onPlanePointer={handlePlane}
                onBackdropPointer={() => updateHover(null)}
            />
            <Cursor
                hover={hover}
                brushHeight={brushHeight}
                brushWidth={brushWidth}
                brushed={usesBrush(tool)}
                size={size}
                color={pieceColor(palette, selectedPiece)}
            />
            <OrbitControls
                makeDefault
                target={[size.w / 2, size.h / 4, size.d / 2]}
                mouseButtons={{ MIDDLE: MOUSE.PAN, RIGHT: MOUSE.ROTATE }}
                minDistance={3}
                maxDistance={size.w + size.d + 100}
                maxPolarAngle={Math.PI / 2 - 0.02}
            />
        </>
    );
}
