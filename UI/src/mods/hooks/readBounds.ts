import { ByLawItem, BOUNDS_VALUE_DISABLED } from 'mods/types';

/**
 * Reads a range constraint's stored bounds, with undefined meaning "Any". The game stores -1 for an open
 * end, and a constraint that has just been enabled arrives with default bounds of {0, 0}; that default is
 * treated as "no limit on either end" rather than as a real 0 to 0 range.
 */
export const readBounds = (item?: ByLawItem): { min?: number; max?: number } => {
    const b = item?.valueBounds1;
    if (!b) return {};
    if (b.min == 0 && b.max == 0) return {};
    const min = b.min == BOUNDS_VALUE_DISABLED ? undefined : b.min;
    let max = b.max == BOUNDS_VALUE_DISABLED ? undefined : b.max;
    // A maximum below the minimum can't be a real limit (older edits could leave one behind): read it as Any.
    if (min != undefined && max != undefined && max < min) max = undefined;
    return { min, max };
};
