import { Button } from 'cs2/ui';
import { ReactNode } from 'react';
import styles from './OneTimeTipContent.module.scss';

/** Tooltip body for a one-time tip: a title, a close button and any content. */
export const OneTimeTipContent = (props: { title: ReactNode, children: ReactNode, onDismiss: () => void }) => (
    <div className={styles.tip}>
        <div className={styles.header}>
            <div className={styles.title}>{props.title}</div>
            <Button
                variant='icon'
                src='Media/Glyphs/Close.svg'
                className={styles.closeButton}
                onSelect={props.onDismiss} />
        </div>
        <div>{props.children}</div>
    </div>
);
