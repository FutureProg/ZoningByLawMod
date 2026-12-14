/** Pure maths for the Height tab (no imports, so the check script can run it directly). */

/** The most height the slider reaches; a maximum here means "Any". */
export const MAX_HEIGHT_M = 830;
/** One storey is about this many metres. */
export const STOREY_M = 3;

/**
 * The bent slider: heights 0, 30, 150 and 830 m sit at these positions (0 to 1) along the track, with a straight line
 * between each pair, so the low end that matters most gets most of the room. Changing the bend is one edit here.
 */
export const BEND_METRES = [0, 30, 150, MAX_HEIGHT_M];
export const BEND_POSITIONS = [0, 0.5, 0.75, 1];

/** Height in metres to a position from 0 to 1 along the track. */
export const heightToPos = (m: number): number => {
    if (m <= 0) return 0;
    if (m >= MAX_HEIGHT_M) return 1;
    for (let i = 0; i < BEND_METRES.length - 1; i++) {
        if (m <= BEND_METRES[i + 1]) {
            return BEND_POSITIONS[i] + (m - BEND_METRES[i]) / (BEND_METRES[i + 1] - BEND_METRES[i]) * (BEND_POSITIONS[i + 1] - BEND_POSITIONS[i]);
        }
    }
    return 1;
};

/** A position from 0 to 1 along the track back to metres (not snapped). */
export const posToHeight = (u: number): number => {
    if (u <= 0) return 0;
    if (u >= 1) return MAX_HEIGHT_M;
    for (let i = 0; i < BEND_POSITIONS.length - 1; i++) {
        if (u <= BEND_POSITIONS[i + 1]) {
            return BEND_METRES[i] + (u - BEND_POSITIONS[i]) / (BEND_POSITIONS[i + 1] - BEND_POSITIONS[i]) * (BEND_METRES[i + 1] - BEND_METRES[i]);
        }
    }
    return MAX_HEIGHT_M;
};

/** Snaps to whole metres below 30 m, 5 m up to 150 m, and 10 m above. */
export const snapHeight = (m: number): number => {
    const v = Math.max(0, Math.min(MAX_HEIGHT_M, m));
    if (v < 30) return Math.round(v);
    if (v < 150) return Math.round(v / 5) * 5;
    return Math.min(MAX_HEIGHT_M, Math.round(v / 10) * 10);
};

/** The step an arrow key or the wheel takes from a height, going up (dir > 0) or down. */
export const stepHeight = (v: number, dir: number): number => {
    if (dir > 0) return v < 30 ? 1 : v < 150 ? 5 : 10;
    return v <= 30 ? 1 : v <= 150 ? 5 : 10;
};

export type HeightRange = [number, number]; // metres; min 0 and max MAX_HEIGHT_M are Any

/** Sets one end (clamped to 0 to 830 and rounded), pulling the other end along so min <= max. */
export const withHeight = (range: HeightRange, idx: 0 | 1, value: number): HeightRange => {
    const out: HeightRange = [range[0], range[1]];
    out[idx] = Math.max(0, Math.min(MAX_HEIGHT_M, Math.round(value)));
    if (idx == 0 && out[0] > out[1]) out[1] = out[0];
    if (idx == 1 && out[1] < out[0]) out[0] = out[1];
    return out;
};

/** Storeys for a height (at least 1). */
export const storeys = (m: number): number => Math.max(1, Math.round(m / STOREY_M));
