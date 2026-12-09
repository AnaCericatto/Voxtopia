import type { ReactNode } from 'react';

/** The green message above a form ("A reset link has been sent..."). */
export function StatusMessage({ children }: { children: ReactNode }) {
    return (
        <div
            role="status"
            className="mb-4 text-center text-sm font-medium text-green-700"
        >
            {children}
        </div>
    );
}
