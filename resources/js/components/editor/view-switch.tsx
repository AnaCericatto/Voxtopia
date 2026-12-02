import { Button } from '@/components/ui/button';

export type EditorView = '2d' | 'split' | '3d';

const views: { id: EditorView; label: string }[] = [
    { id: '3d', label: '3D' },
    { id: 'split', label: 'Split' },
    { id: '2d', label: '2D' },
];

type ViewSwitchProps = {
    view: EditorView;
    onChange: (view: EditorView) => void;
};

/** Three buttons: only the plan, both side by side, or only the 3D view. */
export function ViewSwitch({ view, onChange }: ViewSwitchProps) {
    return (
        <div role="group" aria-label="View" className="flex gap-1">
            {views.map((item) => (
                <Button
                    key={item.id}
                    variant="outline"
                    size="sm"
                    aria-pressed={view === item.id}
                    onClick={() => onChange(item.id)}
                >
                    {item.label}
                </Button>
            ))}
        </div>
    );
}
