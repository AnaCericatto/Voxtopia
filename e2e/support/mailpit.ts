import { expect } from '@playwright/test';

import { MAILPIT_URL } from '../env';

type MessageSummary = { ID: string };
type Message = { Text: string; HTML: string };

/** Waits for an email to this address and returns its text. Mailpit is the fake inbox. */
export async function waitForEmail(to: string): Promise<string> {
    let id: string | undefined;

    await expect
        .poll(
            async () => {
                const response = await fetch(
                    `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`,
                );
                const data = (await response.json()) as {
                    messages?: MessageSummary[];
                };

                id = data.messages?.[0]?.ID;

                return id !== undefined;
            },
            {
                message: `an email to ${to} should arrive in Mailpit`,
                timeout: 15_000,
            },
        )
        .toBe(true);

    const response = await fetch(`${MAILPIT_URL}/api/v1/message/${id}`);
    const message = (await response.json()) as Message;

    return message.Text !== '' ? message.Text : message.HTML;
}

/** The "verify your email" link inside the email text. */
export function verificationLink(emailText: string): string {
    const match = emailText.match(
        /https?:\/\/[^\s<>"'\])]*\/email\/verify\/[^\s<>"'\])]+/,
    );

    if (match === null) {
        throw new Error(`No verification link in the email:\n${emailText}`);
    }

    // HTML emails write & as &amp;.
    return match[0].replaceAll('&amp;', '&');
}
