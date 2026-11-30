import type { ThreeEvent } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Object3D } from 'three';
import type { CanvasTexture, InstancedMesh } from 'three';

import type { Cell } from '@/lib/build/picking';
import type { Block } from '@/lib/build/state';
import type { PieceDescriptor } from '@/types';

/** Room for `count` blocks, in powers of two, so the mesh is rebuilt only when it doubles. */
function capacityFor(count: number): number {
    return Math.max(64, 2 ** Math.ceil(Math.log2(Math.max(count, 1))));
}

type PieceInstancesProps = {
    piece: PieceDescriptor;
    blocks: Block[];
    texture: CanvasTexture;
    capacity: number;
    onBlockPointer: (block: Block, normal: Cell) => void;
};

/** Every block of one piece, drawn as one instanced mesh: a single draw call. */
function PieceInstances({
    piece,
    blocks,
    texture,
    capacity,
    onBlockPointer,
}: PieceInstancesProps) {
    const mesh = useRef<InstancedMesh>(null);

    useLayoutEffect(() => {
        const instanced = mesh.current;

        if (instanced === null) {
            return;
        }

        const dummy = new Object3D();

        blocks.forEach((block, index) => {
            // A cell (x, y, z) is the cube from (x, y, z) to (x + 1, y + 1, z + 1).
            dummy.position.set(block.x + 0.5, block.y + 0.5, block.z + 0.5);
            dummy.updateMatrix();
            instanced.setMatrixAt(index, dummy.matrix);
        });

        instanced.count = blocks.length;
        instanced.instanceMatrix.needsUpdate = true;
        // Without this, three keeps the old bounds and the mouse misses new blocks.
        instanced.computeBoundingSphere();
    }, [blocks]);

    const handleMove = (event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();

        const block =
            event.instanceId === undefined
                ? undefined
                : blocks[event.instanceId];
        const normal = event.face?.normal;

        if (block !== undefined && normal !== undefined) {
            onBlockPointer(block, normal);
        }
    };

    return (
        <instancedMesh
            ref={mesh}
            args={[undefined, undefined, capacity]}
            frustumCulled={false}
            onPointerMove={handleMove}
        >
            <boxGeometry args={[1, 1, 1]} />
            <meshLambertMaterial color={piece.base_color} map={texture} />
        </instancedMesh>
    );
}

type BlockLayersProps = {
    palette: PieceDescriptor[];
    /** The blocks to draw, grouped by palette index. */
    groups: Block[][];
    texture: CanvasTexture;
    onBlockPointer: (block: Block, normal: Cell) => void;
};

/** One instanced mesh per palette piece (32 at most, with up to 20,000 blocks in all). */
export function BlockLayers({
    palette,
    groups,
    texture,
    onBlockPointer,
}: BlockLayersProps) {
    const capacities = useMemo(
        () => groups.map((group) => capacityFor(group.length)),
        [groups],
    );

    return (
        <>
            {palette.map((piece, index) => (
                <PieceInstances
                    // A new capacity means a new mesh: an instanced mesh cannot grow.
                    key={`${piece.id}-${capacities[index]}`}
                    piece={piece}
                    blocks={groups[index] ?? []}
                    texture={texture}
                    capacity={capacities[index] ?? 64}
                    onBlockPointer={onBlockPointer}
                />
            ))}
        </>
    );
}
