import { useEffect, useRef, useState } from 'react';
import { Tooltip } from 'cs2/ui';
import { useLocalization } from 'cs2/l10n';
import { AnyNumberField } from 'mods/atoms/AnyNumberField';
import { useByLawItem, useByLawScope, useDebouncedSend } from 'mods/hooks/useByLawItem';
import { readBounds, useHealStaleBounds } from 'mods/hooks/readBounds';
import { BOUNDS_VALUE_DISABLED, ByLawItemType } from 'mods/types';
import { metresToUnit, unitToMetres, useDistanceUnit, useDistanceUnitLabel } from 'mods/utils';
import { CELL_METRES, MAX_CELLS, useCellRange } from './LotSizeTab';
import { TYPES as SETBACK_TYPES, useSetbackRange } from './SetbacksTab';
import { GRIP_BAR_LONG_REM, GRIP_BAR_THICK_REM, GRIP_HIT_REM } from './gripGeometry';
import { HeightRange, MAX_HEIGHT_M, heightToPos, posToHeight, snapHeight, stepHeight, storeys, withHeight } from './heightMath';
import { SCENE_H, SCENE_W, buildScene, LandmarkId } from './heightScene';
import styles from './HeightTab.module.scss';

let nextInstance = 0; // gives each tab instance its own gradient ids
const TRACK_REM = 316;
const TRACK_INSET_REM = (SCENE_W - TRACK_REM) / 2;
const TICKS_M = [3, 10, 30, 100, 300, 830];

/** The height constraint's stored bounds as [min, max] metres (min 0 and max 830 are Any), plus a sender. */
const useHeightRange = () => {
    const h = useByLawItem(ByLawItemType.Height);
    // Repairs an impossible stored pair such as [5, 0]; a deliberate maximum of 0 is kept.
    useHealStaleBounds(h.item, h.setValue);
    const b = readBounds(h.item);
    const range: HeightRange = [b.min != undefined && b.min > 0 ? Math.min(b.min, MAX_HEIGHT_M) : 0, b.max == undefined ? MAX_HEIGHT_M : Math.min(b.max, MAX_HEIGHT_M)];
    // Sent together, as explicit bounds, so the game never sees its {0, 0} default.
    const send = (r: HeightRange) => h.setValue([r[0] > 0 ? r[0] : BOUNDS_VALUE_DISABLED, r[1] >= MAX_HEIGHT_M ? BOUNDS_VALUE_DISABLED : r[1]]);
    return { range, send };
};

type Drag = { idx: 0 | 1; offset: number; current: HeightRange };

