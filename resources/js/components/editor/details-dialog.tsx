import { Tag as TagIcon, X } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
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
import { canAddTag } from '@/lib/build/tags';
import type { BuildTag, Game, TagLimits } from '@/types';
import { useGame, useTags } from './use-build-details';

type DetailsDialogProps = {
    buildId: string;
    games: Game[];
    /** The game when the page opens. */
    gameId: string | null;
    tags: BuildTag[];
    tagLimits: TagLimits;
};

/**
 * The Details button of the editor bar: the game and the tags. Like Share, a change is saved the
 * moment it is made, and it does not need the build to be saved.
 */
export function DetailsDialog({
    buildId,
    games,
    gameId,
    tags,
    tagLimits,
}: DetailsDialogProps) {
    const game = useGame(buildId, gameId);
    const tagState = useTags(buildId, tags);
    const [typed, setTyped] = useState('');

    const full = tags.length >= tagLimits.count;
    const canAdd = canAddTag(typed, tags.length, tagLimits.count);

    const add = (event: FormEvent) => {
        event.preventDefault();

        if (canAdd && !tagState.saving) {
            tagState.add(typed, () => setTyped(''));
        }
    };

    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                    <TagIcon />
                    Details
                </Button>
            </DialogTrigger>

            <DialogContent>
                <DialogTitle>Game and tags</DialogTitle>
                <DialogDescription>
                    Help people find this build. Changes apply at once.
                </DialogDescription>

                <div className="grid gap-2">
                    <Label htmlFor="build-game">Game</Label>
                    <GameSelect
                        id="build-game"
                        games={games}
                        value={game.gameId}
                        onChange={game.change}
                        disabled={game.saving}
                    />
                    <InputError message={game.error} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="build-tag">
                        Tags ({tags.length} / {tagLimits.count})
                    </Label>

                    {tags.length > 0 && (
                        <ul
                            aria-label="Tags of this build"
                            className="flex flex-wrap gap-2"
                        >
                            {tags.map((tag) => (
                                <li
                                    key={tag.slug}
                                    className="flex items-center gap-1 rounded-md border-2 border-foreground bg-muted py-0.5 pr-0.5 pl-2 text-sm font-semibold"
                                >
                                    {tag.name}
                                    <button
                                        type="button"
                                        aria-label={`Remove tag ${tag.name}`}
                                        disabled={tagState.saving}
                                        onClick={() =>
                                            tagState.remove(tag.slug)
                                        }
                                        className="rounded-sm p-0.5 hover:bg-foreground hover:text-background disabled:opacity-50"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    <form onSubmit={add} className="flex gap-2">
                        <Input
                            id="build-tag"
                            value={typed}
                            onChange={(event) => setTyped(event.target.value)}
                            disabled={full}
                            placeholder={
                                full ? 'No room for more tags' : 'castle'
                            }
                            aria-describedby="build-tag-hint"
                        />
                        <Button
                            type="submit"
                            variant="outline"
                            disabled={!canAdd || tagState.saving}
                        >
                            Add
                        </Button>
                    </form>

                    <p
                        id="build-tag-hint"
                        className="text-xs text-muted-foreground"
                    >
                        Letters and numbers, {tagLimits.min} to {tagLimits.max}{' '}
                        characters. Capitals and spaces are tidied up for you.
                    </p>
                    <InputError message={tagState.error} />
                </div>

                <DialogFooter>
                    <DialogClose asChild>
                        <Button variant="secondary">Done</Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
