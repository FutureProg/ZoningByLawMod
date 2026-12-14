import { useEffect, useRef, useState } from 'react';
import { useLocalization } from 'cs2/l10n';
import { AnyNumberField } from 'mods/atoms/AnyNumberField';
import { useByLawItem, useByLawScope, useDebouncedSend } from 'mods/hooks/useByLawItem';
import { readBounds, useHealStaleBounds } from 'mods/hooks/readBounds';
import { BOUNDS_VALUE_DISABLED, ByLawItemType } from 'mods/types';
import { maxMetresToCells, minMetresToCells } from 'mods/hooks/boundValues';
import { GRIP_BAR_LONG_REM, GRIP_BAR_THICK_REM, GRIP_HIT_REM, GRIP_NUDGE_REM } from './gripGeometry';
import styles from './LotSizeTab.module.scss';

/** A zoning cell is 8 m; lot width and depth are stored in metres. */
export const CELL_METRES = 8;
export const MAX_CELLS = 6;
export const CELL_REM = 32;

type Range = { min: number; max: number }; // in cells

/** Reads a stored metre range as cells (undefined end = Any), and sends cell values back as metres. */
export const useCellRange = (type: ByLawItemType) => {
    const h = useByLawItem(type);
    // Lot width and depth are 1 to 6 cells, so a stored maximum of 0 is never a real value here (it is the game's
    // {0, 0} default or an old leftover): heal it, and read it as Any meanwhile.
    useHealStaleBounds(h.item, h.setValue, { zeroMaxIsStale: true });
    const b = readBounds(h.item);
    if (b.max == 0) b.max = undefined;
    // A stored minimum rounds up and a stored maximum rounds down, so the cells shown are exactly the whole-cell sizes
    // the stored range allows (9 to 23 m reads as 2 cells, not Any to 3).
    const minCells = b.min == undefined ? undefined : minMetresToCells(b.min, CELL_METRES);
    const maxCells = b.max == undefined ? undefined : maxMetresToCells(b.max, CELL_METRES);
    // A range with no whole-cell size in it (for example 9 to 15 m) is flagged, and the stored value is left alone
    // until the user edits that field.
    const noWholeCell = minCells != undefined && maxCells != undefined && minCells > maxCells;
    const min = minCells;
    const max = noWholeCell ? minCells : maxCells;
    const minShown = min == undefined || min <= 1 ? null : min;
    const maxShown = max == undefined || max >= MAX_CELLS ? null : max;
    // Only the end that was edited is rewritten; an untouched end keeps exactly what is stored (it may be fractional cells).
    const send = (newMin: number | undefined, newMax: number | undefined) => {
        const toStored = (cells: number | undefined, shown: number | null, stored: number | undefined) =>
            (cells ?? null) === shown ? (stored ?? BOUNDS_VALUE_DISABLED) : cells == undefined ? BOUNDS_VALUE_DISABLED : cells * CELL_METRES;
        h.setValue([toStored(newMin, minShown, b.min), toStored(newMax, maxShown, b.max)]);
    };
    // 1 cell minimum and 6 cell maximum mean "Any".
    return { minShown, maxShown, noWholeCell, send };
};

/** "[min] to [max]" for one dimension; edits go through the tab, which keeps min <= max by pulling the other end along. */
const MinToMax = ({ minShown, maxShown, onMin, onMax }: { minShown: number | null; maxShown: number | null; onMin: (v: number | null) => void; onMax: (v: number | null) => void }) => {
    const { translate } = useLocalization();
    return (
        <>
            <AnyNumberField width={46} value={minShown} low={1} high={MAX_CELLS} anyAt="low" onChange={onMin} />
            <span className={styles.to}>{translate('ZBL.Editor.To', 'to')}</span>
            <AnyNumberField width={46} value={maxShown} low={1} high={MAX_CELLS} anyAt="high" onChange={onMax} />
        </>
    );
};

type Edge = 'maxWidth' | 'maxDepth' | 'minWidth' | 'minDepth';
type Cells = { minWidth: number; maxWidth: number; minDepth: number; maxDepth: number };

const PADDING_REM = 8;
const LABELS: Record<Edge, [string, string]> = {
    maxWidth: ['ZBL.Editor.MaxLotWidth', 'Maximum lot width'],
    minWidth: ['ZBL.Editor.MinLotWidth', 'Minimum lot width'],
    maxDepth: ['ZBL.Editor.MaxLotDepth', 'Maximum lot depth'],
    minDepth: ['ZBL.Editor.MinLotDepth', 'Minimum lot depth'],
};

