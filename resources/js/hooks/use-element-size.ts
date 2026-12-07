import { useEffect, useState } from 'react';
import type { RefObject } from 'react';

type ElementSize = { width: number; height: number };

/** The size of an element in CSS pixels, kept up to date while the window changes. 0 × 0 until it is measured. */
export function useElementSize(
    ref: RefObject<HTMLElement | null>,
): ElementSize {
    const [size, setSize] = useState<ElementSize>({ width: 0, height: 0 });

    useEffect(() => {
        const element = ref.current;

        if (element === null) {
            return;
        }

        const observer = new ResizeObserver(([entry]) => {
            if (entry === undefined) {
                return;
            }

            setSize({
                width: entry.contentRect.width,
                height: entry.contentRect.height,
            });
        });

        observer.observe(element);

        return () => observer.disconnect();
    }, [ref]);

    return size;
}
