/** The floor grid as line segment endpoints (x1, y, z1, x2, y, z2 for each line). */
export function gridLines(width: number, depth: number): number[] {
    const points: number[] = [];

    for (let x = 0; x <= width; x++) {
        points.push(x, 0, 0, x, 0, depth);
    }

    for (let z = 0; z <= depth; z++) {
        points.push(0, 0, z, width, 0, z);
    }

    return points;
}
