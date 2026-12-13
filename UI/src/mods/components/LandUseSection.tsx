import { useLocalization } from 'cs2/l10n';
import { ToggleIconButton } from 'mods/atoms/ToggleIconButton';
import { OperatorButton } from 'mods/atoms/OperatorButton';
import { useByLawItem } from 'mods/hooks/useByLawItem';
import { orderOperators, usePendingSelection } from 'mods/hooks/toggleRowHelpers';
import { ByLawItemType, ByLawPropertyOperator, ByLawZoneType } from 'mods/types';
import styles from './LandUseSection.module.scss';

// Selected colours per land use; unselected buttons share the ToggleIconButton default.
const COLORS: Record<number, string> = {
    [ByLawZoneType.Residential]: '#7CC576',
    [ByLawZoneType.Commercial]: '#6FA8DC',
    [ByLawZoneType.Office]: '#A58BD6',
    [ByLawZoneType.Industrial]: '#E3C65A',
};
// Stroke-only 24x24 icons per land use.
const ICON_PATHS: Record<number, string> = {
    [ByLawZoneType.Residential]: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6',
    [ByLawZoneType.Commercial]: 'M5 9h14l-1 11H6L5 9zM9 9V7a3 3 0 016 0v2',
    [ByLawZoneType.Office]: 'M6 21V4h12v17M3 21h18M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-4h4v4',
    [ByLawZoneType.Industrial]: 'M3 21V10l6 4v-4l6 4V5h4v16H3z',
};
const LandUseIcon = ({ value, selected }: { value: number; selected: boolean }) => (
    <svg viewBox="0 0 24 24" className={styles.icon} fill="none" stroke={selected ? '#14202b' : '#F0FBFF'}
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={ICON_PATHS[value] ?? ''} />
    </svg>
);
// Operator cycle order: intended preference, not the order the game lists them in.
const OPERATOR_ORDER = [ByLawPropertyOperator.AtLeastOne, ByLawPropertyOperator.OnlyOneOf, ByLawPropertyOperator.IsNot, ByLawPropertyOperator.Is];
const ORDER = [ByLawZoneType.Residential, ByLawZoneType.Commercial, ByLawZoneType.Office, ByLawZoneType.Industrial];

export const LandUseSection = () => {
    const { translate } = useLocalization();
    const { enabled, item, fieldData, setValue, setOperator, disable } = useByLawItem(ByLawItemType.LandUse);

    const raw = (fieldData as any)?.value;
    const bound: number[] = !enabled ? [] : Array.isArray(raw) ? raw : raw != null ? [raw] : [];
    const { selection: selected, apply } = usePendingSelection(bound);
    const options = [...(fieldData?.options ?? [])]
        .sort((a, b) => ORDER.indexOf(a.value) - ORDER.indexOf(b.value));
    const operators = orderOperators((fieldData?.operatorOptions ?? []).map(o => o.value), OPERATOR_ORDER);

    const toggle = (value: number) => {
        const next = selected.includes(value) ? selected.filter(v => v != value) : [...selected, value];
        apply(next);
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
                        selected={selected.includes(o.value)}
                        selectedColor={COLORS[o.value]}
                        title={translate(o.label, o.label) ?? o.label}
                        onToggle={() => toggle(o.value)}
                    >
                        <LandUseIcon value={o.value} selected={selected.includes(o.value)} />
                    </ToggleIconButton>
                ))}
                {operators.length > 1 ? (
                    <>
                        <div className={styles.divider} />
                        <OperatorButton
                            operator={(enabled ? item?.propertyOperator : undefined) ?? fieldData?.selectedOperator ?? operators[0]}
                            operators={operators}
                            disabled={!enabled}
                            disabledTitle={translate('ZBL.Editor.SelectLandUseFirst', 'Select a land use first') ?? undefined}
                            onChange={(op: ByLawPropertyOperator) => setOperator(op)}
                        />
                    </>
                ) : null}
            </div>
        </div>
    );
};
