import { Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

type DeleteStepDialogProps = {
    title: string;
    /** The step the blocks go to (the one before). */
    previousTitle: string;
    blockCount: number;
    /** The first step stays, so there is nothing to confirm for it. */
    disabled: boolean;
    onConfirm: () => void;
};

/**
 * Asks before a step is deleted. Deleting is the one step action that cannot be undone
 * (it renumbers the blocks, so the undo history is cleared), which is why it asks.
 */
export function DeleteStepDialog({
    title,
    previousTitle,
    blockCount,
    disabled,
    onConfirm,
}: DeleteStepDialogProps) {
    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" disabled={disabled}>
                    <Trash2 />
                    Delete step
                </Button>
            </DialogTrigger>

            <DialogContent>
                <DialogTitle>Delete “{title}”?</DialogTitle>
                <DialogDescription>
                    {blockCount === 0
                        ? 'This step has no blocks. '
                        : `Its ${blockCount} ${blockCount === 1 ? 'block moves' : 'blocks move'} to “${previousTitle}”. `}
                    The later steps are renumbered. This clears the undo history
                    and cannot be undone.
                </DialogDescription>

                <DialogFooter className="gap-2">
                    <DialogClose asChild>
                        <Button variant="secondary">Cancel</Button>
                    </DialogClose>
                    <DialogClose asChild>
                        <Button variant="destructive" onClick={onConfirm}>
                            Delete step
                        </Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
