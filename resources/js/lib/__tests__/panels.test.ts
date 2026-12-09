import { describe, expect, it } from 'vite-plus/test';
import {
    initialPanelOpen,
    readPanelState,
    writePanelState,
    type PanelStorage,
} from '../panels';

function fakeStorage(start: Record<string, string> = {}): PanelStorage {
    const data = new Map(Object.entries(start));

    return {
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => void data.set(key, value),
    };
}

const broken: PanelStorage = {
    getItem: () => {
        throw new Error('blocked');
    },
    setItem: () => {
        throw new Error('full');
    },
};

describe('initialPanelOpen', () => {
    it.each([
        [null, true, true],
        [null, false, false],
        [true, false, true],
        [false, true, false],
    ])('saved %s on a large screen %s gives %s', (saved, large, expected) => {
        expect(initialPanelOpen(saved, large)).toBe(expected);
    });
});

describe('panel storage', () => {
    it('reads back what it wrote, one key per panel', () => {
        const storage = fakeStorage();

        writePanelState(storage, 'tools', false);
        writePanelState(storage, 'pieces', true);

        expect(readPanelState(storage, 'tools')).toBe(false);
        expect(readPanelState(storage, 'pieces')).toBe(true);
    });

    it('returns null when nothing is saved or there is no storage', () => {
        expect(readPanelState(fakeStorage(), 'tools')).toBeNull();
        expect(readPanelState(null, 'tools')).toBeNull();
    });

    it('ignores a value that is not exactly open or closed', () => {
        const storage = fakeStorage({
            'voxtopia.panel.tools': 'true',
            'voxtopia.panel.pieces': '{"x":1}',
        });

        expect(readPanelState(storage, 'tools')).toBeNull();
        expect(readPanelState(storage, 'pieces')).toBeNull();
    });

    it('does not throw when the storage is blocked', () => {
        expect(readPanelState(broken, 'tools')).toBeNull();
        expect(() => writePanelState(broken, 'tools', true)).not.toThrow();
        expect(() => writePanelState(null, 'tools', true)).not.toThrow();
    });
});
