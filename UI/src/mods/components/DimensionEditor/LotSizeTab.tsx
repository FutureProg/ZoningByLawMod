import { useLocalization } from 'cs2/l10n';
import { AnyNumberField } from 'mods/atoms/AnyNumberField';
import { useByLawItem } from 'mods/hooks/useByLawItem';
import { BOUNDS_VALUE_DISABLED, ByLawItemType } from 'mods/types';
import styles from './LotSizeTab.module.scss';

/** A zoning cell is 8 m; lot width and depth are stored in metres. */
export const CELL_METRES = 8;
export const MAX_CELLS = 6;

type Range = { min: number; max: number }; // in cells

/** Reads a stored metre range as cells (undefined end = Any). */
const useCellRange = (type: ByLawItemType) => {
    const h = useByLawItem(type);
    const b = h.item?.valueBounds1;
    const toCells = (m: number | undefined) => (m == undefined || m == BOUNDS_VALUE_DISABLED) ? undefined : Math.round(m / CELL_METRES);
    const min = toCells(b?.min);
    const max = toCells(b?.max);
    const send = (newMin: number | undefined, newMax: number | undefined) => {
        const toStored = (c: number | undefined) => c == undefined ? BOUNDS_VALUE_DISABLED : c * CELL_METRES;
        h.setValue([toStored(newMin), toStored(newMax)]);
    };
    return { min, max, send };
};

const FieldPair = ({ label, range, showCaptions }: { label: string; range: ReturnType<typeof useCellRange>; showCaptions?: boolean }) => {
    const { translate } = useLocalization();
    // 1 cell minimum and 6 cell maximum mean "Any".
    const minShown = range.min == undefined || range.min <= 1 ? null : range.min;
    const maxShown = range.max == undefined || range.max >= MAX_CELLS ? null : range.max;
    return (
        <div className={styles.pair}>
            <label className={styles.pairLabel}>{label}</label>
            <div className={styles.fields}>
                <AnyNumberField
                    caption={showCaptions ? (translate('ZBL.Editor.Min', 'Min') ?? 'Min') : undefined}
                    value={minShown} low={1} high={MAX_CELLS} anyAt="low"
                    onChange={v => {
                        // Keep min <= max.
                        const newMin = v ?? undefined;
                        const max = maxShown ?? undefined;
                        range.send(newMin, max != undefined && newMin != undefined && newMin > max ? newMin : max);
                    }}
                />
                <AnyNumberField
                    caption={showCaptions ? (translate('ZBL.Editor.Max', 'Max') ?? 'Max') : undefined}
                    value={maxShown} low={1} high={MAX_CELLS} anyAt="high"
                    onChange={v => {
                        const newMax = v ?? undefined;
                        const min = minShown ?? undefined;
                        range.send(min != undefined && newMax != undefined && newMax < min ? newMax : min, newMax);
                    }}
                />
            </div>
        </div>
    );
};

/** Top-down 6 x 6 preview of 8 m cells; lots are anchored bottom-left, with the front of the parcel at the bottom. */
const Preview = ({ width, depth }: { width: Range; depth: Range }) => {
    const cell = 24; // rem
    const cells = Array.from({ length: MAX_CELLS });
    return (
        <div className={styles.preview} style={{ width: cell * MAX_CELLS + 'rem', height: cell * MAX_CELLS + 'rem' }}>
            {cells.map((_, r) => (
                <div key={r} className={styles.cellRow}>
                    {cells.map((_, c) => <div key={c} className={styles.cell} style={{ width: cell + 'rem', height: cell + 'rem' }} />)}
                </div>
            ))}
            <div className={styles.largest} style={{ width: width.max * cell + 'rem', height: depth.max * cell + 'rem' }} />
            <div className={styles.smallest} style={{ width: width.min * cell + 'rem', height: depth.min * cell + 'rem' }} />
        </div>
    );
};

export const LotSizeTab = () => {
    const { translate } = useLocalization();
    const width = useCellRange(ByLawItemType.LotWidth);
    const depth = useCellRange(ByLawItemType.LotDepth);

    const clampCells = (c: number | undefined, fallback: number) => Math.min(MAX_CELLS, Math.max(1, c ?? fallback));
    const widthRange = { min: clampCells(width.min, 1), max: clampCells(width.max, MAX_CELLS) };
    const depthRange = { min: clampCells(depth.min, 1), max: clampCells(depth.max, MAX_CELLS) };

    return (
        <div className={styles.view}>
            <Preview width={widthRange} depth={depthRange} />
            <div className={styles.controls}>
                <FieldPair showCaptions label={translate('ZBL.Editor.Width', 'Width') ?? 'Width'} range={width} />
                <FieldPair label={translate('ZBL.Editor.Depth', 'Depth') ?? 'Depth'} range={depth} />
                <div className={styles.hint}>{translate('ZBL.Editor.CellsHint', 'Measured in cells (8 m).')}</div>
            </div>
        </div>
    );
};
