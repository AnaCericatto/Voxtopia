import { Form } from '@inertiajs/react';
import { Plus } from 'lucide-react';

import BuildController from '@/actions/App/Http/Controllers/BuildController';
import { GameSelect } from '@/components/builds/game-select';
import InputError from '@/components/input-error';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { BuildLimits, Game } from '@/types';

type NewBuildDialogProps = {
    limits: BuildLimits;
    /** True when the user already has the maximum number of builds. */
    disabled: boolean;
    games: Game[];
};

export function NewBuildDialog({
    limits,
    games,
    disabled,
}: NewBuildDialogProps) {
    const sizes = [
        { name: 'w', label: 'Width', max: limits.width, start: 32 },
        { name: 'h', label: 'Height', max: limits.height, start: 16 },
        { name: 'd', label: 'Depth', max: limits.depth, start: 32 },
    ] as const;

    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button disabled={disabled}>
                    <Plus />
                    New build
                </Button>
            </DialogTrigger>

            <DialogContent>
                <DialogTitle>New build</DialogTitle>
                <DialogDescription>
                    Choose a name and the size of the grid, in blocks. The size
                    cannot be changed later.
                </DialogDescription>

                <Form {...BuildController.store.form()} className="space-y-4">
                    {({ processing, errors }) => (
                        <>
                            <div className="grid gap-2">
                                <Label htmlFor="title">Title</Label>
                                <Input
                                    id="title"
                                    name="title"
                                    required
                                    autoFocus
                                    maxLength={limits.title}
                                    placeholder="My first house"
                                />
                                <InputError message={errors.title} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="game_id">Game</Label>
                                <GameSelect id="game_id" games={games} />
                                <InputError message={errors.game_id} />
                            </div>

                            <div className="grid grid-cols-3 gap-3">
                                {sizes.map((size) => (
                                    <div key={size.name} className="grid gap-2">
                                        <Label htmlFor={`size-${size.name}`}>
                                            {size.label}
                                        </Label>
                                        <Input
                                            id={`size-${size.name}`}
                                            name={`size[${size.name}]`}
                                            type="number"
                                            required
                                            min={1}
                                            max={size.max}
                                            defaultValue={size.start}
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            1 to {size.max}
                                        </p>
                                        <InputError
                                            message={
                                                errors[`size.${size.name}`]
                                            }
                                        />
                                    </div>
                                ))}
                            </div>

                            <InputError message={errors.limit} />

                            <DialogFooter className="gap-2">
                                <DialogClose asChild>
                                    <Button type="button" variant="secondary">
                                        Cancel
                                    </Button>
                                </DialogClose>
                                <Button type="submit" disabled={processing}>
                                    Create and open
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}
