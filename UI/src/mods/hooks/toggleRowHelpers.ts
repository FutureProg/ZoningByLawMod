import { useCallback, useEffect, useRef, useState } from 'react';
import { useValue } from 'cs2/api';
import { selectedByLaw$ } from 'mods/bindings';
import { ByLawItemType, ByLawPropertyOperator } from 'mods/types';
import { useByLawItem } from './useByLawItem';

const PENDING_SELECTION_TIMEOUT_MS = 2000;

/**
 * Orders the operators a field allows by a fixed UI preference, rather than inheriting the game's order.
 * Operators missing from the preference list keep their relative order at the end.
 */
export const orderOperators = (allowed: ByLawPropertyOperator[], preference: ByLawPropertyOperator[]) => {
    const rank = (op: ByLawPropertyOperator) => { const i = preference.indexOf(op); return i < 0 ? preference.length : i; };
    return [...allowed].sort((a, b) => rank(a) - rank(b));
};

const sameSet = (a: number[], b: number[]) => a.length == b.length && a.every(v => b.includes(v));

/**
 * A multi-select that stays correct when clicked faster than the game binding updates: each click builds on
 * the pending selection if there is one, otherwise on the bound selection. The pending selection is dropped
 * when the binding catches up, when a different by-law is selected, or after a short timeout.
 */
export const usePendingSelection = (bound: number[]) => {
    const selectedByLaw = useValue(selectedByLaw$);
    const scope = `${selectedByLaw.index}:${selectedByLaw.version}`;
    const [, setTick] = useState(0);
    const pending = useRef<{ value: number[]; scope: string } | undefined>(undefined);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    const clear = useCallback(() => {
        pending.current = undefined;
        if (timer.current !== undefined) {
            clearTimeout(timer.current);
            timer.current = undefined;
        }
    }, []);

    if (pending.current && (pending.current.scope !== scope || sameSet(pending.current.value, bound))) {
        clear(); // acknowledged, or made on another by-law
    }
    const selection = pending.current?.value ?? bound;

    const apply = useCallback((next: number[]) => {
        pending.current = { value: next, scope };
        if (timer.current !== undefined) clearTimeout(timer.current);
        timer.current = setTimeout(() => { clear(); setTick(t => t + 1); }, PENDING_SELECTION_TIMEOUT_MS);
        setTick(t => t + 1);
    }, [scope, clear]);

    useEffect(() => clear, [clear]);
    return { selection, apply };
};

/**
 * Everything a multi-select constraint row needs: the options, the current (pending-aware) selection, a
 * toggle that enables/disables the constraint as needed, and the ordered operators.
 */
export const useMultiSelectItem = (itemType: ByLawItemType, operatorOrder: ByLawPropertyOperator[], optionOrder: number[] = []) => {
    const { enabled, item, fieldData, setValue, setOperator, disable } = useByLawItem(itemType);
    const raw = (fieldData as any)?.value;
    const bound: number[] = !enabled ? [] : Array.isArray(raw) ? raw : raw != null ? [raw] : [];
    const { selection, apply } = usePendingSelection(bound);
    const rank = (v: number) => { const i = optionOrder.indexOf(v); return i < 0 ? optionOrder.length : i; };
    const options = [...(fieldData?.options ?? [])].sort((a, b) => rank(a.value) - rank(b.value));
    const operators = orderOperators((fieldData?.operatorOptions ?? []).map(o => o.value), operatorOrder);

    const toggle = (value: number) => {
        const next = selection.includes(value) ? selection.filter(v => v != value) : [...selection, value];
        apply(next);
        if (next.length == 0) {
            disable();
        } else {
            setValue(next);
        }
    };
    const operator = (enabled ? item?.propertyOperator : undefined) ?? fieldData?.selectedOperator ?? operators[0];
    return { enabled, selected: selection, options, operators, operator, toggle, setOperator };
};
