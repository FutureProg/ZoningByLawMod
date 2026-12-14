import { useLocalization } from 'cs2/l10n';
import { AnyNumberField } from 'mods/atoms/AnyNumberField';
import { useByLawItem } from 'mods/hooks/useByLawItem';
import { readBounds, useHealStaleBounds } from 'mods/hooks/readBounds';
import { BOUNDS_VALUE_DISABLED, ByLawItemType } from 'mods/types';
import styles from './ParkingSection.module.scss';

const MAX_PARKING = 99;

/** Parking: a minimum and a maximum number of spaces. "Any" is 0 for the minimum and 99 for the maximum. */
export const ParkingSection = () => {
    const { translate } = useLocalization();
    const { item, setValue } = useByLawItem(ByLawItemType.Parking);

    useHealStaleBounds(item, setValue);
    const bounds = readBounds(item);
    // A stored minimum of 0 is the same as no minimum, and a maximum of 99 or more reads as "Any".
    const minValue = bounds.min == undefined || bounds.min == 0 ? null : bounds.min;
    const maxValue = bounds.max == undefined || bounds.max >= MAX_PARKING ? null : bounds.max;
    const send = (newMin: number | null, newMax: number | null) => {
        const toStored = (v: number | null) => v == null ? BOUNDS_VALUE_DISABLED : v;
        setValue([toStored(newMin), toStored(newMax)]);
    };

    return (
        <div className={styles.view}>
            <div className={styles.labelColumn}>
                <label>{translate('ZBL.ByLawItemType[Parking]', 'Parking')}</label>
                <span className={styles.caption}>{translate('ZBL.Editor.Spaces', 'spaces')}</span>
            </div>
            <div className={styles.fields}>
                <AnyNumberField width={46} value={minValue} low={0} high={MAX_PARKING} anyAt="low" onChange={v => send(v, maxValue)} />
                <span className={styles.to}>{translate('ZBL.Editor.To', 'to')}</span>
                <AnyNumberField width={46} value={maxValue} low={0} high={MAX_PARKING} anyAt="high" onChange={v => send(minValue, v)} />
            </div>
        </div>
    );
};
