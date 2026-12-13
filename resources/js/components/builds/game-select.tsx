import type { ChangeEvent } from 'react';
import type { Game } from '@/types';

type GameSelectProps = {
    id: string;
    games: Game[];
    /** Makes it controlled (the editor). Leave it out to let the form hold the choice (New build). */
    value?: string | null;
    onChange?: (gameId: string | null) => void;
    disabled?: boolean;
};

/**
 * Which game a build is for. The first choice is always "General (any game)", which is sent as
 * an empty value: the server reads that as no game.
 */
export function GameSelect({
    id,
    games,
    value,
    onChange,
    disabled,
}: GameSelectProps) {
    const controlled = onChange !== undefined;

    const change = (event: ChangeEvent<HTMLSelectElement>) =>
        onChange?.(event.target.value === '' ? null : event.target.value);

    return (
        <select
            id={id}
            name="game_id"
            disabled={disabled}
            {...(controlled
                ? { value: value ?? '', onChange: change }
                : { defaultValue: '' })}
            className="h-10 w-full rounded-md border-2 border-foreground bg-card px-2 disabled:opacity-50"
        >
            <option value="">General (any game)</option>
            {games.map((game) => (
                <option key={game.id} value={game.id}>
                    {game.name}
                </option>
            ))}
        </select>
    );
}