const clampCells = (n: number) => Math.min(MAX_CELLS, Math.max(1, n));
/** Moves one edge to a whole-cell value, pushing the opposite limit along so min never exceeds max. */
const withEdge = (c: Cells, edge: Edge, value: number): Cells => {
    const v = clampCells(value);
    const n = { ...c };
    if (edge == 'maxWidth') { n.maxWidth = v; if (n.minWidth > v) n.minWidth = v; }
    if (edge == 'minWidth') { n.minWidth = v; if (n.maxWidth < v) n.maxWidth = v; }
    if (edge == 'maxDepth') { n.maxDepth = v; if (n.minDepth > v) n.minDepth = v; }
    if (edge == 'minDepth') { n.minDepth = v; if (n.maxDepth < v) n.maxDepth = v; }
    return n;
};

/** A small white grip on a lot edge. Dragged with window-level listeners (no pointer capture) or stepped with arrow keys. */
const Grip = ({ edge, cells, onDragStart, onStep, onStepDone }: { edge: Edge; cells: Cells; onDragStart: (edge: Edge, x: number, y: number) => void; onStep: (edge: Edge, delta: number) => void; onStepDone: () => void }) => {
    const { translate } = useLocalization();
    const horizontal = edge == 'maxWidth' || edge == 'minWidth'; // moves a right edge
    const small = edge == 'minWidth' || edge == 'minDepth';
    const w = small ? cells.minWidth : cells.maxWidth;
    const d = small ? cells.minDepth : cells.maxDepth;
    const half = GRIP_HIT_REM / 2;
    // Centre of the edge, measured from the grid area's bottom-left.
    // When the largest lot's edge coincides with the smallest lot's, nudge the largest lot's grip outward so
    // both stay grabbable (the smallest lot's grip is drawn on top and keeps the edge itself).
    // Only when the two lots are the same size (min equals max in both width and depth, e.g. 1x1, 2x2).
    const coincides = !small && cells.maxWidth == cells.minWidth && cells.maxDepth == cells.minDepth;
    // Far enough that the whole bar clears the other knob's hit area; at the 6th cell there's no room outward, so go inward instead.
    const edgeCells = horizontal ? cells.maxWidth : cells.maxDepth;
    const nudge = coincides ? (edgeCells >= MAX_CELLS ? -GRIP_NUDGE_REM : GRIP_NUDGE_REM) : 0;
    const cx = (horizontal ? PADDING_REM + w * CELL_REM : PADDING_REM + w * CELL_REM / 2) + (horizontal ? nudge : 0);
    const cy = (horizontal ? PADDING_REM + d * CELL_REM / 2 : PADDING_REM + d * CELL_REM) + (horizontal ? 0 : nudge);
    const label = translate(LABELS[edge][0], LABELS[edge][1]) ?? LABELS[edge][1];
    const value = { maxWidth: cells.maxWidth, minWidth: cells.minWidth, maxDepth: cells.maxDepth, minDepth: cells.minDepth }[edge];
    return (
        <div
            role="slider"
            tabIndex={0}
            aria-label={label}
            aria-valuemin={1}
            aria-valuemax={MAX_CELLS}
            aria-valuenow={value}
            className={styles.gripHit}
            style={{ cursor: horizontal ? 'ew-resize' : 'ns-resize', left: cx - half + 'rem', bottom: cy - half + 'rem', width: GRIP_HIT_REM + 'rem', height: GRIP_HIT_REM + 'rem' }}
            onMouseDown={e => { if (e.button != 0) return; e.preventDefault(); e.stopPropagation(); e.currentTarget.focus(); onDragStart(edge, e.clientX, e.clientY); }}
            onKeyDown={e => {
                const inc = e.key == 'ArrowRight' || e.key == 'ArrowUp';
                const dec = e.key == 'ArrowLeft' || e.key == 'ArrowDown';
                if (inc || dec) { e.preventDefault(); onStep(edge, inc ? 1 : -1); }
            }}
            onKeyUp={onStepDone}
            onBlur={onStepDone}
        >
            <div className={edge.startsWith('max') ? styles.gripMax : styles.gripMin} style={horizontal ? { width: GRIP_BAR_THICK_REM + 'rem', height: GRIP_BAR_LONG_REM + 'rem' } : { width: GRIP_BAR_LONG_REM + 'rem', height: GRIP_BAR_THICK_REM + 'rem' }} />
        </div>
    );
};

