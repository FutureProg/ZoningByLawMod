import { useEffect, useRef, useState } from 'react';
import { Button, FOCUS_DISABLED } from 'cs2/ui';
import { useLocalization } from 'cs2/l10n';
import { AnyNumberField } from 'mods/atoms/AnyNumberField';
import { useByLawItem, useByLawScope, useDebouncedSend } from 'mods/hooks/useByLawItem';
import { readBounds, useHealStaleBounds } from 'mods/hooks/readBounds';
import { BOUNDS_VALUE_DISABLED, ByLawItemType } from 'mods/types';
import { metresToUnit, unitToMetres, useDistanceUnit, useDistanceUnitLabel } from 'mods/utils';
import { CELL_METRES, CELL_REM, MAX_CELLS, useCellRange } from './LotSizeTab';
import { ANY_MAX, Lot, Setbacks, Side, roomLeft, withSetback } from './setbackMath';
import styles from './SetbacksTab.module.scss';

const GRID_REM = MAX_CELLS * CELL_REM + 16; // the grid area, including its 8rem padding
const PADDING_REM = 8;
const REM_PER_METRE = CELL_REM / CELL_METRES;
const GRIP_HIT_REM = 36;
const GRIP_SPREAD_REM = 14; // min and max grips on one edge sit this far either side of its middle

export const TYPES: Record<Side, ByLawItemType> = {
    rear: ByLawItemType.RearSetback,
    front: ByLawItemType.FrontSetback,
    left: ByLawItemType.LeftSetback,
    right: ByLawItemType.RightSetback,
};
const SIDE_LABELS: Record<Side, [string, string]> = {
    rear: ['ZBL.Editor.Rear', 'Rear'],
    front: ['ZBL.Editor.Front', 'Front'],
    left: ['ZBL.Editor.Left', 'Left'],
    right: ['ZBL.Editor.Right', 'Right'],
};
const SIDES: Side[] = ['rear', 'front', 'left', 'right'];
const SIDE_NAMES: Record<Side, string> = { rear: 'Rear', front: 'Front', left: 'Left', right: 'Right' };
/** The axis a side's edge moves along, and the sign that makes its setback grow (screen y points down). */
const AXIS: Record<Side, { axis: 'x' | 'y'; sign: 1 | -1 }> = {
    rear: { axis: 'y', sign: 1 },
    front: { axis: 'y', sign: -1 },
    left: { axis: 'x', sign: 1 },
    right: { axis: 'x', sign: -1 },
};

/** One setback's stored bounds as [min, max] metres (min 0 and max ANY_MAX are Any), plus a sender. */
export const useSetbackRange = (type: ByLawItemType) => {
    const h = useByLawItem(type);
    // Repairs an impossible stored pair such as [5, 0]; a deliberate maximum of 0 is kept (no zeroMaxIsStale here).
    useHealStaleBounds(h.item, h.setValue);
    const b = readBounds(h.item);
    const range: [number, number] = [b.min != undefined && b.min > 0 ? b.min : 0, b.max == undefined ? ANY_MAX : b.max];
    // A maximum of 0 is a real value here (no room at all); -1 is the only open end. Sent together so the game never sees {0,0}.
    const send = (min: number, max: number, cap: number) => h.setValue([min > 0 ? min : BOUNDS_VALUE_DISABLED, max >= cap ? BOUNDS_VALUE_DISABLED : max]);
    return { range, send };
};

type Drag = { side: Side; idx: 0 | 1; x: number; y: number; startValue: number; current: Setbacks };

