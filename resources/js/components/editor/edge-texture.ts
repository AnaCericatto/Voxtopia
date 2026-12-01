import { CanvasTexture, SRGBColorSpace } from 'three';

/**
 * A white square with a grey border. Multiplied by a block's color, it gives each face
 * a thin darker edge, so neighbouring cubes are easy to tell apart (Q4 A). It costs
 * nothing extra to draw: it is just a texture on the one shared cube.
 */
export function makeEdgeTexture(): CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;

    const context = canvas.getContext('2d');

    if (context !== null) {
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, size, size);
        context.strokeStyle = '#c8c8c8';
        context.lineWidth = 4;
        context.strokeRect(2, 2, size - 4, size - 4);
    }

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;

    return texture;
}
