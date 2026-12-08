import { clamp } from '@/lib/build/math';

/** The most the photo can be zoomed in, as a multiple of the smallest fit. */
export const MAX_ZOOM = 4;

type ImageSize = { width: number; height: number };

/**
 * What part of the photo is inside the square. `zoom` 1 shows the biggest square that fits,
 * and the center is a point of the photo, in the photo's own pixels.
 */
export type CropView = {
    zoom: number;
    centerX: number;
    centerY: number;
};

/** The square of the photo that is visible, in the photo's pixels. */
export type CropRect = { x: number; y: number; side: number };

function clampZoom(zoom: number): number {
    return clamp(zoom, 1, MAX_ZOOM);
}

function sideAt(image: ImageSize, zoom: number): number {
    return Math.min(image.width, image.height) / zoom;
}

/** The whole photo as a square, in the middle. */
export function initialView(image: ImageSize): CropView {
    return { zoom: 1, centerX: image.width / 2, centerY: image.height / 2 };
}

/** The same view with the zoom in range and the square pulled back inside the photo. */
export function clampView(image: ImageSize, view: CropView): CropView {
    const zoom = clampZoom(view.zoom);
    const half = sideAt(image, zoom) / 2;

    return {
        zoom,
        centerX: clamp(view.centerX, half, image.width - half),
        centerY: clamp(view.centerY, half, image.height - half),
    };
}

/** Where the square is in the photo. Always inside it. */
export function cropRect(image: ImageSize, view: CropView): CropRect {
    const safe = clampView(image, view);
    const side = sideAt(image, safe.zoom);

    return { x: safe.centerX - side / 2, y: safe.centerY - side / 2, side };
}

/** Zooms, keeping the center. Out of range values are brought back. */
export function zoomView(
    image: ImageSize,
    view: CropView,
    zoom: number,
): CropView {
    return clampView(image, { ...view, zoom });
}

/**
 * Drags the photo by `dx` and `dy` pixels of the box on screen (`boxSize` pixels wide). The photo
 * follows the finger, so the square moves the other way over it.
 */
export function panView(
    image: ImageSize,
    view: CropView,
    dx: number,
    dy: number,
    boxSize: number,
): CropView {
    const perPixel = sideAt(image, clampZoom(view.zoom)) / boxSize;

    return clampView(image, {
        ...view,
        centerX: view.centerX - dx * perPixel,
        centerY: view.centerY - dy * perPixel,
    });
}
