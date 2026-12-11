import { useRef } from 'react';
import type { AnimationEvent, CSSProperties, MouseEvent } from 'react';

import { useElementSize } from '@/hooks/use-element-size';
import {
    buildCubes,
    columnsFor,
    CUBE_HEIGHT,
    CUBE_WIDTH,
    pileSize,
} from '@/lib/welcome-cubes';
import type { CubeColor } from '@/lib/welcome-cubes';

/** The palette of the app (see resources/css/app.css), written out because it is set from code. */
const COLORS: Record<CubeColor, string> = {
    orange: '#f7a072',
    blue: '#45b7d1',
    yellow: '#ffe66d',
    purple: '#a388ee',
    green: '#4ecdc4',
    pink: '#ff6b6b',
    lime: '#9be564',
};

/** Each cube above the clicked one starts its jump this many ms after the cube below it. */
const JUMP_RIPPLE = 30;

/**
 * A click on a cube makes it jump, and every cube above it in the same column, one after
 * the other, like a ripple going up the stack. One handler for the whole pile, not one per
 * cube. The cubes are found by the row, column and level written on them.
 */
function jump(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element)) {
        return;
    }

    const clicked = event.target.closest<HTMLElement>('.cube-drop');
    const row = Number(clicked?.dataset.row);
    const col = Number(clicked?.dataset.col);
    const from = Number(clicked?.dataset.level);

    if (!Number.isInteger(row) || !Number.isInteger(col)) {
        return;
    }

    const shapes: SVGElement[] = [];

    for (const cube of event.currentTarget.querySelectorAll<HTMLElement>(
        `.cube-drop[data-row="${row}"][data-col="${col}"]`,
    )) {
        const steps = Number(cube.dataset.level) - from;
        const shape = cube.querySelector<SVGElement>('.cube-shape');

        if (shape === null || !(steps >= 0)) {
            continue;
        }

        // Takes the class off first, so a second click restarts the jump.
        shape.classList.remove('cube-jump');
        shape.style.animationDelay = `${steps * JUMP_RIPPLE}ms`;
        shapes.push(shape);
    }

    // One layout read for all of them, so the browser sees the class leave and come back.
    event.currentTarget.getBoundingClientRect();

    for (const shape of shapes) {
        shape.classList.add('cube-jump');
    }
}

/** When a jump is over, the class and its delay go away so the next click can start it again. */
function jumpDone(event: AnimationEvent<HTMLDivElement>) {
    if (
        event.animationName === 'cube-jump' &&
        event.target instanceof SVGElement
    ) {
        event.target.classList.remove('cube-jump');
        event.target.style.animationDelay = '';
    }
}

/** The cubes themselves, as many columns wide as asked, centered on the box they are in. */
function Pile({ columns }: { columns: number }) {
    const cubes = buildCubes(columns);
    const size = pileSize(columns);

    return (
        <div
            role="presentation"
            className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2"
            style={{ width: size.width, height: size.height }}
            onClick={jump}
            onAnimationEnd={jumpDone}
        >
            {cubes.map((cube) => (
                <span
                    key={cube.key}
                    data-row={cube.row}
                    data-col={cube.col}
                    data-level={cube.level}
                    className="cube-drop pointer-events-auto absolute"
                    style={
                        {
                            left: cube.x,
                            bottom: cube.y,
                            animationDelay: `${cube.delay}ms`,
                            '--c': COLORS[cube.color],
                        } as CSSProperties
                    }
                >
                    <svg
                        className="cube-shape text-foreground"
                        width={CUBE_WIDTH}
                        height={CUBE_HEIGHT}
                        viewBox={`0 0 ${CUBE_WIDTH} ${CUBE_HEIGHT}`}
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinejoin="round"
                    >
                        <polygon
                            className="cube-left"
                            points="1,14 24,27 24,51 1,38"
                        />
                        <polygon
                            className="cube-right"
                            points="24,27 47,14 47,38 24,51"
                        />
                        <polygon
                            className="cube-top"
                            points="24,1 47,14 24,27 1,14"
                        />
                    </svg>
                </span>
            ))}
        </div>
    );
}

/**
 * Cubes that fall like rain from the top of the screen and stack along the bottom, across
 * the whole width of the box it is in, whatever the window size. When the last one lands, the
 * rain stops. Clicking a cube makes it, and the cubes above it, jump. If the window gets wider,
 * more cubes fall in at the sides. It is decoration only: hidden from screen readers, and with
 * "reduce motion" on, the pile is simply there. Put it inside a `relative overflow-hidden` box.
 */
export function FallingCubes() {
    const area = useRef<HTMLDivElement>(null);
    const { width } = useElementSize(area);

    return (
        <div
            ref={area}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
        >
            {/* Nothing until the width is known, so the server and the browser agree. */}
            <Pile columns={columnsFor(width)} />
        </div>
    );
}
