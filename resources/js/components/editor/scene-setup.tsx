import { Canvas } from '@react-three/fiber';
import type { CanvasProps } from '@react-three/fiber';

import type { BuildSize } from '@/types';

import { BACKGROUND_COLOR } from './scene-colors';

type SceneCanvasProps = Omit<CanvasProps, 'camera' | 'frameloop' | 'dpr'> & {
    /** Where the camera starts. */
    cameraPosition: [number, number, number];
};

/**
 * The canvas of the editor and of the viewer. It only draws when something changes
 * (`frameloop="demand"`), so a still build costs no GPU time.
 */
export function SceneCanvas({ cameraPosition, ...props }: SceneCanvasProps) {
    return (
        <Canvas
            role="img"
            aria-label="3D view of the build. Drag to turn it, scroll to zoom."
            {...props}
            frameloop="demand"
            dpr={[1, 2]}
            camera={{ position: cameraPosition, fov: 45, near: 0.1, far: 1000 }}
        />
    );
}

/** The background and the lights, the same in the editor and in the viewer. */
export function SceneLights({ size }: { size: BuildSize }) {
    return (
        <>
            <ambientLight intensity={1.1} />
            <directionalLight
                position={[size.w, size.h * 3, size.d * 0.5]}
                intensity={1.6}
            />
            <color attach="background" args={[BACKGROUND_COLOR]} />
        </>
    );
}
