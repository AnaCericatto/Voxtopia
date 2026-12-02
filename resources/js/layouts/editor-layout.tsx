import type { ReactNode } from 'react';

import { AppHeader } from '@/components/app-header';

export default function EditorLayout({ children }: { children: ReactNode }) {
    return (
        <div className="flex h-dvh w-full flex-col overflow-hidden">
            <AppHeader />
            <div className="relative min-h-0 flex-1">
                <div className="absolute inset-0">{children}</div>
            </div>
        </div>
    );
}
