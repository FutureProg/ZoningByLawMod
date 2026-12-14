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

/**
 * Room left on a lot once the MINIMUM setbacks are taken off, and whether that is too little for a building. Only
 * the minimums (the required distances) shrink the buildable area: a maximum is just an upper limit, so a large
 * maximum never leaves a lot without room. An Any minimum is 0.
 */
export const roomLeft = (lot: Lot, sb: Setbacks, minBuilding = MIN_BUILDING_M) => {
    const w = lot.w - sb.left[0] - sb.right[0];
    const h = lot.d - sb.rear[0] - sb.front[0];
    return { w, h, badX: w < minBuilding, badY: h < minBuilding };
};
