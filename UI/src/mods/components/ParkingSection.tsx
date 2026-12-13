import { useLocalization } from 'cs2/l10n';
import { AnyNumberField } from 'mods/atoms/AnyNumberField';
import { useByLawItem } from 'mods/hooks/useByLawItem';
import { BOUNDS_VALUE_DISABLED, ByLawItemType } from 'mods/types';
import styles from './ParkingSection.module.scss';

const MAX_PARKING = 99;

/** Parking: a minimum and a maximum number of spaces. "Any" is 0 for the minimum and 99 for the maximum. */
export const ParkingSection = () => {
    const { translate } = useLocalization();
    const { item, setValue } = useByLawItem(ByLawItemType.Parking);

    const min = item?.valueBounds1.min ?? BOUNDS_VALUE_DISABLED;
    const max = item?.valueBounds1.max ?? BOUNDS_VALUE_DISABLED;
    // A stored minimum of 0 is the same as no minimum, and a stored maximum of 99 or more reads as "Any".
    const send = (newMin: number | null, newMax: number | null) => {
        const toStored = (v: number | null) => v == null ? BOUNDS_VALUE_DISABLED : v;
        setValue([toStored(newMin), toStored(newMax)]);
    };
    const minValue = min == BOUNDS_VALUE_DISABLED ? null : min;
    const maxValue = max == BOUNDS_VALUE_DISABLED || max >= MAX_PARKING ? null : max;

    return (
        <div className={styles.view}>
            <label className={styles.label}>{translate('ZBL.ByLawItemType[Parking]', 'Parking')}</label>
            <div className={styles.fields}>
                <AnyNumberField
                    caption={translate('ZBL.Editor.Min', 'Min') ?? 'Min'}
                    value={minValue == 0 ? null : minValue}
                    low={0} high={MAX_PARKING} anyAt="low"
                    onChange={v => send(v, maxValue)}
                />
                <AnyNumberField
                    caption={translate('ZBL.Editor.Max', 'Max') ?? 'Max'}
                    value={maxValue}
                    low={0} high={MAX_PARKING} anyAt="high"
                    onChange={v => send(minValue == 0 ? null : minValue, v)}
                />
            </div>
        </div>
    );
};