export const SetbacksTab = () => {
    const { translate } = useLocalization();
    const unit = useDistanceUnit();
    const unitLabel = useDistanceUnitLabel(unit);
    const gridRef = useRef<HTMLDivElement>(null);

    const width = useCellRange(ByLawItemType.LotWidth);
    const depth = useCellRange(ByLawItemType.LotDepth);
    const lots: Record<'large' | 'small', Lot> = {
        large: { w: (width.maxShown ?? MAX_CELLS) * CELL_METRES, d: (depth.maxShown ?? MAX_CELLS) * CELL_METRES },
        small: { w: (width.minShown ?? 1) * CELL_METRES, d: (depth.minShown ?? 1) * CELL_METRES },
    };
    const [which, setWhich] = useState<'large' | 'small'>('large');
    const lot = lots[which];
    /** A setback can't exceed the largest lot's size in its direction. */
    const capOf = (side: Side) => AXIS[side].axis == 'x' ? lots.large.w : lots.large.d;

    const ranges = { rear: useSetbackRange(TYPES.rear), front: useSetbackRange(TYPES.front), left: useSetbackRange(TYPES.left), right: useSetbackRange(TYPES.right) };
    const storedSb: Setbacks = {
        rear: ranges.rear.range, front: ranges.front.range, left: ranges.left.range, right: ranges.right.range,
    };
    // A stored maximum at or beyond the lot is the same as no maximum.
    SIDES.forEach(side => { if (storedSb[side][1] >= capOf(side)) storedSb[side] = [storedSb[side][0], ANY_MAX]; });

    // The setbacks as the user last made them. They stand in for the stored ones until the game reports the same
    // values back (or 2 s pass), so edits made before that round trip build on each other instead of on stale data.
    const [local, setLocal] = useState<Setbacks | undefined>(undefined);
    const sb = local ?? storedSb;
    const sbRef = useRef(sb);
    sbRef.current = sb;
    const latest = useRef({ ranges, storedSb, capOf });
    latest.current = { ranges, storedSb, capOf };
    const dragRef = useRef<Drag | undefined>(undefined);
    const stopRef = useRef<(() => void) | undefined>(undefined);
    const scope = useByLawScope();

    const storedKey = SIDES.map(side => storedSb[side].join(',')).join('|');
    useEffect(() => {
        if (local && !dragRef.current && SIDES.every(side => local[side][0] == storedSb[side][0] && local[side][1] == storedSb[side][1])) setLocal(undefined);
    }, [storedKey]);
    useEffect(() => {
        if (!local || dragRef.current) return;
        const timer = setTimeout(() => setLocal(undefined), 2000);
        return () => clearTimeout(timer);
    }, [local]);

    const sentRef = useRef<Partial<Setbacks>>({});
    useEffect(() => { if (!local) sentRef.current = {}; }, [local]);
    /** Sends each side whose value differs from the stored one (one setValue per side, so one recount per change). */
    const send = (next: Setbacks) => {
        const { ranges: r, storedSb: stored, capOf: cap } = latest.current;
        SIDES.forEach(side => {
            // Compared with what was last sent for the side, so a side isn't sent again while its value is in flight.
            const base = sentRef.current[side] ?? stored[side];
            if (next[side][0] != base[0] || next[side][1] != base[1]) {
                sentRef.current[side] = next[side];
                r[side].send(next[side][0], next[side][1], cap(side));
            }
        });
    };
    // Arrow keys pile up quickly, so they send after a pause; what is sent is whatever the setbacks are by then.
    const keySend = useDebouncedSend<null>(() => send(sbRef.current), scope);
    const setEnd = (side: Side, idx: 0 | 1, metres: number) => {
        const next = withSetback(sbRef.current, side, idx, metres, latest.current.capOf(side));
        sbRef.current = next;
        setLocal(next);
        send(next);
    };

    /** An open maximum is drawn on the same edge as its minimum (the lot edge when that is 0), and a drag of it starts there. */
    const ghostMax = (side: Side, from: Setbacks) => from[side][0];
    const onDragStart = (side: Side, idx: 0 | 1, x: number, y: number) => {
        stopRef.current?.();
        const start = sbRef.current;
        dragRef.current = { side, idx, x, y, startValue: start[side][idx] >= ANY_MAX ? ghostMax(side, start) : start[side][idx], current: start };
        const move = (e: MouseEvent) => {
            const drag = dragRef.current;
            if (!drag) return;
            const rect = gridRef.current?.getBoundingClientRect();
            const pxPerMetre = rect && rect.width > 0 ? rect.width / GRID_REM * REM_PER_METRE : REM_PER_METRE;
            const a = AXIS[drag.side];
            const delta = a.sign * (a.axis == 'x' ? e.clientX - drag.x : e.clientY - drag.y) / pxPerMetre;
            // Built on the latest state so a limit that was pushed along stays pushed within one drag.
            const next = withSetback(drag.current, drag.side, drag.idx, Math.round(drag.startValue + delta), latest.current.capOf(drag.side));
            drag.current = next;
            setLocal(next);
        };
        const finish = (sendIt: boolean) => {
            window.removeEventListener('mousemove', move);
            window.removeEventListener('mouseup', up);
            stopRef.current = undefined;
            const drag = dragRef.current;
            dragRef.current = undefined;
            if (sendIt && drag) { sbRef.current = drag.current; send(drag.current); }
            else setLocal(undefined);
        };
        const up = () => finish(true);
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', up);
        stopRef.current = () => finish(false);
    };
    useEffect(() => () => stopRef.current?.(), []);

    // ----- geometry (metres, lot anchored bottom-left; rear is the top edge) -----
    // Only the MIN setbacks take room away (a max is just an upper limit), so the warning is about them, per lot.
    const room = roomLeft(lot, sb);
    const roomLarge = roomLeft(lots.large, sb);
    const roomSmall = roomLeft(lots.small, sb);
    const badLarge = roomLarge.badX || roomLarge.badY;
    const badSmall = roomSmall.badX || roomSmall.badY;
    const selBad = which == 'large' ? badLarge : badSmall;
    const anyUnsetMax = SIDES.some(side => sb[side][1] >= ANY_MAX);
    const lotTop = (l: Lot) => PADDING_REM + (MAX_CELLS * CELL_METRES - l.d) * REM_PER_METRE;
    const rect = (x: number, y: number, w: number, h: number) => ({
        left: PADDING_REM + x * REM_PER_METRE + 'rem', top: lotTop(lot) + y * REM_PER_METRE + 'rem',
        width: Math.max(0, w) * REM_PER_METRE + 'rem', height: Math.max(0, h) * REM_PER_METRE + 'rem',
    });
    const size = (side: Side) => AXIS[side].axis == 'x' ? lot.w : lot.d;
    // An open maximum is drawn on its minimum's edge (the lot edge when the minimum is 0).
    const effMax = (side: Side) => sb[side][1] >= ANY_MAX ? sb[side][0] : sb[side][1];
    const big = { x: sb.left[0], y: sb.rear[0], w: lot.w - sb.left[0] - sb.right[0], h: lot.d - sb.rear[0] - sb.front[0] };
    const eL = effMax('left'), eR = effMax('right'), eT = effMax('rear'), eB = effMax('front');
    const small = { x: eL, y: eT, w: lot.w - eL - eR, h: lot.d - eT - eB };
    const sharedCorner = small.x + small.w == big.x + big.w && small.y == big.y;
    const lotStyle = (l: Lot, selected: boolean) => ({
        left: PADDING_REM + 'rem', top: lotTop(l) + 'rem', width: l.w * REM_PER_METRE + 'rem', height: l.d * REM_PER_METRE + 'rem',
        opacity: selected ? 1 : 0.4,
    });

    // ----- grips: one per side and end, on the min footprint (idx 0) and the max footprint (idx 1) -----
    const gripPos = (side: Side, idx: 0 | 1) => {
        const f = idx == 0 ? big : small;
        const X = PADDING_REM + f.x * REM_PER_METRE;
        const Y = lotTop(lot) + f.y * REM_PER_METRE;
        const W = f.w * REM_PER_METRE, H = f.h * REM_PER_METRE;
        // Both grips of an edge share one anchor along it (the middle of the max footprint, which lies inside the min
        // one), one either side, so their hit areas never sit on top of each other.
        const anchorX = PADDING_REM + (small.x + small.w / 2) * REM_PER_METRE;
        const anchorY = lotTop(lot) + (small.y + small.h / 2) * REM_PER_METRE;
        const spread = idx == 0 ? -GRIP_SPREAD_REM : GRIP_SPREAD_REM;
        const half = GRIP_HIT_REM / 2;
        if (AXIS[side].axis == 'y') {
            const edgeY = side == 'rear' ? Y : Y + H;
            return { left: anchorX + spread - half, top: edgeY - half, horizontalBar: true };
        }
        const edgeX = side == 'left' ? X : X + W;
        return { left: edgeX - half, top: anchorY + spread - half, horizontalBar: false };
    };

    const stepKey = (side: Side, idx: 0 | 1, key: string) => {
        const a = AXIS[side];
        const dir = a.axis == 'x' ? ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[key] : ({ ArrowUp: -1, ArrowDown: 1 } as Record<string, number>)[key];
        if (dir == undefined) return false;
        const cur = sb[side][idx] >= ANY_MAX ? ghostMax(side, sb) : sb[side][idx];
        const next = withSetback(sbRef.current, side, idx, cur + a.sign * dir, latest.current.capOf(side));
        sbRef.current = next;
        setLocal(next);
        keySend.schedule(null);
        return true;
    };

    // ----- fields (display unit, whole numbers; stored in whole metres) -----
    const toDisplay = (m: number) => Math.round(metresToUnit(m, unit));
    const toMetres = (v: number) => Math.round(unitToMetres(v, unit));
    const field = (side: Side, idx: 0 | 1, invalid: boolean) => {
        const cap = capOf(side);
        const capDisplay = toDisplay(cap);
        const v = sb[side][idx];
        const value = idx == 0 ? (v > 0 ? toDisplay(v) : null) : (v >= ANY_MAX ? null : toDisplay(v));
        return (
            <AnyNumberField
                width={42} value={value} low={0} ariaLabel={translate(`ZBL.Editor.Setback${SIDE_NAMES[side]}${idx == 0 ? 'Min' : 'Max'}`, `${SIDE_NAMES[side]} setback, ${idx == 0 ? 'minimum' : 'maximum'}`) ?? undefined} high={capDisplay} anyAt={idx == 0 ? 'low' : 'high'} invalid={invalid}
                onChange={n => setEnd(side, idx, n == null ? (idx == 0 ? 0 : ANY_MAX) : n >= capDisplay && idx == 1 ? ANY_MAX : toMetres(n))}
            />
        );
    };
    const sideFields = (side: Side, stacked: boolean) => {
        const invalid = AXIS[side].axis == 'x' ? room.badX : room.badY;
        return (
            <div className={stacked ? styles.fieldsStacked : styles.fieldsRow}>
                {stacked ? <span className={styles.sideLabel}>{translate(SIDE_LABELS[side][0], SIDE_LABELS[side][1])}</span> : null}
                <div className={stacked ? styles.pairStacked : styles.pairRow}>
                    {field(side, 0, invalid)}
                    <span className={styles.to}>{translate('ZBL.Editor.To', 'to')}</span>
                    {field(side, 1, false)}
                    <span className={styles.unit}>{unitLabel}</span>
                </div>
            </div>
        );
    };

    const dimText = (l: Lot) => `${l.w} × ${l.d} m`;
    const warnNames = [badLarge ? translate('ZBL.Editor.LargestLot', 'Largest lot') : null, badSmall ? translate('ZBL.Editor.SmallestLot', 'Smallest lot') : null].filter(Boolean).join(' / ');
    const lotButton = (id: 'large' | 'small', labelKey: string, fallback: string, bad: boolean) => (
        <Button
            focusKey={FOCUS_DISABLED}
            aria-pressed={which == id}
            className={[styles.lotButton, which == id ? styles.lotButtonOn : '', bad ? styles.lotButtonBad : ''].filter(Boolean).join(' ')}
            onSelect={() => setWhich(id)}
        >
            <span className={styles.lotButtonLabel}>{translate(labelKey, fallback)}</span>
            <span className={styles.lotButtonCaption}>{dimText(lots[id])}</span>
        </Button>
    );

    return (
        <div className={styles.view}>
            <div className={styles.lotButtons}>
                {lotButton('large', 'ZBL.Editor.LargestLot', 'Largest lot', badLarge)}
                {lotButton('small', 'ZBL.Editor.SmallestLot', 'Smallest lot', badSmall)}
            </div>
            {sideFields('rear', false)}
            <div className={styles.middle}>
                <div className={styles.sideColumn}>{sideFields('left', true)}</div>
                <div className={styles.preview}>
                    <span className={styles.edge}>{translate('ZBL.Editor.Rear', 'rear')}</span>
                    <div className={styles.gridArea} ref={gridRef}>
                        {Array.from({ length: MAX_CELLS }).map((_, r) => (
                            <div key={r} className={styles.cellRow}>
                                {Array.from({ length: MAX_CELLS }).map((_, c) => (
                                    <div key={c} className={styles.cell} style={{ width: CELL_REM + 'rem', height: CELL_REM + 'rem' }}><div className={styles.cellInner} /></div>
                                ))}
                            </div>
                        ))}
                        <div className={[styles.footprintMin, selBad ? styles.footprintBad : ''].filter(Boolean).join(' ')} style={rect(big.x, big.y, big.w, big.h)} />
                        <div
                            className={[styles.footprintMax, anyUnsetMax ? styles.footprintGhost : ''].filter(Boolean).join(' ')}
                            style={rect(small.x, small.y, small.w, small.h)}
                        />
                        {/* min / max tags, kept above the footprints; "min" drops a line when both footprints share a corner */}
                        <div className={styles.tagBox} style={rect(small.x, small.y, small.w, small.h)}>
                            <span className={styles.tag} style={{ top: '3rem' }}>{translate('ZBL.Editor.Max', 'max')}</span>
                        </div>
                        <div className={styles.tagBox} style={rect(big.x, big.y, big.w, big.h)}>
                            <span className={styles.tag} style={{ top: sharedCorner ? '14rem' : '3rem' }}>{translate('ZBL.Editor.Min', 'min')}</span>
                        </div>
                        {/* Lot outlines go over the footprints so they stay visible when a footprint fills the lot. */}
                        <div className={styles.lotLarge} style={lotStyle(lots.large, which == 'large')} />
                        <div className={styles.lotSmall} style={lotStyle(lots.small, which == 'small')} />
                        {SIDES.map(side => ([0, 1] as const).map(idx => {
                            const p = gripPos(side, idx);
                            const label = translate(`ZBL.Editor.Setback${SIDE_NAMES[side]}${idx == 0 ? 'Min' : 'Max'}`, `${SIDE_NAMES[side]} setback, ${idx == 0 ? 'minimum' : 'maximum'}`) ?? '';
                            return (
                                <div
                                    key={side + idx}
                                    role="slider"
                                    tabIndex={0}
                                    aria-label={label}
                                    aria-valuemin={0}
                                    aria-valuemax={capOf(side)}
                                    aria-valuenow={sb[side][idx] >= ANY_MAX ? capOf(side) : sb[side][idx]}
                                    className={styles.gripHit}
                                    style={{ left: p.left + 'rem', top: p.top + 'rem', width: GRIP_HIT_REM + 'rem', height: GRIP_HIT_REM + 'rem' }}
                                    onMouseDown={e => { if (e.button != 0) return; e.preventDefault(); e.stopPropagation(); e.currentTarget.focus(); onDragStart(side, idx, e.clientX, e.clientY); }}
                                    onKeyDown={e => { if (stepKey(side, idx, e.key)) e.preventDefault(); }}
                                    onKeyUp={() => keySend.flush()}
                                    onBlur={() => keySend.flush()}
                                >
                                    <div className={idx == 0 ? styles.gripMin : styles.gripMax} style={p.horizontalBar ? { width: '28rem', height: '8rem' } : { width: '8rem', height: '28rem' }} />
                                </div>
                            );
                        }))}
                    </div>
                    <span className={styles.edge}>{translate('ZBL.Editor.Front', 'front')}</span>
                </div>
                <div className={styles.sideColumn}>{sideFields('right', true)}</div>
            </div>
            {sideFields('front', false)}
            <div className={styles.legend}>
                <span className={styles.legendItem}><span className={styles.swatchMax} />{translate('ZBL.Editor.SmallestBuilding', 'Smallest building (max setbacks)')}</span>
                <span className={styles.legendItem}><span className={styles.swatchMin} />{translate('ZBL.Editor.LargestBuilding', 'Largest building (min setbacks)')}</span>
                <span className={styles.legendItem}><span className={styles.swatchLot} />{translate('ZBL.Editor.Lot', 'Lot')}</span>
            </div>
            {badLarge || badSmall ? (
                <div className={styles.warning} role="alert">
                    {translate('ZBL.Editor.SetbacksNoRoom', 'Minimum setbacks leave no room for a building')}
                    {warnNames ? ` (${warnNames})` : ''}
                </div>
            ) : null}
        </div>
    );
};
