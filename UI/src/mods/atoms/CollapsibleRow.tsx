import { useState } from 'react';
import { Button, FOCUS_DISABLED } from 'cs2/ui';
import styles from './CollapsibleRow.module.scss';

type Props = {
    label: string;
    /** Shown on the header, to the right of the label (e.g. the current value). */
    summary?: React.ReactNode;
    defaultOpen?: boolean;
    children?: React.ReactNode;
};

export const CollapsibleRow = ({ label, summary, defaultOpen = false, children }: Props) => {
    const [open, setOpen] = useState(defaultOpen);
    return (
        <div className={styles.view}>
            <Button focusKey={FOCUS_DISABLED} className={styles.header} aria-expanded={open} onSelect={() => setOpen(!open)}>
                <span className={styles.label}>{label}</span>
                <span className={styles.summary}>{summary}</span>
                <svg viewBox="0 0 14 14" className={open ? styles.chevronOpen : styles.chevron} aria-hidden="true">
                    <polyline points="3,5 7,9 11,5" stroke="#fff" strokeWidth="2" fill="none" />
                </svg>
            </Button>
            {open ? <div className={styles.body}>{children}</div> : null}
        </div>
    );
};
