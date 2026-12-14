import { useEffect, useRef, useState } from 'react';
import { Tooltip } from 'cs2/ui';
import { useLocalization } from 'cs2/l10n';
import { useOneTimeTip } from 'mods/tips/useOneTimeTip';
import { TipIds } from 'mods/tips/tipIds';
import { useByLawScope, useDebouncedSend } from 'mods/hooks/useByLawItem';
import { parseFieldText, rightClickValue } from './anyNumberText';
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
    /** Accessible name for the input (it is not tied to a visible <label>). */
    ariaLabel?: string;
    /** Shows the one-time "right-click to remove the limit" tip on this field (use it on one field only). */
    tip?: boolean;
    onChange: (value: number | null) => void;
};

/**
 * A plain whole-number input where one end of the range reads "Any". Arrow keys step by 1, and so does the
 * mouse wheel while the pointer is over the field (which then never scrolls the panel). The value is sent after a
 * short pause (every change recounts eligible buildings) and on blur or Enter.
 */
export const AnyNumberField = ({ value, low, high, anyAt, width = 38, invalid, ariaLabel, tip, onChange }: Props) => {
    const { translate } = useLocalization();
    // Using the field's right-click or wheel is what the tip teaches, so either one dismisses it for good.
    const numberTip = useOneTimeTip({
        id: TipIds.numberInputs,
        title: translate('ZBL.NumberInputs[TipTitle]', 'Tip: number inputs'),
        body: translate('ZBL.NumberInputs[TipBody]', 'Right-click a number input to remove the limit. You can also use the scroll wheel to increase or decrease the value.'),
    });
    const anyText = translate('ZBL.Editor.Any', 'Any') ?? 'Any';
    const anyValue = anyAt == 'low' ? low : high;
    const toNumber = (v: number | null) => v ?? anyValue;
    const toValue = (n: number) => (n == anyValue ? null : n);

    const [draft, setDraftState] = useState<number>(toNumber(value));
    const [text, setText] = useState<string | undefined>(undefined);
    const inputRef = useRef<HTMLInputElement>(null);
    const draftRef = useRef(0);
    const scope = useByLawScope();
    // Kept in a ref too, so wheel ticks that arrive faster than a render accumulate on the latest value.
    const setDraft = (n: number) => { draftRef.current = n; setDraftState(n); };
    // Reset on a new value, and on another by-law, so a stale edit is never written to the wrong one.
    useEffect(() => { setDraft(toNumber(value)); setText(undefined); }, [value, anyValue, scope]);
    // The wheel steps the value while the pointer is over the field (no focus needed) and never scrolls the panel.
    // A native, non-passive listener, because a React wheel handler can't reliably stop the panel's own scrolling.
    const wheelRef = useRef<(e: WheelEvent) => void>(() => {});
    wheelRef.current = e => { e.preventDefault(); e.stopPropagation(); if (e.deltaY != 0) { numberTip.markSeen(); step(e.deltaY < 0 ? 1 : -1); } };
    useEffect(() => {
        const el = inputRef.current;
        if (!el) return;
        const onWheel = (e: WheelEvent) => wheelRef.current(e);
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
    }, []);

    const { schedule, flush } = useDebouncedSend<number | null>(onChange, scope);

    const clamp = (n: number) => Math.min(high, Math.max(low, n));
    const step = (delta: number) => {
        const next = clamp(draftRef.current + delta);
        setDraft(next);
        setText(undefined);
        schedule(toValue(next));
    };
    const commitText = () => {
        if (text === undefined) { flush(); return; }
        // Clearing the box means Any; "0" is a real 0.
        const parsed = parseFieldText(text);
        const next = parsed == 'any' ? anyValue : clamp(parsed);
        setDraft(next);
        setText(undefined);
        schedule(toValue(next));
        flush();
    };

    const lastAny = useRef(0);
    const setAny = () => {
        const now = Date.now();
        if (now - lastAny.current < 300) return;
        lastAny.current = now;
        numberTip.markSeen();
        const next = rightClickValue(anyAt, low, high);
        setDraft(next);
        setText(undefined);
        schedule(toValue(next));
        flush();
    };

    const isAny = text === undefined && draft == anyValue;
    const input = (
        <input
            ref={inputRef}
            className={[styles.input, isAny ? styles.any : '', invalid ? styles.invalid : ''].filter(Boolean).join(' ')}
            style={{ width: width + 'rem' }}
            type="text"
            value={text ?? (isAny ? anyText : String(draft))}
            onFocus={() => setText(draft == anyValue ? '' : String(draft))}
            aria-label={ariaLabel}
            onChange={e => {
                const typed = e.target.value;
                setText(typed);
                // A number typed so far counts straight away (sent after the pause); an empty box waits for blur or Enter.
                if (typed.trim() != '') {
                    const parsed = parseFieldText(typed);
                    const next = parsed == 'any' ? anyValue : clamp(parsed);
                    setDraft(next);
                    schedule(toValue(next));
                }
            }}
            onBlur={commitText}
            onKeyDown={e => {
                if (e.key == 'Enter') commitText();
                else if (e.key == 'ArrowUp') step(1);
                else if (e.key == 'ArrowDown') step(-1);
            }}
            // Right-click sets the field to Any, committed like an emptied box. Gameface may report the click as a
            // mousedown with button 2, a contextmenu, or both, so either works and the second one is ignored.
            onMouseDown={e => { if (e.button == 2) { e.preventDefault(); setAny(); } }}
            onContextMenu={e => { e.preventDefault(); setAny(); }}
        />
    );
    // The wrapper stays once the tip is dismissed (just disabled), so the input is never re-created under the user.
    return tip
        ? <Tooltip tooltip={numberTip.tooltip} forceVisible={numberTip.forceVisible} disabled={!numberTip.forceVisible} direction="up">{input}</Tooltip>
        : input;
};
