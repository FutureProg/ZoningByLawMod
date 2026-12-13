import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useValue } from 'cs2/api';
import {
    byLawFields$,
    selectedByLaw$,
    FieldDataBase,
    selectedByLawData$,
    setByLawItemPropertyOperator,
    setByLawItemValue,
    toggleByLawItemEnabled,
} from 'mods/bindings';
import { registerPendingEditFlush } from './pendingEdits';
import { BOUNDS_VALUE_DISABLED, ByLawItem, ByLawItemType, ByLawPropertyOperator } from 'mods/types';

/** Identifies the selected by-law (index:version); pass it as the scope for useDebouncedSend. */
export const useByLawScope = () => {
    const selectedByLaw = useValue(selectedByLaw$);
    return `${selectedByLaw.index}:${selectedByLaw.version}`;
};

/** Debounce delay for values that trigger an eligible-building recount on the game side. */
export const VALUE_SEND_DEBOUNCE_MS = 250;
/** How long an unacknowledged enable/disable is trusted before falling back to the bound state. */
const PENDING_TOGGLE_TIMEOUT_MS = 2000;

export interface UseByLawItem {
    /** True when the by-law currently has a constraint of this type. */
    enabled: boolean;
    /** The constraint as stored on the selected by-law, if enabled. */
    item?: ByLawItem;
    /** Field description (options, operators, current value) from the game, if available. */
    fieldData?: FieldDataBase;
    /** Sets the constraint's value, enabling the constraint first if it is absent. */
    setValue: (values: number[]) => void;
    setOperator: (operator: ByLawPropertyOperator) => void;
    /** Removes the constraint from the by-law. */
    disable: () => void;
}

const isRangeType = (type: ByLawItemType) => type != ByLawItemType.None && type != ByLawItemType.LandUse
    && type != ByLawItemType.AirPollutionLevel && type != ByLawItemType.GroundPollutionLevel
    && type != ByLawItemType.NoisePollutionLevel && type != ByLawItemType.Density
    && type != ByLawItemType.AssetStyle && type != ByLawItemType.AssetPack && type != ByLawItemType.Theme;

/**
 * Shared access to a single by-law constraint. The game ignores value changes for constraints that are
 * not in the by-law, so setValue enables the constraint first. For ranges, when both ends are "Any" the
 * constraint is removed instead of sending a pair of sentinels.
 */