/** Top-down 6 x 6 preview of 8 m cells; lots are anchored bottom-left, with the front of the parcel at the bottom. */
const Preview = ({ cells: c, onDragStart, onStep, onStepDone, gridRef }: { cells: Cells; onDragStart: (edge: Edge, x: number, y: number) => void; onStep: (edge: Edge, delta: number) => void; onStepDone: () => void; gridRef: React.RefObject<HTMLDivElement> }) => {
    const { translate } = useLocalization();
    const grid = Array.from({ length: MAX_CELLS });
    return (
        <div className={styles.preview}>
            <div className={styles.edge}>{translate('ZBL.Editor.Rear', 'rear')}</div>
            <div className={styles.gridArea} ref={gridRef}>
                {grid.map((_, r) => (
                    <div key={r} className={styles.cellRow}>
                        {grid.map((_, col) => (
                            <div key={col} className={styles.cell} style={{ width: CELL_REM + 'rem', height: CELL_REM + 'rem' }}>
                                <div className={styles.cellInner} />
                            </div>
                        ))}
                    </div>
                ))}
                <div className={styles.largest} style={{ width: c.maxWidth * CELL_REM + 'rem', height: c.maxDepth * CELL_REM + 'rem' }}>
                    <span className={styles.lotTag}>{translate('ZBL.Editor.Max', 'max')}</span>
                </div>
                <div className={styles.smallest} style={{ width: c.minWidth * CELL_REM + 'rem', height: c.minDepth * CELL_REM + 'rem' }}>
                    <span className={styles.lotTag}>{translate('ZBL.Editor.Min', 'min')}</span>
                </div>
                {/* Grips last so they sit above both lots; the smallest lot's are above the largest's. */}
                <Grip edge="maxWidth" cells={c} onDragStart={onDragStart} onStep={onStep} onStepDone={onStepDone} />
                <Grip edge="maxDepth" cells={c} onDragStart={onDragStart} onStep={onStep} onStepDone={onStepDone} />
                <Grip edge="minWidth" cells={c} onDragStart={onDragStart} onStep={onStep} onStepDone={onStepDone} />
                <Grip edge="minDepth" cells={c} onDragStart={onDragStart} onStep={onStep} onStepDone={onStepDone} />
            </div>
            <div className={styles.edge}>{translate('ZBL.Editor.Front', 'front')}</div>
        </div>
    );
};

const Legend = () => {
    const { translate } = useLocalization();
    return (
        <div className={styles.legend}>
            <span className={styles.legendItem}><span className={styles.swatchLargest} />{translate('ZBL.Editor.LargestLot', 'Largest lot')}</span>
            <span className={styles.legendItem}><span className={styles.swatchSmallest} />{translate('ZBL.Editor.SmallestLot', 'Smallest lot')}</span>
        </div>
    );
};

