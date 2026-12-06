import type { ThreeEvent } from '@react-three/fiber';
import { useMemo } from 'react';
import {
    BoxGeometry,
    BufferGeometry,
    DoubleSide,
    Float32BufferAttribute,
} from 'three';
import { gridLines } from '@/lib/build/grid';
import type { BuildSize } from '@/types';
import { GROUND_COLOR, LAYER_COLOR, LINE_COLOR } from './scene-colors';

type FloorProps = {
    size: BuildSize;
    /** The layer being edited: the plane and the grid sit at its bottom. */
    layer: number;
    /** Called when the pointer moves over the layer plane. Leave out in the viewer. */
    onPlanePointer?: (event: ThreeEvent<PointerEvent>) => void;
    /** Called when the pointer moves over nothing but the ground. Leave out in the viewer. */
    onBackdropPointer?: () => void;
};

/**
 * The ground, the grid, the layer plane (Q1 C: it is always drawn) and the outline of
 * the build area. The layer plane is also what the mouse hits when it points at an empty
 * cell. On layer 0 it is the ground itself.
 */
export function Floor({
    size,
    layer,
    onPlanePointer,
    onBackdropPointer,
}: FloorProps) {
    const grid = useMemo(() => {
        const geometry = new BufferGeometry();
        geometry.setAttribute(
            'position',
            new Float32BufferAttribute(gridLines(size.w, size.d), 3),
        );

        return geometry;
    }, [size.w, size.d]);

    const bounds = useMemo(
        () => new BoxGeometry(size.w, size.h, size.d),
        [size],
    );

    const reach = Math.max(size.w, size.d) * 4;
    const onGround = layer === 0;

    return (
        <>
            <lineSegments geometry={grid} position={[0, layer + 0.002, 0]}>
                <lineBasicMaterial
                    color={LINE_COLOR}
                    transparent
                    opacity={0.45}
                />
            </lineSegments>

            <lineSegments position={[size.w / 2, size.h / 2, size.d / 2]}>
                <edgesGeometry args={[bounds]} />
                <lineBasicMaterial
                    color={LINE_COLOR}
                    transparent
                    opacity={0.6}
                />
            </lineSegments>

            {/* The ground stays visible when a higher layer is being edited. */}
            {!onGround && (
                <mesh
                    rotation={[-Math.PI / 2, 0, 0]}
                    position={[size.w / 2, 0, size.d / 2]}
                >
                    <planeGeometry args={[size.w, size.d]} />
                    <meshBasicMaterial
                        color={GROUND_COLOR}
                        transparent
                        opacity={0.3}
                        side={DoubleSide}
                        depthWrite={false}
                    />
                </mesh>
            )}

            {/* The layer plane: the ground on layer 0, a blue-grey plane above it. */}
            <mesh
                rotation={[-Math.PI / 2, 0, 0]}
                position={[size.w / 2, layer, size.d / 2]}
                onPointerMove={onPlanePointer}
            >
                <planeGeometry args={[size.w, size.d]} />
                <meshBasicMaterial
                    color={onGround ? GROUND_COLOR : LAYER_COLOR}
                    transparent
                    opacity={onGround ? 0.35 : 0.2}
                    side={DoubleSide}
                    depthWrite={false}
                />
            </mesh>

            {/* A big invisible floor, so moving off the build area clears the cursor. */}
            {onBackdropPointer !== undefined && (
                <mesh
                    rotation={[-Math.PI / 2, 0, 0]}
                    position={[size.w / 2, -0.01, size.d / 2]}
                    onPointerMove={onBackdropPointer}
                >
                    <planeGeometry args={[reach, reach]} />
                    <meshBasicMaterial
                        transparent
                        opacity={0}
                        depthWrite={false}
                    />
                </mesh>
            )}
        </>
    );
}
