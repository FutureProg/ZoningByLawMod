import { useEffect, useState } from 'react';
import { useLocalization } from 'cs2/l10n';
import { CollapsibleRow } from 'mods/atoms/CollapsibleRow';
import { ToggleIconButton } from 'mods/atoms/ToggleIconButton';
import { useByLawItem, useByLawScope, UseByLawItem } from 'mods/hooks/useByLawItem';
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

/** A level sent but not yet seen coming back from the game: a level, or null for "limit removed". */
type Pending = { scope: string; level: number | null };

/** The level to show and toggle against: the pending one until the game acknowledges it, else the bound one. */
const usePendingLevel = (hook: UseByLawItem) => {
    const scope = useByLawScope();
    const bound = selectedLevel(hook);
    const [pending, setPending] = useState<Pending | undefined>(undefined);
    useEffect(() => { setPending(undefined); }, [scope]);
    useEffect(() => {
        if (pending && (pending.level ?? undefined) === bound) setPending(undefined);
    }, [bound]);
    const level = pending && pending.scope == scope ? (pending.level ?? undefined) : bound;
    const toggle = (clicked: number) => {
        if (level === clicked) {
            setPending({ scope, level: null });
            hook.disable(); // clicking the selected level again removes the limit
        } else {
            setPending({ scope, level: clicked });
            hook.setValue([clicked]);
        }
    };
    return { level, toggle };
};

const PollutionRow = ({ label, hook, level, toggle }: { label: string; hook: UseByLawItem; level: number | undefined; toggle: (level: number) => void }) => {
    const { translate } = useLocalization();
    return (
        <div className={styles.row}>
            <label className={styles.label}>{label}</label>
            <div className={styles.levels}>
                {(hook.fieldData?.options ?? []).map(o => (
                    <ToggleIconButton
                        key={o.value}
                        fill
                        selected={level === o.value}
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

    const states = [usePendingLevel(hooks[0]), usePendingLevel(hooks[1]), usePendingLevel(hooks[2])];

    const parts = ROWS.map((r, i) => {
        const level = states[i].level;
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
                    <PollutionRow key={r.type} label={translate(r.labelKey, r.fallback) ?? r.fallback} hook={hooks[i]} level={states[i].level} toggle={states[i].toggle} />
                ))}
            </CollapsibleRow>
        </div>
    );
};
