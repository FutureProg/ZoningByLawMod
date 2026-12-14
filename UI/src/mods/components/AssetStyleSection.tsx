import { Scrollable } from 'cs2/ui';
import { useLocalization } from 'cs2/l10n';
import { CollapsibleRow } from 'mods/atoms/CollapsibleRow';
import { ToggleIconButton } from 'mods/atoms/ToggleIconButton';
import { OperatorButton } from 'mods/atoms/OperatorButton';
import { useMultiSelectItem } from 'mods/hooks/toggleRowHelpers';
import { ByLawItemType, ByLawPropertyOperator } from 'mods/types';
import styles from './AssetStyleSection.module.scss';

const SELECTED_COLOR = '#1e83aa';
const MAX_SUMMARY_ICONS = 4;
const OPERATOR_ORDER = [ByLawPropertyOperator.AtLeastOne, ByLawPropertyOperator.IsNot];

const firstLetter = (label: string, translate: (id: string, fallback?: string | null) => string | null) =>
    (translate(label, label) ?? label).replace(/^[^A-Za-z0-9]+/, '').charAt(0).toUpperCase();

/** Asset Style (asset packs and themes): a collapsed row that opens into a wrapping grid of icon toggles. */
export const AssetStyleSection = () => {
    const { translate } = useLocalization();
    const { enabled, selected, options, operators, operator, toggle, setOperator } =
        useMultiSelectItem(ItemType, OPERATOR_ORDER);

    const selectedOptions = options.filter(o => selected.includes(o.value));
    const summary = selectedOptions.length == 0
        ? <span>{translate('ZBL.Editor.AnyStyle', 'Any style')}</span>
        : (
            <span className={styles.summary}>
                {selectedOptions.slice(0, MAX_SUMMARY_ICONS).map(o => (
                    <span key={o.value} className={styles.summaryIcon}>
                        {o.image ? <img src={o.image} /> : <span>{firstLetter(o.label, translate)}</span>}
                    </span>
                ))}
                {selectedOptions.length > MAX_SUMMARY_ICONS
                    ? <span className={styles.more}>+{selectedOptions.length - MAX_SUMMARY_ICONS}</span>
                    : null}
            </span>
        );

    return (
        <div className={styles.view}>
            <CollapsibleRow label={translate('ZBL.ByLawItemType[AssetStyle]') ?? 'Asset Style'} summary={summary}>
                <Scrollable className={styles.gridScroll} vertical trackVisibility="always">
                    <div className={styles.grid}>
                        {options.map(o => (
                            <ToggleIconButton
                                key={o.value}
                                selected={selected.includes(o.value)}
                                selectedColor={SELECTED_COLOR}
                                src={o.image || undefined}
                                title={translate(o.label, o.label) ?? o.label}
                                onToggle={() => toggle(o.value)}
                            >
                                {o.image ? null : <span>{firstLetter(o.label, translate)}</span>}
                            </ToggleIconButton>
                        ))}
                        {operators.length > 1 ? (
                            <>
                                <div className={styles.divider} />
                                <OperatorButton
                                    operator={operator}
                                    operators={operators}
                                    disabled={!enabled}
                                    disabledTitle={translate('ZBL.Editor.SelectStyleFirst', 'Select a style first') ?? undefined}
                                    onChange={(op: ByLawPropertyOperator) => setOperator(op)}
                                />
                            </>
                        ) : null}
                    </div>
                </Scrollable>
            </CollapsibleRow>
        </div>
    );
};

const ItemType = ByLawItemType.AssetStyle;
