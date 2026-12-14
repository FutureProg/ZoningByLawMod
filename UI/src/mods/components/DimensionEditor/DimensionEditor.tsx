import { useState } from 'react';
import { Button, FOCUS_DISABLED } from 'cs2/ui';
import { useLocalization } from 'cs2/l10n';
import { LotSizeTab } from './LotSizeTab';
import { SetbacksTab } from './SetbacksTab';
import { HeightTab } from './HeightTab';
import styles from './DimensionEditor.module.scss';

type TabId = 'lotSize' | 'setbacks' | 'height';
const TABS: { id: TabId; labelKey: string; fallback: string; ready: boolean }[] = [
    { id: 'lotSize', labelKey: 'ZBL.Editor.LotSizeTab', fallback: 'Lot Size', ready: true },
    { id: 'setbacks', labelKey: 'ZBL.Editor.SetbacksTab', fallback: 'Setbacks', ready: true },
    { id: 'height', labelKey: 'ZBL.Editor.HeightTab', fallback: 'Height', ready: true },
];

/** Tabbed editor for the physical dimensions of a lot. All three tabs are live. */
export const DimensionEditor = () => {
    const { translate } = useLocalization();
    const [tab, setTab] = useState<TabId>('lotSize');
    return (
        <div className={styles.view}>
            <div className={styles.tabs}>
                {TABS.map(t => (
                    <Button
                        key={t.id}
                        focusKey={FOCUS_DISABLED}
                        disabled={!t.ready}
                        aria-pressed={tab == t.id}
                        className={tab == t.id ? `${styles.tab} ${styles.active}` : styles.tab}
                        onSelect={() => t.ready && setTab(t.id)}
                    >
                        {translate(t.labelKey, t.fallback)}
                    </Button>
                ))}
            </div>
            <div className={styles.body}>
                {tab == 'lotSize' ? <LotSizeTab /> : null}
                {tab == 'setbacks' ? <SetbacksTab /> : null}
                {tab == 'height' ? <HeightTab /> : null}
            </div>
        </div>
    );
};
