import { Button } from '@/components/ui/button';

type StepButtonProps = {
    active: boolean;
    onClick: () => void;
    /** The short text on the left: the step number, or "All". */
    label: string;
    title: string;
    /** How many blocks the step adds. Left out where it makes no sense ("All"). */
    count?: number;
};

/** One row of a list of steps, in the editor and in the viewer. */
export function StepButton({
    active,
    onClick,
    label,
    title,
    count,
}: StepButtonProps) {
    return (
        <Button
            variant="ghost"
            size="sm"
            aria-pressed={active}
            className="w-full justify-start aria-pressed:border-foreground"
            onClick={onClick}
        >
            <span className="w-8 shrink-0 text-left font-bold">{label}</span>
            <span className="min-w-0 flex-1 truncate text-left">{title}</span>
            {count !== undefined && (
                <span className="shrink-0 text-xs font-normal text-muted-foreground">
                    {count}
                </span>
            )}
        </Button>
    );
}
