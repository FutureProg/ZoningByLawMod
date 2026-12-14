import { useEffect, useRef, useState } from 'react';
import { Button, FOCUS_DISABLED, Portal } from 'cs2/ui';
import { useLocalization } from 'cs2/l10n';
import { ByLawPropertyOperator } from 'mods/types';
import styles from './OperatorButton.module.scss';

const COLOR_A = '#d97b7b';
const COLOR_B = '#7b9fd9';
const COLOR_LENS = '#e6d57e';
const OFF_ALPHA = 0.16;
const LABEL_MS = 1600;

const PATH_A_ONLY = 'M12 6.8A6 6 0 1 0 12 17.2A6 6 0 0 1 12 6.8z';
const PATH_B_ONLY = 'M12 17.2A6 6 0 1 0 12 6.8A6 6 0 0 1 12 17.2z';
const PATH_LENS = 'M12 6.8A6 6 0 0 1 12 17.2A6 6 0 0 1 12 6.8z';
const PATH_UNION = 'M12 6.8A6 6 0 1 0 12 17.2A6 6 0 1 0 12 6.8z';
const PATH_OUTSIDE = 'M0 0H24V24H0z ' + PATH_UNION;

/** Which Venn regions are "on" for an operator: [A only, B only, intersection]. */
const regionsFor = (op: ByLawPropertyOperator): [boolean, boolean, boolean] => {
    switch (op) {
        case ByLawPropertyOperator.AtLeastOne: return [true, true, true];
        case ByLawPropertyOperator.OnlyOneOf: return [true, true, false];
        case ByLawPropertyOperator.Is: return [false, false, true];
        default: return [false, false, false];
    }
};

const Venn = ({ operator }: { operator: ByLawPropertyOperator }) => {
    const [a, b, lens] = regionsFor(operator);
    return (
        <svg viewBox="0 0 24 24" className={styles.venn}>
            {operator == ByLawPropertyOperator.IsNot
                ? <path d={PATH_OUTSIDE} fillRule="evenodd" fill="rgba(207,214,223,0.22)" />
                : null}
            <path d={PATH_A_ONLY} fill={COLOR_A} fillOpacity={a ? 1 : OFF_ALPHA} />
            <path d={PATH_B_ONLY} fill={COLOR_B} fillOpacity={b ? 1 : OFF_ALPHA} />
            <path d={PATH_LENS} fill={COLOR_LENS} fillOpacity={lens ? 1 : OFF_ALPHA} />
            <circle cx="8.5" cy="12" r="6" fill="none" stroke="#fff" strokeWidth="1.2" strokeOpacity="0.7" />
            <circle cx="15.5" cy="12" r="6" fill="none" stroke="#fff" strokeWidth="1.2" strokeOpacity="0.7" />
        </svg>
    );
};

type Props = {
    operator: ByLawPropertyOperator;
    /** Operators the field allows, in cycle order. */
    operators: ByLawPropertyOperator[];
    onChange: (operator: ByLawPropertyOperator) => void;
    /** Shown dimmed and inert, e.g. when the constraint isn't active yet. */
    disabled?: boolean;
    /** Hover title / aria-label used while disabled. */
    disabledTitle?: string;
};

export const OperatorButton = ({ operator, operators, onChange, disabled, disabledTitle }: Props) => {
    const { translate } = useLocalization();
    const ref = useRef<HTMLDivElement>(null);
    const [labelFor, setLabelFor] = useState<{ text: string; x: number; y: number } | undefined>();
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

    const nameOf = (op: ByLawPropertyOperator) => translate(`ZBL.PropertyOperator[${ByLawPropertyOperator[op]}]`) ?? ByLawPropertyOperator[op];
    const current = disabled && disabledTitle ? `${nameOf(operator)} (${disabledTitle})` : nameOf(operator);

    const onClick = () => {
        if (disabled || operators.length < 2) return;
        const idx = operators.indexOf(operator);
        const next = operators[(idx + 1) % operators.length];
        onChange(next);
        const rect = ref.current?.getBoundingClientRect();
        if (rect) {
            setLabelFor({ text: nameOf(next), x: rect.left + rect.width / 2, y: rect.top });
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => setLabelFor(undefined), LABEL_MS);
        }
    };

    return (
        <div ref={ref} className={styles.wrapper}>
            <Button focusKey={FOCUS_DISABLED} variant="icon" className={disabled ? `${styles.button} ${styles.disabled}` : `${styles.button} ${styles.interactive}`}
                title={current} aria-label={current} disabled={disabled} onSelect={onClick}>
                <Venn operator={operator} />
            </Button>
            {labelFor ? (
                <Portal>
                    <div className={styles.label} style={{ left: labelFor.x + 'px', top: labelFor.y + 'px' }}>
                        {labelFor.text}
                    </div>
                </Portal>
            ) : null}
        </div>
    );
};
