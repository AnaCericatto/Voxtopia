import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useMemo } from 'react';
import { MOUSE } from 'three';

import { BlockLayers } from '@/components/editor/block-layers';
import { makeEdgeTexture } from '@/components/editor/edge-texture';
import { Floor } from '@/components/editor/floor';
import type { Block } from '@/lib/build/state';
import { frameBlocks } from '@/lib/build/viewer';
import { visibleBlocksByPiece } from '@/lib/build/visible';
import type { BuildSize, PieceDescriptor } from '@/types';

type ViewerSceneProps = {
    size: BuildSize;
    palette: PieceDescriptor[];
    blocks: Map<number, Block>;
    /**
     * The step being shown, counted from 0, or null for the finished build. The steps
     * up to this one are drawn, and the earlier ones darker.
     */
    step: number | null;
    className?: string;
};

/**
 * The 3D view of a build, for reading: nothing in it can be changed. It shares the
 * drawing code of the editor (BlockLayers, Floor), but it has no cursor and no tools,
 * and the mouse only moves the camera.
 *
 * Controls: left-drag rotates, right-drag or middle-drag pans, the wheel zooms. On a
 * touch screen, one finger rotates and two fingers zoom and pan.
 */
export function ViewerScene({
    size,
    palette,
    blocks,
    step,
    className,
}: ViewerSceneProps) {
    const texture = useMemo(() => makeEdgeTexture(), []);

    // The same camera for every step, so it does not jump while you step through.
    const frame = useMemo(() => frameBlocks(size, blocks), [size, blocks]);

    const groups = useMemo(
        () => visibleBlocksByPiece(blocks, palette.length, null, step),
        [blocks, palette.length, step],
    );

    return (
        <Canvas
            className={className}
            frameloop="demand"
            dpr={[1, 2]}
            camera={{
                position: frame.position,
                fov: 45,
                near: 0.1,
                far: 1000,
            }}
        >
            <ambientLight intensity={1.1} />
            <directionalLight
                position={[size.w, size.h * 3, size.d * 0.5]}
                intensity={1.6}
            />

            <color attach="background" args={['#eceff1']} />

            <BlockLayers
                palette={palette}
                groups={groups}
                texture={texture}
                dimBefore={step}
            />
            <Floor size={size} layer={0} />
            <OrbitControls
                makeDefault
                target={frame.target}
                mouseButtons={{
                    LEFT: MOUSE.ROTATE,
                    MIDDLE: MOUSE.PAN,
                    RIGHT: MOUSE.PAN,
                }}
                minDistance={3}
                maxDistance={frame.maxDistance}
                maxPolarAngle={Math.PI / 2 - 0.02}
            />
        </Canvas>
    );
}
