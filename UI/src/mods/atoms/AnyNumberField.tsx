import { useEffect, useState } from 'react';
import { useLocalization } from 'cs2/l10n';
import { useByLawScope, useDebouncedSend } from 'mods/hooks/useByLawItem';
import styles from './AnyNumberField.module.scss';

type Props = {
    /** Current value, or null for "Any". */
    value: number | null;
    /** Smallest and largest whole numbers the field allows. */
    low: number;
    high: number;
    /** Which end of the range means "Any": the lowest value (e.g. a minimum) or the highest (e.g. a maximum). */
    anyAt: 'low' | 'high';
    /** Width in rem. */
    width?: number;
    /** Tints the field red (used when this value causes a warning). */
    invalid?: boolean;
    onChange: (value: number | null) => void;
};

/**
 * A plain whole-number input where one end of the range reads "Any". Arrow keys step by 1, and so does the
 * mouse wheel while the field is focused (so scrolling the panel never changes it). The value is sent after a
 * short pause (every change recounts eligible buildings) and on blur or Enter.
 */
export const AnyNumberField = ({ value, low, high, anyAt, width = 38, invalid, onChange }: Props) => {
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
        // Clearing the box means Any; text that isn't a number keeps the old value.
        const next = text.trim() == '' ? anyValue : isNaN(parsed) ? draft : clamp(Math.round(parsed));
        setDraft(next);
        setText(undefined);
        schedule(toValue(next));
        flush();
    };

    const isAny = text === undefined && draft == anyValue;
    return (
        <input
            className={[styles.input, isAny ? styles.any : '', invalid ? styles.invalid : ''].filter(Boolean).join(' ')}
            style={{ width: width + 'rem' }}
            type="text"
            value={text ?? (isAny ? anyText : String(draft))}
            onFocus={() => { setFocused(true); setText(draft == anyValue ? '' : String(draft)); }}
            onChange={e => setText(e.target.value)}
            onBlur={() => { setFocused(false); commitText(); }}
            onKeyDown={e => {
                if (e.key == 'Enter') commitText();
                else if (e.key == 'ArrowUp') step(1);
                else if (e.key == 'ArrowDown') step(-1);
            }}
            onWheel={e => { if (focused) step(e.deltaY < 0 ? 1 : -1); }}
        />
    );
};
