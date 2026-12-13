import type { BuildVisibility, PieceKind } from './enums';

/** The build's own grid, in cells: width (x), height (y) and depth (z). */
export type BuildSize = { w: number; h: number; d: number };

/** Quarter turns. */
export type Rotation = 0 | 1 | 2 | 3;

/** One block as stored in the build data. The order of the array has no meaning. */
export type BlockTuple = [
    x: number,
    y: number,
    z: number,
    paletteIndex: number,
    rotation: number,
    step: number,
];

/** The `data` of a build, format version 1 (docs/build-format.md). */
export type BuildData = {
    version: 1;
    size: BuildSize;
    /** Piece ids. A block's paletteIndex points into this list. */
    palette: string[];
    blocks: BlockTuple[];
};

export type BuildStep = {
    title: string;
    note: string | null;
};

/** What the editor needs to know about a piece (PieceResource). */
export type PieceDescriptor = {
    id: string;
    name: string;
    kind: PieceKind;
    base_color: string;
    is_official: boolean;
    /** Only in a build's materials list: how many blocks use the piece. */
    count?: number;
};

/** The limits sent by the server (config/builds.php), so the UI never hard-codes them. */
export type BuildLimits = {
    width: number;
    height: number;
    depth: number;
    blocks: number;
    palette: number;
    steps: number;
    builds_per_user: number;
    title: number;
    step_title: number;
    step_note: number;
};

/** A game a build can be for (GameResource). */
export type Game = {
    id: string;
    name: string;
    slug: string;
};

/** A tag as it is shown on a build (TagResource). */
export type BuildTag = {
    name: string;
    slug: string;
};

/** How many tags a build can have and how long one can be (the Tag model). */
export type TagLimits = {
    count: number;
    min: number;
    max: number;
};

/** A whole build (BuildResource), for the editor and the viewer. */
export type Build = {
    id: string;
    title: string;
    visibility: BuildVisibility;
    allow_copy: boolean;
    block_count: number;
    game_id: string | null;
    game?: Pick<Game, 'name' | 'slug'> | null;
    tags?: BuildTag[];
    data: BuildData;
    steps: BuildStep[];
    created_at: string;
    updated_at: string;
};

/** The public part of the person who made a build. Never the email. */
export type BuildAuthor = {
    name: string;
    username: string;
};

export type BuildAbilities = {
    /** Only the owner edits. */
    edit: boolean;
    /** The owner always; others when the build allows copies. */
    copy: boolean;
    /** Public builds, and not your own. */
    like: boolean;
};

/** How many people liked the build, and whether you did. Asked for again on its own after a like. */
export type BuildLikes = {
    count: number;
    liked: boolean;
};

/** The build a copy was made from, when the person looking may still see it. */
export type BuildOrigin = {
    id: string;
    title: string;
    author: BuildAuthor;
};

/** A row of "My builds" (BuildSummaryResource): no data, no steps. */
export type BuildSummary = Omit<
    Build,
    'data' | 'steps' | 'allow_copy' | 'game_id'
> & {
    likes_count: number;
};

/** What the editor sends to save a build (PUT /builds/{build}). */
export type SaveBuildPayload = {
    title: string;
    data: BuildData;
    steps: BuildStep[];
};
