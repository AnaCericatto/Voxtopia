import { Head, Link } from '@inertiajs/react';

import { Button } from '@/components/ui/button';

type ErrorPageProps = {
    status: number;
};

type ErrorMessage = { title: string; text: string };

/** Shown for a 500 and for any status that has no message of its own. */
const serverError: ErrorMessage = {
    title: 'Something went wrong',
    text: 'It is our fault, not yours. Try again in a moment.',
};

const messages: Record<number, ErrorMessage> = {
    403: {
        title: 'You cannot open this',
        text: 'You do not have permission to see this page.',
    },
    404: {
        title: 'Page not found',
        text: 'This page does not exist, or it is not yours to see.',
    },
    429: {
        title: 'Slow down',
        text: 'Too many requests in a short time. Wait a minute and try again.',
    },
    503: {
        title: 'Back soon',
        text: 'Voxtopia is being updated. Try again in a minute.',
    },
};

/**
 * The page for errors (see bootstrap/app.php). It has no layout and does not read the
 * signed-in user, because errors also happen on addresses that never reach the layout's
 * data, like a mistyped address.
 */
export default function ErrorPage({ status }: ErrorPageProps) {
    const message = messages[status] ?? serverError;

    return (
        <div className="flex min-h-svh items-center justify-center bg-background p-6">
            <Head title={message.title} />
            <div className="flex max-w-md flex-col items-start gap-4 rounded-md border-2 border-foreground bg-card p-8 shadow-hard">
                <p className="text-6xl font-bold">{status}</p>
                <h1 className="text-2xl font-bold">{message.title}</h1>
                <p className="text-muted-foreground">{message.text}</p>
                <Button asChild>
                    <Link href="/">Go to the start page</Link>
                </Button>
            </div>
        </div>
    );
}
