import { Link, router } from '@inertiajs/react';
import { Copy, CopyPlus, LogIn } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import BuildController from '@/actions/App/Http/Controllers/BuildController';
import { Button } from '@/components/ui/button';
import type { CopyAction } from '@/lib/build/copy';

type CopyButtonProps = {
    action: Exclude<CopyAction, null>;
    buildId: string;
};

/**
 * Copy (someone else's build), Duplicate (your own) or "Log in to copy" (a guest). A copy
 * is private and opens in the editor. The server checks the rules again on every request.
 */
export function CopyButton({ action, buildId }: CopyButtonProps) {
    const [busy, setBusy] = useState(false);

    if (action === 'login') {
        return (
            <Button asChild variant="outline" size="sm">
                <Link href={BuildController.startCopy.url(buildId)}>
                    <LogIn />
                    Log in to copy
                </Link>
            </Button>
        );
    }

    const copy = () => {
        setBusy(true);

        router.post(
            BuildController.copy.url(buildId),
            {},
            {
                onError: (errors) => {
                    toast.error(
                        Object.values(errors)[0] ??
                            'The copy could not be made.',
                    );
                },
                onFinish: () => setBusy(false),
            },
        );
    };

    const Icon = action === 'duplicate' ? CopyPlus : Copy;

    return (
        <Button
            variant="outline"
            size="sm"
            onClick={copy}
            disabled={busy}
            aria-busy={busy}
        >
            <Icon />
            {action === 'duplicate' ? 'Duplicate' : 'Copy'}
        </Button>
    );
}
