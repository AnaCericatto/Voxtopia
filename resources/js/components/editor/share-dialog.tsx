import { Share2 } from 'lucide-react';
import { toast } from 'sonner';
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
import { useClipboard } from '@/hooks/use-clipboard';
import { buildLink, visibilityOptions } from '@/lib/build/sharing';
import { show } from '@/routes/builds';
import { useSharing } from './use-sharing';
import type { Sharing } from './use-sharing';

type ShareDialogProps = {
    buildId: string;
    /** How the build is shared when the page opens. */
    initial: Sharing;
    /** Whether the editor has changes that are not saved yet. */
    dirty: boolean;
};

/**
 * The Share button of the editor bar. A change is saved the moment it is chosen. The page
 * other people see is the last SAVED build, which is why unsaved changes get a warning.
 */
export function ShareDialog({ buildId, initial, dirty }: ShareDialogProps) {
    const { sharing, saving, error, change } = useSharing(buildId, initial);
    const shared = sharing.visibility !== 'private';

    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                    <Share2 />
                    Share
                </Button>
            </DialogTrigger>

            <DialogContent>
                <DialogTitle>Share this build</DialogTitle>
                <DialogDescription>
                    Choose who can see it. Changes apply at once.
                </DialogDescription>

                {dirty && (
                    <p className="rounded-md border-2 border-foreground bg-yellow p-2 text-sm font-semibold">
                        Unsaved changes are not shared until you save.
                    </p>
                )}

                <fieldset aria-busy={saving} className="space-y-2">
                    <legend className="mb-2 text-sm font-bold">
                        Who can see it
                    </legend>

                    {visibilityOptions.map((option) => (
                        <label
                            key={option.value}
                            className="flex cursor-pointer items-start gap-3 rounded-md border-2 border-foreground p-3 has-[:checked]:bg-muted has-[:checked]:shadow-hard has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/60"
                        >
                            <input
                                type="radio"
                                name="visibility"
                                value={option.value}
                                checked={sharing.visibility === option.value}
                                onChange={() =>
                                    change({ visibility: option.value })
                                }
                                className="mt-1 size-4 accent-secondary"
                            />
                            <span>
                                <span className="block font-semibold">
                                    {option.label}
                                </span>
                                <span className="block text-sm text-muted-foreground">
                                    {option.description}
                                </span>
                            </span>
                        </label>
                    ))}
                </fieldset>

                <div>
                    <label className="flex items-center gap-2 text-sm font-semibold">
                        <input
                            type="checkbox"
                            checked={sharing.allowCopy}
                            disabled={!shared}
                            aria-describedby="allow-copy-hint"
                            onChange={(event) =>
                                change({ allowCopy: event.target.checked })
                            }
                            className="size-4 accent-secondary"
                        />
                        Allow others to make their own copy
                    </label>
                    <p
                        id="allow-copy-hint"
                        className="mt-1 text-xs text-muted-foreground"
                    >
                        {shared
                            ? 'Signed-in people who can see the build can copy it into their own builds. Copies start private.'
                            : 'Choose Unlisted or Public first.'}
                    </p>
                </div>

                <InputError message={error} role="alert" />

                {shared && <ShareLink buildId={buildId} />}

                <DialogFooter>
                    <DialogClose asChild>
                        <Button variant="secondary">Done</Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

/** The address to give to somebody. It is only rendered inside the open dialog, in the browser. */
function ShareLink({ buildId }: { buildId: string }) {
    const [, copy] = useClipboard();
    const link = buildLink(window.location.origin, show(buildId).url);

    const copyLink = async () => {
        if (await copy(link)) {
            toast.success('Link copied');
        } else {
            toast.error(
                'The link could not be copied. Select it and copy it by hand.',
            );
        }
    };

    return (
        <div>
            <label htmlFor="share-link" className="text-sm font-bold">
                Link
            </label>
            <div className="mt-1 flex gap-2">
                <Input
                    id="share-link"
                    readOnly
                    value={link}
                    onFocus={(event) => event.currentTarget.select()}
                />
                <Button type="button" variant="outline" onClick={copyLink}>
                    Copy link
                </Button>
            </div>
        </div>
    );
}
