import type { ReactNode } from 'react';

/** For pages that must work without the app's data (the signed-in user), like the error page. */
export default function BareLayout({ children }: { children: ReactNode }) {
    return <>{children}</>;
}
