import { describe, expect, it } from 'vite-plus/test';

import {
    clampView,
    cropRect,
    initialView,
    MAX_ZOOM,
    panView,
    zoomView,
} from '../avatar-crop';

const wide = { width: 400, height: 200 };
const tall = { width: 200, height: 600 };

describe('cropRect', () => {
    it('starts with the biggest square, in the middle', () => {
        expect(cropRect(wide, initialView(wide))).toEqual({
            x: 100,
            y: 0,
            side: 200,
        });
        expect(cropRect(tall, initialView(tall))).toEqual({
            x: 0,
            y: 200,
            side: 200,
        });
    });

    it('gets smaller when zoomed in', () => {
        const view = zoomView(wide, initialView(wide), 2);

        expect(cropRect(wide, view)).toEqual({ x: 150, y: 50, side: 100 });
    });

    it('stays inside the photo even when the center is outside', () => {
        const view = { zoom: 2, centerX: -500, centerY: 9999 };
        const rect = cropRect(wide, view);

        expect(rect.x).toBe(0);
        expect(rect.y + rect.side).toBe(wide.height);
    });
});

describe('zoomView', () => {
    it('keeps the zoom between 1 and the maximum', () => {
        const start = initialView(wide);

        expect(zoomView(wide, start, 0.2).zoom).toBe(1);
        expect(zoomView(wide, start, 99).zoom).toBe(MAX_ZOOM);
    });

    it('pulls the square back inside when zooming out near an edge', () => {
        const nearEdge = { zoom: 4, centerX: 25, centerY: 100 };
        const out = zoomView(wide, nearEdge, 1);

        expect(cropRect(wide, out).x).toBeGreaterThanOrEqual(0);
    });
});

describe('panView', () => {
    it('moves the square the other way when the photo is dragged', () => {
        const zoomed = zoomView(wide, initialView(wide), 2);
        // The box is 100 px wide and shows 100 photo pixels, so 1 px of the box is 1 px of the photo.
        const moved = panView(wide, zoomed, 20, 0, 100);

        expect(moved.centerX).toBe(zoomed.centerX - 20);
        expect(moved.centerY).toBe(zoomed.centerY);
    });

    it('cannot drag past the edge', () => {
        const zoomed = zoomView(wide, initialView(wide), 2);
        const moved = panView(wide, zoomed, -100000, 100000, 100);

        expect(cropRect(wide, moved)).toEqual({ x: 300, y: 0, side: 100 });
    });

    it('cannot move a photo that is fully shown', () => {
        const start = initialView(tall);

        expect(panView(tall, start, 50, 50, 256).centerX).toBe(start.centerX);
    });
});

describe('clampView', () => {
    it('does not change a view that is already fine', () => {
        const view = { zoom: 2, centerX: 200, centerY: 100 };

        expect(clampView(wide, view)).toEqual(view);
    });
});
