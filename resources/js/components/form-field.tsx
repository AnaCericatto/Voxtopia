import { cloneElement, isValidElement } from 'react';
import type { ReactElement, ReactNode } from 'react';

import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';

type FormFieldProps = {
    /** The id of the input, so the label points at it. */
    id: string;
    label: string;
    /** The server's message for this field, if any. */
    error?: string;
    /** Shown at the right of the label ("Forgot your password?"). */
    action?: ReactNode;
    /** The input itself. */
    children: ReactNode;
};

/** What an input needs so a screen reader ties the error to it. */
function errorProps(id: string, error: string | undefined) {
    return error
        ? { 'aria-invalid': true, 'aria-describedby': `${id}-error` }
        : {};
}

/** A label, an input and its error message, spaced the same on every form. */
export function FormField({
    id,
    label,
    error,
    action,
    children,
}: FormFieldProps) {
    return (
        <div className="grid gap-2">
            <div className="flex items-center">
                <Label htmlFor={id}>{label}</Label>
                {action}
            </div>
            {isValidElement(children)
                ? cloneElement(
                      children as ReactElement<Record<string, unknown>>,
                      errorProps(id, error),
                  )
                : children}
            <InputError id={`${id}-error`} message={error} />
        </div>
    );
}
