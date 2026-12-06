import type { Need } from '@/lib/build/materials';

type MaterialsListProps = {
    title: string;
    items: Need[];
};

/** Pieces with how many blocks of each: a colour swatch, the name and the count. */
export function MaterialsList({ title, items }: MaterialsListProps) {
    const total = items.reduce((sum, item) => sum + item.count, 0);

    return (
        <section>
            <div className="mb-2 flex items-baseline justify-between">
                <h3 className="text-xs font-bold tracking-wide uppercase">
                    {title}
                </h3>
                <span className="text-xs text-muted-foreground">
                    {total.toLocaleString('en-US')}{' '}
                    {total === 1 ? 'block' : 'blocks'}
                </span>
            </div>

            {items.length === 0 ? (
                <p className="text-sm text-muted-foreground">No blocks.</p>
            ) : (
                <ul className="flex flex-col gap-1">
                    {items.map(({ piece, count }) => (
                        <li
                            key={piece.id}
                            className="flex items-center gap-2 text-sm"
                        >
                            <span
                                aria-hidden="true"
                                className="size-4 shrink-0 rounded-sm border-2 border-foreground"
                                style={{ backgroundColor: piece.base_color }}
                            />
                            <span className="min-w-0 flex-1 truncate">
                                {piece.name}
                            </span>
                            <span className="shrink-0 font-semibold tabular-nums">
                                {count.toLocaleString('en-US')}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
