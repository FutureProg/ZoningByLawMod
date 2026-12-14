import { useEffect, useState } from 'react';
import { useLocalization } from 'cs2/l10n';
import { AnyNumberField } from 'mods/atoms/AnyNumberField';
import { useByLawItem, useByLawScope } from 'mods/hooks/useByLawItem';
import { readBounds, useHealStaleBounds } from 'mods/hooks/readBounds';
import { BOUNDS_VALUE_DISABLED, ByLawItemType } from 'mods/types';
import styles from './ParkingSection.module.scss';

const MAX_PARKING = 99;

type Range = { min: number | null; max: number | null };

/** Parking: a minimum and a maximum number of spaces. "Any" is 0 for the minimum and 99 for the maximum. */
export const ParkingSection = () => {
    const { translate } = useLocalization();
    const { item, setValue } = useByLawItem(ByLawItemType.Parking);
    const scope = useByLawScope();
    // Repairs an impossible stored pair such as [2, 0]; a deliberate maximum of 0 is left alone.
    useHealStaleBounds(item, setValue);

    const bounds = readBounds(item);
    // A stored minimum of 0 is the same as no minimum, and a maximum of 99 or more reads as "Any".
    const bound: Range = {
        min: bounds.min == undefined || bounds.min == 0 ? null : bounds.min,
        max: bounds.max == undefined || bounds.max >= MAX_PARKING ? null : bounds.max,
    };
    // The latest range sent but not yet seen coming back from the game. Both fields build on it, so two quick edits
    // (a minimum then a maximum) can't overwrite each other with the older bound.
    const [pending, setPending] = useState<{ scope: string; range: Range } | undefined>(undefined);
    useEffect(() => { setPending(undefined); }, [scope]);
    useEffect(() => {
        if (pending && pending.range.min == bound.min && pending.range.max == bound.max) setPending(undefined);
    }, [bound.min, bound.max]);
    const current: Range = pending && pending.scope == scope ? pending.range : bound;

    const send = (edited: 'min' | 'max', value: number | null) => {
        const next: Range = { ...current, [edited]: value };
        // Keep min <= max by pulling the other end along.
        if (next.min != null && next.max != null && next.min > next.max) {
            if (edited == 'min') next.max = next.min; else next.min = next.max;
        }
        setPending({ scope, range: next });
        const toStored = (v: number | null) => v == null ? BOUNDS_VALUE_DISABLED : v;
        setValue([toStored(next.min), toStored(next.max)]);
    };

    return (
        <div className={styles.view}>
            <div className={styles.labelColumn}>
                <label>{translate('ZBL.ByLawItemType[Parking]', 'Parking')}</label>
                <span className={styles.caption}>{translate('ZBL.Editor.Spaces', 'spaces')}</span>
            </div>
            <div className={styles.fields}>
                <AnyNumberField
                    width={46} value={current.min} low={0} high={MAX_PARKING} anyAt="low" tip
                    ariaLabel={translate('ZBL.Editor.ParkingMin', 'Parking minimum') ?? 'Parking minimum'}
                    onChange={v => send('min', v)}
                />
                <span className={styles.to}>{translate('ZBL.Editor.To', 'to')}</span>
                <AnyNumberField
                    width={46} value={current.max} low={0} high={MAX_PARKING} anyAt="high"
                    ariaLabel={translate('ZBL.Editor.ParkingMax', 'Parking maximum') ?? 'Parking maximum'}
                    onChange={v => send('max', v)}
                />
            </div>
        </div>
    );
};
