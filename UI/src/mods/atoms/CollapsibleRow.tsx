import { useState } from 'react';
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
            <div
                role="button"
                tabIndex={0}
                className={styles.header}
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                onKeyDown={e => {
                    // Enter and Space toggle like a native button; Space must not scroll the panel.
                    if (e.key == 'Enter' || e.key == ' ') { e.preventDefault(); setOpen(!open); }
                }}
            >
                <span className={styles.label}>{label}</span>
                <span className={styles.summary}>{summary}</span>
                <svg viewBox="0 0 14 14" className={open ? styles.chevronOpen : styles.chevron} aria-hidden="true">
                    <polyline points="3,5 7,9 11,5" stroke="#fff" strokeWidth="2" fill="none" />
                </svg>
            </div>
            {open ? <div className={styles.body}>{children}</div> : null}
        </div>
    );
};
