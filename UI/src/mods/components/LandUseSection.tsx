import { useLocalization } from 'cs2/l10n';
import { ToggleIconButton } from 'mods/atoms/ToggleIconButton';
import { OperatorButton } from 'mods/atoms/OperatorButton';
import { useByLawItem } from 'mods/hooks/useByLawItem';
import { ByLawItemType, ByLawPropertyOperator, ByLawZoneType } from 'mods/types';
import styles from './LandUseSection.module.scss';

// Selected colours per land use; unselected buttons share the ToggleIconButton default.
const COLORS: Record<number, string> = {
    [ByLawZoneType.Residential]: '#7CC576',
    [ByLawZoneType.Commercial]: '#6FA8DC',
    [ByLawZoneType.Office]: '#A58BD6',
    [ByLawZoneType.Industrial]: '#E3C65A',
};
const ORDER = [ByLawZoneType.Residential, ByLawZoneType.Commercial, ByLawZoneType.Office, ByLawZoneType.Industrial];

export const LandUseSection = () => {
    const { translate } = useLocalization();
    const { enabled, item, fieldData, setValue, setOperator, disable } = useByLawItem(ByLawItemType.LandUse);

    const raw = (fieldData as any)?.value;
    const selected: number[] = !enabled ? [] : Array.isArray(raw) ? raw : raw != null ? [raw] : [];
    const options = [...(fieldData?.options ?? [])]
        .sort((a, b) => ORDER.indexOf(a.value) - ORDER.indexOf(b.value));
    const operators = (fieldData?.operatorOptions ?? []).map(o => o.value);

    const toggle = (value: number) => {
        const next = selected.includes(value) ? selected.filter(v => v != value) : [...selected, value];
        if (next.length == 0) {
            disable();
        } else {
            setValue(next);
        }
    };

    return (
        <div className={styles.view}>
            <label className={styles.label}>{translate('ZBL.ByLawItemType[LandUse]')}</label>
            <div className={styles.row}>
                {options.map(o => (
                    <ToggleIconButton
                        key={o.value}
                        fill
                        selected={selected.includes(o.value)}
                        selectedColor={COLORS[o.value]}
                        src={o.image}
                        title={translate(o.label, o.label) ?? o.label}
                        onToggle={() => toggle(o.value)}
                    />
                ))}
                {operators.length > 1 && enabled ? (
                    <>
                        <div className={styles.divider} />
                        <OperatorButton
                            operator={item?.propertyOperator ?? fieldData!.selectedOperator}
                            operators={operators}
                            onChange={(op: ByLawPropertyOperator) => setOperator(op)}
                        />
                    </>
                ) : null}
            </div>
        </div>
    );
};
