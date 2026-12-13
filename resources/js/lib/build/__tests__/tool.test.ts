import { describe, expect, it } from 'vite-plus/test';

import { usesBrush } from '@/lib/build/tool';
import type { Tool } from '@/lib/build/tool';

// A Record, so adding a tool to the type fails the type check until its answer is written here.
const expected: Record<Tool, boolean> = {
    place: true,
    remove: true,
    replace: true,
    assign: true,
    rotate: false,
    pick: false,
};

describe('usesBrush', () => {
    it.each(Object.entries(expected) as [Tool, boolean][])(
        '%s → %s',
        (tool, brush) => {
            expect(usesBrush(tool)).toBe(brush);
        },
    );
});
