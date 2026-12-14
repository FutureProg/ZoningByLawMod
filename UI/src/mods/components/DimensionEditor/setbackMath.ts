/** Pure setback maths, kept free of React so it can be checked on its own. All values are whole metres. */

/** The least building footprint, in metres, that the maximum setbacks must leave in each direction. */
export const MIN_BUILDING_M = 4;
/** Stand-in for "no maximum" (an open end), larger than any lot. */
export const ANY_MAX = 999;

export type Side = 'rear' | 'front' | 'left' | 'right';
/** [minimum, maximum]; a minimum of 0 and a maximum of ANY_MAX both mean "Any". */
export type SetbackRange = [number, number];
export type Setbacks = Record<Side, SetbackRange>;
export type Lot = { w: number; d: number };

/**
 * Sets one end of one side, capped at the lot size, and pushes the other end along so that min never
 * exceeds max. A maximum at or above the cap is "Any"; a minimum above the cap is held at the cap.
 */
export const withSetback = (sb: Setbacks, side: Side, idx: 0 | 1, value: number, cap: number): Setbacks => {
    const range: SetbackRange = [sb[side][0], sb[side][1]];
    let v = Math.max(0, Math.round(value));
    if (idx == 1 && v >= cap) v = ANY_MAX;
    if (idx == 0 && v > cap) v = cap;
    range[idx] = v;
    if (idx == 0 && range[0] > range[1]) range[1] = range[0];
    if (idx == 1 && range[1] < range[0]) range[0] = range[1];
    return { ...sb, [side]: range };
};

/** How much building footprint the MAX setbacks leave on a lot, and whether that is too little. */
export const roomLeft = (lot: Lot, sb: Setbacks, minBuilding = MIN_BUILDING_M) => {
    const unsetX = sb.left[1] >= ANY_MAX || sb.right[1] >= ANY_MAX;
    const unsetY = sb.rear[1] >= ANY_MAX || sb.front[1] >= ANY_MAX;
    const w = lot.w - sb.left[1] - sb.right[1];
    const h = lot.d - sb.rear[1] - sb.front[1];
    // An open maximum can't be judged, so it never raises the warning.
    return { w, h, badX: !unsetX && w < minBuilding, badY: !unsetY && h < minBuilding, unsetX, unsetY };
};
