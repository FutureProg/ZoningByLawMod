import { useEffect } from 'react';
import { ByLawItem, BOUNDS_VALUE_DISABLED } from 'mods/types';
import { openIfNegative } from './boundValues';

/**
 * Reads a range constraint's stored bounds, with undefined meaning "Any". The only open-end sentinel is -1
 * (BOUNDS_VALUE_DISABLED); a stored 0 is a real value. A maximum of 0 is therefore a valid "at most 0" (for
 * example no parking at all), and the UI never relies on the game's {0, 0} default for a just-enabled item,
 * because enabling always sends explicit bounds straight away (see useByLawItem.setValue).
 */
export const readBounds = (item?: ByLawItem): { min?: number; max?: number } => {
    const b = item?.valueBounds1;
    if (!b) return {};
    // Any negative end is open: -1 is the sentinel, and older editors saved -8 for a disabled cell measurement.
    const min = openIfNegative(b.min);
    let max = openIfNegative(b.max);
    // A maximum below the minimum can't match anything (older edits could leave one behind): read it as Any.
    if (min != undefined && max != undefined && max < min) max = undefined;
    return { min, max };
};

export type StaleBoundsOptions = {
    /**
     * For constraints where a maximum of 0 is never a value the editor can produce (lot width and depth are
     * limited to 1 to 6 cells, so 0 is only ever the game's {0, 0} default or an old leftover): treat it as stale.
     * Leave this off where 0 is meaningful, as for parking and setbacks.
     */
    zeroMaxIsStale?: boolean;
};

/**
 * True for stored bounds that can never match any building: a maximum below a positive minimum (for example
 * [2, 0]), which older edits left behind for "Any". A deliberate maximum of 0 is NOT stale unless the caller
 * says so with zeroMaxIsStale; the game's {0, 0} default can't be told apart from "exactly 0" and is left alone.
 */
export const hasStaleBounds = (item?: ByLawItem, options?: StaleBoundsOptions): boolean => {
    const b = item?.valueBounds1;
    if (!b) return false;
    if (options?.zeroMaxIsStale && b.max == 0) return true;
    return b.min > 0 && b.max >= 0 && b.max < b.min;
};

/** Rewrites stale stored bounds as the equivalent real ones (minimum kept, maximum open) so the count is right. */
export const useHealStaleBounds = (item: ByLawItem | undefined, setValue: (values: number[]) => void, options?: StaleBoundsOptions) => {
    const stale = hasStaleBounds(item, options);
    const min = item?.valueBounds1?.min;
    useEffect(() => {
        if (!stale) return;
        setValue([min != undefined && min > 0 ? min : BOUNDS_VALUE_DISABLED, BOUNDS_VALUE_DISABLED]);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [stale, min, item]);
};
