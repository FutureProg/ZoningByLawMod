import { ReactNode } from 'react';
import { useLocalization } from 'cs2/l10n';
import { ToggleIconButton } from 'mods/atoms/ToggleIconButton';
import { OperatorButton } from 'mods/atoms/OperatorButton';
import { useMultiSelectItem } from 'mods/hooks/toggleRowHelpers';
import { ByLawItemType, ByLawPropertyOperator } from 'mods/types';
import styles from './ToggleRowSection.module.scss';

type Props = {
    itemType: ByLawItemType;
    /** Locale key for the row label. */
    labelKey: string;
    /** Option values in display order; options not listed are placed last. */
    order: number[];
    /** Operator cycle order, filtered to what the field allows (not the game's order). */
    operatorOrder: ByLawPropertyOperator[];
    selectedColor: (value: number) => string | undefined;
    renderIcon: (value: number, selected: boolean) => ReactNode;
    /** Locale key and English fallback for the disabled operator button's hint. */
    disabledKey: string;
    disabledFallback: string;
};

/**
 * A "label on the left, multi-select toggles + operator button flush right" row for a by-law constraint
 * whose value is a set of option values (land use, density).
 */
export const ToggleRowSection = ({ itemType, labelKey, order, operatorOrder, selectedColor, renderIcon, disabledKey, disabledFallback }: Props) => {
    const { translate } = useLocalization();
    const { enabled, selected, options, operators, operator, toggle, setOperator } = useMultiSelectItem(itemType, operatorOrder, order);

    return (
        <div className={styles.view}>
            <label className={styles.label}>{translate(labelKey)}</label>
            <div className={styles.row}>
                {options.map(o => (
                    <ToggleIconButton
                        key={o.value}
                        selected={selected.includes(o.value)}
                        selectedColor={selectedColor(o.value)}
                        tooltip={translate(o.label, o.label) ?? o.label}
                        onToggle={() => toggle(o.value)}
                    >
                        {renderIcon(o.value, selected.includes(o.value))}
                    </ToggleIconButton>
                ))}
                {operators.length > 1 ? (
                    <>
                        <div className={styles.divider} />
                        <OperatorButton
                            operator={operator}
                            operators={operators}
                            disabled={!enabled}
                            disabledTitle={translate(disabledKey, disabledFallback) ?? undefined}
                            onChange={(op: ByLawPropertyOperator) => setOperator(op)}
                        />
                    </>
                ) : null}
            </div>
        </div>
    );
};