export const useByLawItem = (type: ByLawItemType): UseByLawItem => {
    const byLawData = useValue(selectedByLawData$);
    const fields = useValue(byLawFields$);

    const item = useMemo(() => {
        const items = byLawData?.blocks != null ? byLawData.blocks[0].itemData : [];
        return items.find(i => i.byLawItemType == type);
    }, [byLawData, type]);
    const fieldData = useMemo(() => {
        const key = type == ByLawItemType.LandUse ? 'Uses' : ByLawItemType[type];
        return fields.find(f => f.Key == key)?.Value;
    }, [fields, type]);

    const selectedByLaw = useValue(selectedByLaw$);
    const scope = `${selectedByLaw.index}:${selectedByLaw.version}`;
    const scopeRef = useRef(scope);
    scopeRef.current = scope;

    const boundEnabled = item != undefined;
    // Enable/disable toggles are acknowledged asynchronously through the bindings. Until then the pending
    // state is remembered here, so an unrelated re-render can't make us toggle a second time.
    // It also records which by-law it was made on, so it never applies to a different selection.
    const pendingRef = useRef<{ value: boolean; scope: string } | undefined>(undefined);
    const pendingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const clearPending = useCallback(() => {
        pendingRef.current = undefined;
        if (pendingTimer.current !== undefined) {
            clearTimeout(pendingTimer.current);
            pendingTimer.current = undefined;
        }
    }, []);
    const setPending = useCallback((value: boolean) => {
        pendingRef.current = { value, scope: scopeRef.current };
        if (pendingTimer.current !== undefined) clearTimeout(pendingTimer.current);
        // Safety net in case the toggle was never applied, so we don't get stuck on a stale guess.
        pendingTimer.current = setTimeout(clearPending, PENDING_TOGGLE_TIMEOUT_MS);
    }, [clearPending]);

    if (pendingRef.current !== undefined
        && (pendingRef.current.scope !== scope || pendingRef.current.value === boundEnabled)) {
        clearPending(); // acknowledged, or made on another by-law
    }
    const enabled = pendingRef.current?.value ?? boundEnabled;
    const enabledRef = useRef(enabled);
    enabledRef.current = enabled;

    // Extra cleanup when the selection changes (the render above already ignores a pending toggle from another by-law).
    useEffect(() => clearPending, [scope, clearPending]);
    useEffect(() => clearPending, [clearPending]);

    const disable = useCallback(() => {
        if (enabledRef.current) {
            toggleByLawItemEnabled(type);
            enabledRef.current = false;
            setPending(false);
        }
    }, [type, setPending]);

    const setValue = useCallback((values: number[]) => {
        if (isRangeType(type) && values.length >= 2
            && values[0] == BOUNDS_VALUE_DISABLED && values[1] == BOUNDS_VALUE_DISABLED) {
            disable();
            return;
        }
        if (!enabledRef.current) {
            toggleByLawItemEnabled(type);
            enabledRef.current = true;
            setPending(true);
        }
        setByLawItemValue(ByLawItemType[type], values);
    }, [type, disable, setPending]);

    const setOperator = useCallback((operator: ByLawPropertyOperator) => {
        setByLawItemPropertyOperator(ByLawItemType[type], operator);
    }, [type]);

    return { enabled, item, fieldData, setValue, setOperator, disable };
};

/**
 * Returns a function that sends a value after VALUE_SEND_DEBOUNCE_MS of quiet, plus a flush function
 * to call on release/blur so the final value goes out immediately. Every SetFieldValue recounts the
 * eligible buildings, so dragging controls shouldn't send on every tick.
 *
 * `scope` identifies the by-law the value is for (e.g. `${selectedByLaw.index}:${selectedByLaw.version}`).
 * The game's setters always act on the current selection and can't target another by-law. So queued values
 * are flushed BEFORE the selection changes: every instance registers with flushPendingByLawEdits(), which
 * the selection-changing triggers in bindings.ts call first. As a safety net (e.g. the game itself changed
 * the selection), a value whose scope no longer matches at flush time is DROPPED rather than sent to the
 * wrong by-law.
 */
export const useDebouncedSend = <T,>(send: (value: T) => void, scope: string, delayMs: number = VALUE_SEND_DEBOUNCE_MS) => {
    const sendRef = useRef(send);
    sendRef.current = send;
    const scopeRef = useRef(scope);
    scopeRef.current = scope;
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const pending = useRef<{ value: T; scope: string } | undefined>(undefined);

    const cancelTimer = useCallback(() => {
        if (timer.current !== undefined) {
            clearTimeout(timer.current);
            timer.current = undefined;
        }
    }, []);

    const flush = useCallback(() => {
        cancelTimer();
        const queued = pending.current;
        pending.current = undefined;
        if (queued && queued.scope === scopeRef.current) {
            sendRef.current(queued.value);
        }
    }, [cancelTimer]);

    const schedule = useCallback((value: T) => {
        pending.current = { value, scope: scopeRef.current };
        cancelTimer();
        timer.current = setTimeout(flush, delayMs);
    }, [delayMs, flush, cancelTimer]);

    // Let flushPendingByLawEdits() reach this instance.
    useEffect(() => registerPendingEditFlush(flush), [flush]);

    // Don't lose a pending value if the control goes away (flush still drops it if the selection changed).
    // Declared before the drop effect so, on unmount, it runs first.
    useEffect(() => flush, [flush]);

    // Selection changed: drop anything queued for the previous by-law.
    useEffect(() => () => {
        cancelTimer();
        pending.current = undefined;
    }, [scope, cancelTimer]);

    return { schedule, flush };
};
