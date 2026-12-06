/** The part of a keyboard event the shortcuts look at. */
export type KeyInput = {
    key: string;
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
    altKey: boolean;
};

/** Ctrl (Windows, Linux) or Cmd (Mac) is held, so the key is a command and not typing. */
export function hasCommandKey(input: KeyInput): boolean {
    return input.ctrlKey || input.metaKey;
}
