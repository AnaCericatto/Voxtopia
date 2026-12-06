import { Eraser, ListOrdered, Pipette, Plus, Replace } from 'lucide-react';
import { useStore } from 'zustand';
import { PanelHeading } from '@/components/panel-heading';
import { Button } from '@/components/ui/button';
import type { EditorStore } from '@/lib/build/store';

const TOOLS = [
    { tool: 'place', label: 'Place', key: 'B', Icon: Plus },
    { tool: 'remove', label: 'Remove', key: 'E', Icon: Eraser },
    { tool: 'replace', label: 'Replace', key: 'R', Icon: Replace },
    { tool: 'assign', label: 'Assign step', key: 'A', Icon: ListOrdered },
    { tool: 'pick', label: 'Pick', key: 'I', Icon: Pipette },
] as const;

export function ToolPanel({ store }: { store: EditorStore }) {
    const current = useStore(store, (state) => state.tool);

    return (
        <section>
            <PanelHeading className="mb-2">Tool</PanelHeading>

            <div className="flex flex-col gap-2">
                {TOOLS.map(({ tool, label, key, Icon }) => (
                    <Button
                        key={tool}
                        variant="outline"
                        aria-pressed={current === tool}
                        className="justify-start"
                        onClick={() => store.getState().setTool(tool)}
                    >
                        <Icon />
                        {label}
                        <kbd className="ml-auto rounded border border-foreground/40 px-1 text-xs">
                            {key}
                        </kbd>
                    </Button>
                ))}
            </div>
        </section>
    );
}
