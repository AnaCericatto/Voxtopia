import { describe, expect, it } from 'vite-plus/test';
import {
    canUsePiece,
    pieceColor,
    pruneUnused,
    usedPieceCount,
} from '../palette';
import type { Block } from '../state';
import { piece } from './test-helpers';

const blocksOf = (...pieces: number[]) =>
    new Map<number, Block>(
        pieces.map((p, i) => [
            i,
            { x: i, y: 0, z: 0, piece: p, rotation: 0, step: 0 },
        ]),
    );

describe('usedPieceCount', () => {
    it('counts different pieces, not blocks', () => {
        expect(usedPieceCount(blocksOf(0, 0, 2, 2, 2))).toBe(2);
    });

    it('is 0 for an empty build', () => {
        expect(usedPieceCount(new Map())).toBe(0);
    });
});

describe('canUsePiece', () => {
    it('always allows a piece the build already uses', () => {
        expect(canUsePiece(blocksOf(0, 1), 1, 2)).toBe(true);
    });

    it('allows a new piece only while there is a free slot', () => {
        expect(canUsePiece(blocksOf(0), 1, 2)).toBe(true);
        expect(canUsePiece(blocksOf(0, 1), 2, 2)).toBe(false);
    });
});

describe('pruneUnused', () => {
    const palette = [piece(1), piece(2), piece(3), piece(4)];

    it('drops unused pieces and says where the others went', () => {
        const result = pruneUnused(palette, blocksOf(3, 1, 3));

        expect(result.palette.map((p) => p.id)).toEqual([
            piece(2).id,
            piece(4).id,
        ]);
        expect(result.indexes).toEqual([-1, 0, -1, 1]);
    });

    it('keeps the order of the palette', () => {
        const result = pruneUnused(palette, blocksOf(2, 0));

        expect(result.palette.map((p) => p.id)).toEqual([
            piece(1).id,
            piece(3).id,
        ]);
    });

    it('leaves an empty palette for a build without blocks', () => {
        expect(pruneUnused(palette, new Map()).palette).toEqual([]);
    });
});

describe('pieceColor', () => {
    const palette = [
        { ...piece(0), base_color: '#ff0000' },
        { ...piece(1), base_color: '#00ff00' },
    ];

    it('is the base color of the piece', () => {
        expect(pieceColor(palette, 1)).toBe('#00ff00');
    });

    it('is white when no piece is selected', () => {
        expect(pieceColor(palette, null)).toBe('#ffffff');
    });

    it('is white for an index outside the palette', () => {
        expect(pieceColor(palette, 5)).toBe('#ffffff');
    });
});
