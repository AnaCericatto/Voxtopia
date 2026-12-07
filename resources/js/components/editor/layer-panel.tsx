import { ChevronDown, ChevronUp } from 'lucide-react';
import { useStore } from 'zustand';
import { PanelHeading } from '@/components/panel-heading';
import { Button } from '@/components/ui/button';
import type { EditorStore } from '@/lib/build/store';

/**
 * The layer being edited. It is shown from 1 (the ground layer), but the store counts
 * from 0, like the rest of the build data.
 */
export function LayerPanel({ store }: { store: EditorStore }) {
    const layer = useStore(store, (state) => state.layer);
    const hideAbove = useStore(store, (state) => state.hideAboveLayer);
    const size = useStore(store, (state) => state.build.size);

    return (
        <section>
            <PanelHeading className="mb-2">Layer</PanelHeading>

            <div className="flex items-center gap-2">
                <Button
                    variant="outline"
                    size="icon"
                    aria-label="Layer down"
                    disabled={layer <= 0}
                    onClick={() => store.getState().setLayer(layer - 1)}
                >
                    <ChevronDown />
                </Button>
                <output className="flex-1 text-center text-lg font-bold">
                    {layer + 1} / {size.h}
                </output>
                <Button
                    variant="outline"
                    size="icon"
                    aria-label="Layer up"
                    disabled={layer >= size.h - 1}
                    onClick={() => store.getState().setLayer(layer + 1)}
                >
                    <ChevronUp />
                </Button>
            </div>

            <input
                type="range"
                aria-label="Layer"
                min={0}
                max={size.h - 1}
                value={layer}
                onChange={(event) =>
                    store.getState().setLayer(Number(event.target.value))
                }
                className="mt-3 w-full accent-secondary"
            />

            <label className="mt-2 flex items-center gap-2 text-sm">
                <input
                    type="checkbox"
                    checked={hideAbove}
                    onChange={(event) =>
                        store.getState().setHideAboveLayer(event.target.checked)
                    }
                    className="size-4 accent-secondary"
                />
                Hide layers above
            </label>

            <p className="mt-1 text-xs text-muted-foreground">
                Keys: [ and ] (or Page Down and Page Up).
            </p>
        </section>
    );
}
