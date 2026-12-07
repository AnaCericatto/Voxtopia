/** What the mouse does to the build. */
export type Tool =
    | 'place'
    | 'remove'
    | 'replace'
    | 'rotate'
    | 'pick'
    | 'assign';

/**
 * Whether the tool works on a whole brush box and not on a single cell. Such a tool does
 * not need a block under the mouse, so its cursor can sit on an empty cell.
 */
export function usesBrush(tool: Tool): boolean {
    return (
        tool === 'place' ||
        tool === 'remove' ||
        tool === 'replace' ||
        tool === 'assign'
    );
}
