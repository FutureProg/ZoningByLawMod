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
                <span className={open ? styles.chevronOpen : styles.chevron} />
            </Button>
            {open ? <div className={styles.body}>{children}</div> : null}
        </div>
    );
};