export const LotSizeTab = () => {
    const { translate } = useLocalization();
    const width = useCellRange(ByLawItemType.LotWidth);
    const depth = useCellRange(ByLawItemType.LotDepth);
    const gridRef = useRef<HTMLDivElement>(null);

    const stored: Cells = {
        minWidth: width.minShown ?? 1, maxWidth: width.maxShown ?? MAX_CELLS,
        minDepth: depth.minShown ?? 1, maxDepth: depth.maxShown ?? MAX_CELLS,
    };
    // The cells as the user last made them. They stand in for the stored ones until the game reports the same values
    // back (or 2 s pass), so edits made before that round trip build on each other instead of on stale data.
    const [local, setLocal] = useState<Cells | undefined>(undefined);
    const dragRef = useRef<{ edge: Edge; x: number; y: number; startValue: number; current: Cells } | undefined>(undefined);
    const cells = local ?? stored;
    const cellsRef = useRef(cells);
    cellsRef.current = cells;
    const latest = useRef({ width, depth, stored });
    latest.current = { width, depth, stored };
    const scope = useByLawScope();

    const storedKey = Object.values(stored).join(',');
    useEffect(() => {
        if (local && !dragRef.current && (Object.keys(stored) as (keyof Cells)[]).every(k => local[k] == stored[k])) setLocal(undefined);
    }, [storedKey]);
    useEffect(() => {
        if (!local || dragRef.current) return;
        const timer = setTimeout(() => setLocal(undefined), 2000);
        return () => clearTimeout(timer);
    }, [local]);

    const send = (c: Cells) => {
        const { width: w, depth: d } = latest.current;
        // 1 is the minimum "Any" and 6 the maximum "Any".
        w.send(c.minWidth <= 1 ? undefined : c.minWidth, c.maxWidth >= MAX_CELLS ? undefined : c.maxWidth);
        d.send(c.minDepth <= 1 ? undefined : c.minDepth, c.maxDepth >= MAX_CELLS ? undefined : c.maxDepth);
    };
    // Arrow keys pile up quickly, so they send after a pause; what is sent is whatever the cells are by then.
    const keySend = useDebouncedSend<null>(() => send(cellsRef.current), scope);
    const commit = (next: Cells) => { cellsRef.current = next; setLocal(next); send(next); };
    const onStep = (edge: Edge, delta: number) => {
        const next = withEdge(cellsRef.current, edge, cellsRef.current[edge] + delta);
        cellsRef.current = next;
        setLocal(next);
        keySend.schedule(null);
    };
    /** A field edit: null is Any (1 for a minimum, 6 for a maximum). */
    const editEdge = (edge: Edge, v: number | null) => commit(withEdge(cellsRef.current, edge, v ?? (edge.startsWith('min') ? 1 : MAX_CELLS)));

    const stopRef = useRef<(() => void) | undefined>(undefined);
    const onDragStart = (edge: Edge, x: number, y: number) => {
        stopRef.current?.();
        const start = cellsRef.current;
        dragRef.current = { edge, x, y, startValue: start[edge], current: start };
        const move = (e: MouseEvent) => {
            const drag = dragRef.current;
            if (!drag) return;
            const rect = gridRef.current?.getBoundingClientRect();
            // Pixels per cell, from the rendered size of the grid area (cells + padding).
            const cellPx = rect && rect.width > 0 ? rect.width * CELL_REM / (MAX_CELLS * CELL_REM + 2 * PADDING_REM) : CELL_REM;
            const horizontal = drag.edge == 'maxWidth' || drag.edge == 'minWidth';
            const delta = horizontal ? (e.clientX - drag.x) / cellPx : (drag.y - e.clientY) / cellPx; // up = deeper
            // Built on the latest state, not the state at drag start, so a limit that was pushed along stays
            // where it was pushed when the knob comes back in (same as releasing and dragging again).
            const next = withEdge(drag.current, drag.edge, Math.round(drag.startValue + delta));
            drag.current = next;
            setLocal(next);
        };
        const finish = (sendIt: boolean) => {
            window.removeEventListener('mousemove', move);
            window.removeEventListener('mouseup', up);
            stopRef.current = undefined;
            const drag = dragRef.current;
            dragRef.current = undefined;
            if (sendIt && drag) commit(drag.current);
            else setLocal(undefined);
        };
        const up = () => finish(true);
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', up);
        stopRef.current = () => finish(false);
    };
    useEffect(() => () => stopRef.current?.(), []);

    // Inputs show the live values.
    const shownMin = (n: number) => (n <= 1 ? null : n);
    const shownMax = (n: number) => (n >= MAX_CELLS ? null : n);

    return (
        <div className={styles.view}>
            <div className={styles.middle}>
                <div className={styles.depthColumn}>
                    <span className={styles.caption}>{translate('ZBL.Editor.DepthCells', 'depth, in cells')}</span>
                    <AnyNumberField width={46} value={shownMin(cells.minDepth)} low={1} high={MAX_CELLS} anyAt="low" onChange={v => editEdge('minDepth', v)} />
                    <span className={styles.toStacked}>{translate('ZBL.Editor.To', 'to')}</span>
                    <AnyNumberField width={46} value={shownMax(cells.maxDepth)} low={1} high={MAX_CELLS} anyAt="high" onChange={v => editEdge('maxDepth', v)} />
                </div>
                <Preview cells={cells} onDragStart={onDragStart} onStep={onStep} onStepDone={() => keySend.flush()} gridRef={gridRef} />
                <div className={styles.spacer} />
            </div>
            <div className={styles.widthRow}>
                <MinToMax minShown={shownMin(cells.minWidth)} maxShown={shownMax(cells.maxWidth)} onMin={v => editEdge('minWidth', v)} onMax={v => editEdge('maxWidth', v)} />
            </div>
            <span className={styles.caption}>{translate('ZBL.Editor.WidthCells', 'width, in cells')}</span>
            {width.noWholeCell || depth.noWholeCell ? (
                <div className={styles.note}>{translate('ZBL.Editor.NoWholeCell', 'The saved size range has no whole-cell lot. Edit it to fix it.')}</div>
            ) : null}
            <Legend />
        </div>
    );
};
