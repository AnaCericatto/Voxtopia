import type { BuildTag } from './build';
import type { BuildSort } from './enums';

/** What the address asked for, as the server understood it (ExploreController). Empty text means "not set". */
export type ExploreFilters = {
    q: string;
    author: string;
    tags: string[];
    game: string;
    sort: BuildSort;
};

/** A public build as a card on the search page (BuildCardResource). Never the email of the author. */
export type BuildCard = {
    id: string;
    title: string;
    block_count: number;
    likes_count: number;
    created_at: string;
    author: { name: string; username: string } | null;
    game: { name: string; slug: string } | null;
    tags: BuildTag[];
};

/** A page of a Laravel resource collection: only the parts the search page reads. */
export type Paginated<T> = {
    data: T[];
    meta: {
        current_page: number;
        last_page: number;
        total: number;
        per_page: number;
    };
};
