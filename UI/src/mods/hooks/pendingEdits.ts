// Registry of debounced edits that haven't been sent yet. It has no imports so both bindings.ts and the
// hooks can use it without a cycle.
const flushers = new Set<() => void>();

/** Registers a flush function; returns the function that unregisters it. */
export const registerPendingEditFlush = (flush: () => void) => {
    flushers.add(flush);
    return () => { flushers.delete(flush); };
};

/**
 * Sends every queued edit now. Call it immediately BEFORE a trigger that changes the selected by-law: the
 * game's setters always act on the current selection, so queued edits must go out while the old by-law is
 * still selected.
 */
export const flushPendingByLawEdits = () => {
    Array.from(flushers).forEach(f => f());
};
