import { ByLawItem, BOUNDS_VALUE_DISABLED } from 'mods/types';

/**
 * Reads a range constraint's stored bounds, with undefined meaning "Any". The only open-end sentinel is -1
 * (BOUNDS_VALUE_DISABLED); a stored 0 is a real value, so a maximum of 0 is a valid "at most 0" (for example no
 * parking at all). The UI never relies on the game's {0, 0} default for a just-enabled item, because enabling
 * always sends explicit bounds straight away.
 */
export const readBounds = (item?: ByLawItem): { min?: number; max?: number } => {
    const b = item?.valueBounds1;
    if (!b) return {};
    const min = b.min == BOUNDS_VALUE_DISABLED ? undefined : b.min;
    let max = b.max == BOUNDS_VALUE_DISABLED ? undefined : b.max;
    // A maximum below the minimum can't match anything: read it as Any.
    if (min != undefined && max != undefined && max < min) max = undefined;
    return { min, max };
};
