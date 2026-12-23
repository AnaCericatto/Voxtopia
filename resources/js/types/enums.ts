export const pieceKinds = ['cube', 'shape', 'decor'] as const;
export type PieceKind = (typeof pieceKinds)[number];

export const pieceVisibilities = ['private', 'public'] as const;
export type PieceVisibility = (typeof pieceVisibilities)[number];

export const buildVisibilities = ['private', 'unlisted', 'public'] as const;
export type BuildVisibility = (typeof buildVisibilities)[number];

export const buildDataErrors = [
    'data_invalid',
    'version_unsupported',
    'size_invalid',
    'palette_invalid',
    'palette_piece_unavailable',
    'too_many_blocks',
    'block_malformed',
    'block_out_of_bounds',
    'palette_index_out_of_range',
    'rotation_invalid',
    'step_out_of_range',
    'block_overlap',
] as const;
export type BuildDataError = (typeof buildDataErrors)[number];

export const buildSort = ['newest', 'liked', 'blocks'] as const;
export type BuildSort = (typeof buildSort)[number];

export const photoImportStatuses = [
    'queued',
    'processing',
    'done',
    'failed',
    'blocked',
] as const;
export type PhotoImportStatus = (typeof photoImportStatuses)[number];

export const photoImportRefusals = [
    'quota_exceeded',
    'budget_exceeded',
    'already_running',
] as const;
export type PhotoImportRefusal = (typeof photoImportRefusals)[number];
