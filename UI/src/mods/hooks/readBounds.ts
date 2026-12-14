import { useEffect } from 'react';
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

/**
 * True for stored bounds the game would evaluate as an impossible or meaningless limit: a maximum of 0 (the
 * default {0, 0} of a just-enabled item, or what older edits left behind for "Any") or a maximum below the
 * minimum. The game treats a maximum >= 0 as a real limit, so such an item matches no building at all.
 */
export const hasStaleBounds = (item?: ByLawItem): boolean => {
    const b = item?.valueBounds1;
    if (!b) return false;
    if (b.max == 0) return true;
    return b.min > 0 && b.max >= 0 && b.max < b.min;
};

/** Rewrites stale stored bounds as the equivalent real ones (minimum kept, maximum open) so the count is right. */
export const useHealStaleBounds = (item: ByLawItem | undefined, setValue: (values: number[]) => void) => {
    const stale = hasStaleBounds(item);
    const min = item?.valueBounds1?.min;
    useEffect(() => {
        if (!stale) return;
        setValue([min != undefined && min > 0 ? min : BOUNDS_VALUE_DISABLED, BOUNDS_VALUE_DISABLED]);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [stale, min, item]);
};
