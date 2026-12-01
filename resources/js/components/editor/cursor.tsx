import { Edges } from '@react-three/drei';

import { brushExtent } from '@/lib/build/picking';
import type { Hover } from '@/lib/build/picking';
import type { BuildSize } from '@/types';

type CursorProps = {
    hover: Hover | null;
    brushHeight: number;
    brushWidth: number;
    /** True for the tools that use the brush (place and remove). */
    brushed: boolean;
    size: BuildSize;
    /** The color of the selected piece, used by the ghost. */
    color: string;
};

/**
 * What is under the mouse: a see-through ghost where blocks would go (place tool) or an
 * outline around existing blocks (the other tools). With the brush tools (place and
 * remove) the cursor is the whole brush box: the hovered cell is its bottom corner and
 * the box grows towards +x, +z (width) and upwards (height), cut at the edges of the
 * grid, exactly like the store places or removes.
 */
export function Cursor({
    hover,
    brushHeight,
    brushWidth,
    brushed,
    size,
    color,
}: CursorProps) {
    if (hover === null) {
        return null;
    }

    const { w, h, d } = brushed
        ? brushExtent(hover.cell, brushWidth, brushHeight, size)
        : { w: 1, h: 1, d: 1 };

    if (w === 0 || h === 0 || d === 0) {
        return null;
    }

    const ghost = hover.mode === 'ghost';

    return (
        <mesh
            position={[
                hover.cell.x + w / 2,
                hover.cell.y + h / 2,
                hover.cell.z + d / 2,
            ]}
            scale={[w + 0.02, h + 0.02, d + 0.02]}
        >
            <boxGeometry args={[1, 1, 1]} />
            <meshBasicMaterial
                color={ghost ? color : '#ffffff'}
                transparent
                opacity={ghost ? 0.55 : 0.45}
                depthWrite={false}
            />
            <Edges color="#4b5563" />
        </mesh>
    );
}
