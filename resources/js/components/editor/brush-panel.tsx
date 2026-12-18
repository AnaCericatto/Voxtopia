import { Minus, Plus } from 'lucide-react';
import { useStore } from 'zustand';
import { PanelHeading } from '@/components/panel-heading';
import { Button } from '@/components/ui/button';
import type { EditorStore } from '@/lib/build/store';

type StepperProps = {
    label: string;
    value: number;
    min: number;
    max: number;
    onChange: (value: number) => void;
};

/**
 * A number with a big minus and plus button on each side. The number is a drop-down, so
 * a big brush can jump straight back to 1 (and the other way round).
 */
function Stepper({ label, value, min, max, onChange }: StepperProps) {
    return (
        <div className="flex items-center gap-2">
            <span className="w-14 text-sm font-semibold">{label}</span>
            <Button
                variant="outline"
                size="icon"
                aria-label={`Decrease ${label.toLowerCase()}`}
                disabled={value <= min}
                onClick={() => onChange(value - 1)}
            >
                <Minus />
            </Button>
            <select
                aria-label={label}
                value={value}
                onChange={(event) => onChange(Number(event.target.value))}
                className="h-10 w-16 rounded-md border-2 border-foreground bg-card px-2 text-center text-lg font-bold"
            >
                {Array.from({ length: max - min + 1 }, (_, i) => min + i).map(
                    (option) => (
                        <option key={option} value={option}>
                            {option}
                        </option>
                    ),
                )}
            </select>
            <Button
                variant="outline"
                size="icon"
                aria-label={`Increase ${label.toLowerCase()}`}
                disabled={value >= max}
                onClick={() => onChange(value + 1)}
            >
                <Plus />
            </Button>
        </div>
    );
}

/** How big a box one click places or removes. */
export function BrushPanel({ store }: { store: EditorStore }) {
    const width = useStore(store, (state) => state.brushWidth);
    const height = useStore(store, (state) => state.brushHeight);
    const size = useStore(store, (state) => state.build.size);

    return (
        <section>
            <PanelHeading className="mb-2">Brush</PanelHeading>

            <div className="flex flex-col gap-2">
                <Stepper
                    label="Width"
                    value={width}
                    min={1}
                    max={Math.min(size.w, size.d)}
                    onChange={(value) => store.getState().setBrushWidth(value)}
                />
                <Stepper
                    label="Height"
                    value={height}
                    min={1}
                    max={size.h}
                    onChange={(value) => store.getState().setBrushHeight(value)}
                />
            </div>

            <p className="mt-2 text-xs text-muted-foreground">
                One click: {width} × {width} × {height} ={' '}
                {width * width * height}{' '}
                {width * width * height === 1 ? 'block' : 'blocks'}. Shift +
                scroll changes the height. Hold Shift while you drag for a
                straight line.
            </p>
        </section>
    );
}
