const NON_TEXT_INPUTS = ['range', 'checkbox', 'radio', 'button'];

/** True when the key press is going into a text field, so shortcuts must stay out of it. */
export function isTypingTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) {
        return false;
    }

    if (target instanceof HTMLInputElement) {
        return !NON_TEXT_INPUTS.includes(target.type);
    }

    return (
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target.isContentEditable
    );
}

export function isInsideDialog(target: EventTarget | null): boolean {
    return (
        target instanceof Element && target.closest('[role="dialog"]') !== null
    );
}
