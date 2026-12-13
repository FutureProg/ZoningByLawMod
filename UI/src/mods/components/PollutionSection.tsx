import { useLocalization } from 'cs2/l10n';
import { CollapsibleRow } from 'mods/atoms/CollapsibleRow';
import { ToggleIconButton } from 'mods/atoms/ToggleIconButton';
import { useByLawItem, UseByLawItem } from 'mods/hooks/useByLawItem';
import { ByLawItemType } from 'mods/types';
import styles from './PollutionSection.module.scss';

const SELECTED_COLOR = '#1e83aa';
const ROWS: { type: ByLawItemType; labelKey: string; fallback: string }[] = [
    { type: ByLawItemType.AirPollutionLevel, labelKey: 'ZBL.Editor.Air', fallback: 'Air' },
    { type: ByLawItemType.GroundPollutionLevel, labelKey: 'ZBL.Editor.Ground', fallback: 'Ground' },
    { type: ByLawItemType.NoisePollutionLevel, labelKey: 'ZBL.Editor.Noise', fallback: 'Noise' },
];

/** The selected level of a single-select pollution constraint, or undefined when it isn't set. */
const selectedLevel = (h: UseByLawItem): number | undefined => {
    if (!h.enabled) return undefined;
    const v = (h.fieldData as any)?.value;
    return Array.isArray(v) ? v[0] : v;
};

const PollutionRow = ({ label, hook }: { label: string; hook: UseByLawItem }) => {
    const { translate } = useLocalization();
    const selected = selectedLevel(hook);
    const toggle = (level: number) => {
        if (selected === level) {
            hook.disable(); // clicking the selected level again removes the limit
        } else {
            hook.setValue([level]);
        }
    };
    return (
        <div className={styles.row}>
            <label className={styles.label}>{label}</label>
            <div className={styles.levels}>
                {(hook.fieldData?.options ?? []).map(o => (
                    <ToggleIconButton
                        key={o.value}
                        fill
                        selected={selected === o.value}
                        selectedColor={SELECTED_COLOR}
                        title={translate(o.label, o.label) ?? o.label}
                        onToggle={() => toggle(o.value)}
                    >
                        <span className={styles.levelText}>{translate(o.label, o.label) ?? o.label}</span>
                    </ToggleIconButton>
                ))}
            </div>
        </div>
    );
};

/** Air, ground and noise pollution limits ("at most" a level), in one collapsed row with a summary. */
export const PollutionSection = () => {
    const { translate } = useLocalization();
    const hooks = [useByLawItem(ROWS[0].type), useByLawItem(ROWS[1].type), useByLawItem(ROWS[2].type)];

    const parts = ROWS.map((r, i) => {
        const level = selectedLevel(hooks[i]);
        if (level === undefined) return null;
        const opt = hooks[i].fieldData?.options?.find(o => o.value === level);
        const name = opt ? (translate(opt.label, opt.label) ?? opt.label) : String(level);
        return `${translate(r.labelKey, r.fallback) ?? r.fallback} ≤ ${name}`;
    }).filter(p => p != null) as string[];
    const summary = parts.length == 0 ? (translate('ZBL.Editor.NoLimits', 'No limits') ?? 'No limits') : parts.join(', ');

    return (
        <div className={styles.view}>
            <CollapsibleRow label={translate('ZBL.Editor.Pollution', 'Pollution') ?? 'Pollution'} summary={<span>{summary}</span>}>
                {ROWS.map((r, i) => (
                    <PollutionRow key={r.type} label={translate(r.labelKey, r.fallback) ?? r.fallback} hook={hooks[i]} />
                ))}
            </CollapsibleRow>
        </div>
    );
};
