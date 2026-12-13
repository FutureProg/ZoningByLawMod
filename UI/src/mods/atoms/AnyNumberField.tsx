import { useEffect, useState } from 'react';
import { useLocalization } from 'cs2/l10n';
import { Button, FOCUS_DISABLED } from 'cs2/ui';
import { useByLawScope } from 'mods/hooks/useByLawItem';
import { useDebouncedSend } from 'mods/hooks/useByLawItem';
import styles from './AnyNumberField.module.scss';

type Props = {
    /** Current value, or null for "Any". */
    value: number | null;
    /** Smallest and largest whole numbers the field allows. */
    low: number;
    high: number;
    /** Which end of the range means "Any": the lowest value (e.g. a minimum) or the highest (e.g. a maximum). */
    anyAt: 'low' | 'high';
    caption?: string;
    onChange: (value: number | null) => void;
};

/**
 * A whole-number field where one end of the range reads "Any". Arrows step by 1, and so does the mouse wheel while the field is focused (so scrolling the panel never changes it); the
 * value is sent after a short pause (every change recounts eligible buildings), and on blur/Enter.
 */
export const AnyNumberField = ({ value, low, high, anyAt, caption, onChange }: Props) => {
    const { translate } = useLocalization();
    const anyText = translate('ZBL.Editor.Any', 'Any') ?? 'Any';
    const anyValue = anyAt == 'low' ? low : high;
    const toNumber = (v: number | null) => v ?? anyValue;
    const toValue = (n: number) => (n == anyValue ? null : n);

    const [draft, setDraft] = useState<number>(toNumber(value));
    const [text, setText] = useState<string | undefined>(undefined);
    const [focused, setFocused] = useState(false);
    useEffect(() => { setDraft(toNumber(value)); setText(undefined); }, [value, anyValue]);

    const { schedule, flush } = useDebouncedSend<number | null>(onChange, useByLawScope());

    const clamp = (n: number) => Math.min(high, Math.max(low, n));
    const step = (delta: number) => {
        const next = clamp(draft + delta);
        setDraft(next);
        setText(undefined);
        schedule(toValue(next));
    };
    const commitText = () => {
        if (text === undefined) { flush(); return; }
        const parsed = Number(text);
        const next = text.trim() == '' || isNaN(parsed) ? draft : clamp(Math.round(parsed));
        setDraft(next);
        setText(undefined);
        schedule(toValue(next));
        flush();
    };

    return (
        <div className={styles.view} onWheel={e => { if (focused) step(e.deltaY < 0 ? 1 : -1); }}>
            {caption ? <div className={styles.caption}>{caption}</div> : null}
            <div className={styles.row}>
                <Button focusKey={FOCUS_DISABLED} variant="icon" className={styles.stepper} onSelect={() => { step(-1); flush(); }}>−</Button>
                <input
                    className={styles.input}
                    type="text"
                    value={text ?? (draft == anyValue ? anyText : String(draft))}
                    onFocus={() => { setFocused(true); setText(draft == anyValue ? '' : String(draft)); }}
                    onChange={e => setText(e.target.value)}
                    onBlur={() => { setFocused(false); commitText(); }}
                    onKeyDown={e => { if (e.key == 'Enter') commitText(); }}
                />
                <Button focusKey={FOCUS_DISABLED} variant="icon" className={styles.stepper} onSelect={() => { step(1); flush(); }}>+</Button>
            </div>
        </div>
    );
};