export const HeightTab = () => {
    const { translate } = useLocalization();
    const t = (key: string, fallback: string) => translate(key, fallback) ?? fallback;
    const unit = useDistanceUnit();
    const unitLabel = useDistanceUnitLabel(unit);
    const trackRef = useRef<HTMLDivElement>(null);
    const uid = useRef('zbl-h' + (++nextInstance));

    const stored = useHeightRange();
    const width = useCellRange(ByLawItemType.LotWidth);
    const depth = useCellRange(ByLawItemType.LotDepth);
    const rear = useSetbackRange(SETBACK_TYPES.rear);
    const front = useSetbackRange(SETBACK_TYPES.front);
    const left = useSetbackRange(SETBACK_TYPES.left);
    const right = useSetbackRange(SETBACK_TYPES.right);

    // The range as the user last made it. It stands in for the stored range until the game reports the same
    // value back (or 2 s pass), so edits made before that round trip build on each other instead of on stale data.
    const [local, setLocal] = useState<HeightRange | undefined>(undefined);
    const range = local ?? stored.range;
    const rangeRef = useRef(range);
    rangeRef.current = range;
    const latest = useRef({ stored });
    latest.current = { stored };
    const dragRef = useRef<Drag | undefined>(undefined);
    const stopRef = useRef<(() => void) | undefined>(undefined);
    const scope = useByLawScope();

    const storedKey = stored.range.join(',');
    useEffect(() => {
        if (local && !dragRef.current && local[0] == stored.range[0] && local[1] == stored.range[1]) setLocal(undefined);
    }, [storedKey]);
    useEffect(() => {
        if (!local || dragRef.current) return;
        const timer = setTimeout(() => setLocal(undefined), 2000);
        return () => clearTimeout(timer);
    }, [local]);

    const sendRange = (next: HeightRange) => {
        const cur = latest.current.stored.range;
        if (next[0] != cur[0] || next[1] != cur[1]) latest.current.stored.send(next);
    };
    // Arrow keys pile up quickly, so they send after a pause; the value sent is whatever the range is by then.
    const keySend = useDebouncedSend<null>(() => sendRange(rangeRef.current), scope);
    const setEnd = (idx: 0 | 1, metres: number) => {
        const next = withHeight(rangeRef.current, idx, metres);
        rangeRef.current = next;
        setLocal(next);
        sendRange(next);
    };

    const onDragStart = (idx: 0 | 1, clientX: number) => {
        stopRef.current?.();
        const rect = trackRef.current?.getBoundingClientRect();
        const start = rangeRef.current;
        // Keep the knob under the pointer where it was grabbed, instead of jumping its centre there.
        const centre = rect ? rect.left + heightToPos(start[idx]) * rect.width : clientX;
        dragRef.current = { idx, offset: centre - clientX, current: start };
        const move = (e: MouseEvent) => {
            const drag = dragRef.current;
            const r = trackRef.current?.getBoundingClientRect();
            if (!drag || !r || r.width <= 0) return;
            const u = Math.max(0, Math.min(1, (e.clientX + drag.offset - r.left) / r.width));
            // Built on the latest drag state, so an end that was pushed along stays pushed.
            const next = withHeight(drag.current, drag.idx, snapHeight(posToHeight(u)));
            drag.current = next;
            setLocal(next);
        };
        const finish = (send: boolean) => {
            window.removeEventListener('mousemove', move);
            window.removeEventListener('mouseup', up);
            window.removeEventListener('blur', lost);
            stopRef.current = undefined;
            const drag = dragRef.current;
            dragRef.current = undefined;
            if (send && drag) { rangeRef.current = drag.current; sendRange(drag.current); }
            else setLocal(undefined);
        };
        const up = () => finish(true);
        const lost = () => finish(true); // the window lost focus mid-drag, so no mouseup will come
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', up);
        window.addEventListener('blur', lost);
        stopRef.current = () => finish(false);
    };
    useEffect(() => () => stopRef.current?.(), []);

    const stepKey = (idx: 0 | 1, key: string) => {
        const dir = ({ ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 } as Record<string, number>)[key];
        const to = key == 'Home' ? 0 : key == 'End' ? MAX_HEIGHT_M : dir == undefined ? undefined : snapHeight(rangeRef.current[idx] + dir * stepHeight(rangeRef.current[idx], dir));
        if (to == undefined) return false;
        const next = withHeight(rangeRef.current, idx, to);
        rangeRef.current = next;
        setLocal(next);
        keySend.schedule(null);
        return true;
    };

    // ----- display (whole metres stored; fields and labels follow the game's unit) -----
    const toDisplay = (m: number) => Math.round(metresToUnit(m, unit));
    const toMetres = (v: number) => Math.round(unitToMetres(v, unit));
    const fmt = (m: number) => `${toDisplay(m)} ${unitLabel}`;
    const unsetMin = range[0] <= 0;
    const unsetMax = range[1] >= MAX_HEIGHT_M;
    const capDisplay = toDisplay(MAX_HEIGHT_M);

    const field = (idx: 0 | 1) => {
        const v = range[idx];
        const isAny = idx == 0 ? v <= 0 : v >= MAX_HEIGHT_M;
        return (
            <AnyNumberField
                width={52} value={isAny ? null : toDisplay(v)} low={0} high={capDisplay} anyAt={idx == 0 ? 'low' : 'high'}
                ariaLabel={idx == 0 ? t('ZBL.Editor.HeightMin', 'Minimum height') : t('ZBL.Editor.HeightMax', 'Maximum height')}
                onChange={n => setEnd(idx, n == null ? (idx == 0 ? 0 : MAX_HEIGHT_M) : idx == 1 && n >= capDisplay ? MAX_HEIGHT_M : n > 0 ? Math.max(1, toMetres(n)) : 0)}
            />
        );
    };

    // ----- scene: the largest building follows the largest lot and the minimum setbacks -----
    const lotLarge = { w: (width.maxShown ?? MAX_CELLS) * CELL_METRES, d: (depth.maxShown ?? MAX_CELLS) * CELL_METRES };
    const lotSmall = { w: (width.minShown ?? 1) * CELL_METRES, d: (depth.minShown ?? 1) * CELL_METRES };
    const names: Record<LandmarkId, string> = {
        person: t('ZBL.Editor.LandmarkPerson', 'Person'),
        house: t('ZBL.Editor.LandmarkHouse', 'House'),
        tenStorey: t('ZBL.Editor.LandmarkTenStorey', '10-storey'),
        bigBen: t('ZBL.Editor.LandmarkBigBen', 'Big Ben'),
        eiffel: t('ZBL.Editor.LandmarkEiffel', 'Eiffel Tower'),
        cn: t('ZBL.Editor.LandmarkCn', 'CN Tower'),
        burj: t('ZBL.Editor.LandmarkBurj', 'Burj Khalifa'),
    };
    const scene = buildScene({
        minM: range[0], maxM: range[1], lotLarge, lotSmall,
        setbacks: { left: left.range[0], right: right.range[0], front: front.range[0], rear: rear.range[0] },
        fmt, fmtAxis: (m: number) => String(toDisplay(m)), anyText: t('ZBL.Editor.Any', 'Any'), streetText: t('ZBL.Editor.Street', 'street'), names,
    });

    // ----- caption in storeys -----
    const sw = (n: number) => (n == 1 ? t('ZBL.Editor.StoreyOne', '1 storey') : t('ZBL.Editor.StoreysN', '{0} storeys').replace('{0}', String(n)));
    let caption: string;
    if (range[1] == 0 && unsetMin) caption = t('ZBL.Editor.HeightNone', 'No buildings fit (maximum 0)');
    else if (unsetMin && unsetMax) caption = t('ZBL.Editor.HeightNoLimits', 'No minimum or maximum height');
    else if (unsetMin) caption = t('ZBL.Editor.HeightUpTo', 'Up to about {0}').replace('{0}', sw(storeys(range[1])));
    else if (unsetMax) caption = t('ZBL.Editor.HeightAtLeast', 'At least about {0}').replace('{0}', sw(storeys(range[0])));
    else if (storeys(range[0]) == storeys(range[1])) caption = t('ZBL.Editor.HeightAbout', 'About {0}').replace('{0}', sw(storeys(range[0])));
    else caption = t('ZBL.Editor.HeightAboutRange', 'About {0} to {1}').replace('{0}', String(storeys(range[0]))).replace('{1}', sw(storeys(range[1])));

    const posMin = heightToPos(range[0]) * TRACK_REM;
    const posMax = heightToPos(range[1]) * TRACK_REM;
    // Two knobs on one spot: the minimum is on top at the far end (so it can be pulled back), otherwise the maximum.
    const minOnTop = range[0] == range[1] && range[0] > 100;
    const knob = (idx: 0 | 1) => {
        const v = range[idx];
        const isAny = idx == 0 ? v <= 0 : v >= MAX_HEIGHT_M;
        const label = idx == 0 ? t('ZBL.Editor.HeightMin', 'Minimum height') : t('ZBL.Editor.HeightMax', 'Maximum height');
        return (
            <div
                key={idx}
                role="slider"
                tabIndex={0}
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={MAX_HEIGHT_M}
                aria-valuenow={v}
                aria-valuetext={isAny ? t('ZBL.Editor.Any', 'Any') : fmt(v)}
                className={styles.knobHit}
                style={{ left: TRACK_INSET_REM + heightToPos(v) * TRACK_REM - GRIP_HIT_REM / 2 + 'rem', zIndex: idx == 0 ? (minOnTop ? 3 : 1) : 2 }}
                onMouseDown={e => { if (e.button != 0) return; e.preventDefault(); e.stopPropagation(); e.currentTarget.focus(); onDragStart(idx, e.clientX); }}
                onKeyDown={e => { if (stepKey(idx, e.key)) e.preventDefault(); }}
                onKeyUp={() => keySend.flush()}
                onBlur={() => keySend.flush()}
            >
                <div className={idx == 0 ? styles.knobMin : styles.knobMax} style={{ width: GRIP_BAR_THICK_REM + 'rem', height: GRIP_BAR_LONG_REM + 'rem' }} />
            </div>
        );
    };

    return (
        <div className={styles.view}>
            <div className={styles.fields}>
                {field(0)}
                <span className={styles.to}>{t('ZBL.Editor.To', 'to')}</span>
                {field(1)}
                <span className={styles.unit}>{unitLabel}</span>
            </div>
            <div className={styles.scene} style={{ width: SCENE_W + 'rem', height: SCENE_H + 'rem' }}>
                <svg width={SCENE_W + 'rem'} height={SCENE_H + 'rem'} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} className={styles.svg}>
                    <defs>
                        {scene.shapes.map((s, i) => s.kind == 'poly' && s.fade ? (
                            <linearGradient key={i} id={`${uid.current}-fade-${i}`} gradientUnits="userSpaceOnUse" x1={s.fade.a[0]} y1={s.fade.a[1]} x2={s.fade.b[0]} y2={s.fade.b[1]}>
                                <stop offset="0" stopColor={s.fill} stopOpacity={1} />
                                <stop offset="1" stopColor={s.fill} stopOpacity={0} />
                            </linearGradient>
                        ) : null)}
                    </defs>
                    {scene.shapes.map((s, i) => s.kind == 'poly'
                        ? <polygon key={i} points={s.pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')} fill={s.fade ? `url(#${uid.current}-fade-${i})` : s.fill} fillOpacity={s.opacity ?? 1} />
                        : <circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill={s.fill} fillOpacity={s.opacity ?? 1} />)}
                </svg>
                {scene.labels.map((l, i) => (
                    <div key={i} className={styles.sceneLabel} style={{ left: l.x + 'rem', top: l.y + 'rem', width: l.w + 'rem', textAlign: l.align, fontSize: l.size + 'rem', color: l.color }}>{l.text}</div>
                ))}
            </div>
            <div className={styles.slider} style={{ width: SCENE_W + 'rem' }}>
                <div className={styles.track} ref={trackRef} style={{ left: TRACK_INSET_REM + 'rem', width: TRACK_REM + 'rem' }} />
                <div className={styles.fillMin} style={{ left: TRACK_INSET_REM + 'rem', width: posMin + 'rem' }} />
                <div className={styles.fillMax} style={{ left: TRACK_INSET_REM + posMin + 'rem', width: Math.max(0, posMax - posMin) + 'rem' }} />
                {TICKS_M.map(m => (
                    <span key={m} className={styles.tick} style={{ left: TRACK_INSET_REM + heightToPos(m) * TRACK_REM - 24 + 'rem' }}>
                        <span className={styles.tickMark} />{fmt(m)}
                    </span>
                ))}
                {knob(0)}
                {knob(1)}
            </div>
            <Tooltip tooltip={t('ZBL.Editor.StoreyTip', '1 storey is about 3 m')} direction="up">
                <div className={styles.caption}>{caption}</div>
            </Tooltip>
            <div className={styles.legend}>
                <span className={styles.legendItem}><span className={styles.swatchMin} />{t('ZBL.Editor.HeightMin', 'Minimum height')}</span>
                <span className={styles.legendItem}><span className={styles.swatchMax} />{t('ZBL.Editor.HeightMax', 'Maximum height')}</span>
            </div>
        </div>
    );
};
