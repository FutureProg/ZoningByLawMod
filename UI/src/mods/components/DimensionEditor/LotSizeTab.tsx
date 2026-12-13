import { useLocalization } from 'cs2/l10n';
import { AnyNumberField } from 'mods/atoms/AnyNumberField';
import { useByLawItem } from 'mods/hooks/useByLawItem';
import { readBounds } from 'mods/hooks/readBounds';
import { BOUNDS_VALUE_DISABLED, ByLawItemType } from 'mods/types';
import styles from './LotSizeTab.module.scss';

/** A zoning cell is 8 m; lot width and depth are stored in metres. */
export const CELL_METRES = 8;
export const MAX_CELLS = 6;
const CELL_REM = 32;

type Range = { min: number; max: number }; // in cells

/** Reads a stored metre range as cells (undefined end = Any), and sends cell values back as metres. */
const useCellRange = (type: ByLawItemType) => {
    const h = useByLawItem(type);
    const b = readBounds(h.item);
    const toCells = (m: number | undefined) => m == undefined ? undefined : Math.round(m / CELL_METRES);
    const min = toCells(b.min);
    const max = toCells(b.max);
    const send = (newMin: number | undefined, newMax: number | undefined) => {
        const toStored = (c: number | undefined) => c == undefined ? BOUNDS_VALUE_DISABLED : c * CELL_METRES;
        h.setValue([toStored(newMin), toStored(newMax)]);
    };
    // 1 cell minimum and 6 cell maximum mean "Any".
    return {
        minShown: min == undefined || min <= 1 ? null : min,
        maxShown: max == undefined || max >= MAX_CELLS ? null : max,
        send,
    };
};

/** "[min] to [max]" for one dimension. Keeps min <= max by pulling the other end along. */
const MinToMax = ({ range }: { range: ReturnType<typeof useCellRange> }) => {
    const { translate } = useLocalization();
    const { minShown, maxShown, send } = range;
    return (
        <>
            <AnyNumberField width={46} value={minShown} low={1} high={MAX_CELLS} anyAt="low"
                onChange={v => send(v ?? undefined, v != null && maxShown != null && v > maxShown ? v : maxShown ?? undefined)} />
            <span className={styles.to}>{translate('ZBL.Editor.To', 'to')}</span>
            <AnyNumberField width={46} value={maxShown} low={1} high={MAX_CELLS} anyAt="high"
                onChange={v => send(v != null && minShown != null && v < minShown ? v : minShown ?? undefined, v ?? undefined)} />
        </>
    );
};

/** Top-down 6 x 6 preview of 8 m cells; lots are anchored bottom-left, with the front of the parcel at the bottom. */
const Preview = ({ width, depth }: { width: Range; depth: Range }) => {
    const { translate } = useLocalization();
    const cells = Array.from({ length: MAX_CELLS });
    return (
        <div className={styles.preview}>
            <div className={styles.edge}>{translate('ZBL.Editor.Rear', 'rear')}</div>
            <div className={styles.gridArea}>
                {cells.map((_, r) => (
                    <div key={r} className={styles.cellRow}>
                        {cells.map((_, c) => (
                            <div key={c} className={styles.cell} style={{ width: CELL_REM + 'rem', height: CELL_REM + 'rem' }}>
                                <div className={styles.cellInner} />
                            </div>
                        ))}
                    </div>
                ))}
                <div className={styles.largest} style={{ width: width.max * CELL_REM + 'rem', height: depth.max * CELL_REM + 'rem' }} />
                <div className={styles.smallest} style={{ width: width.min * CELL_REM + 'rem', height: depth.min * CELL_REM + 'rem' }} />
            </div>
            <div className={styles.edge}>{translate('ZBL.Editor.Front', 'front')}</div>
        </div>
    );
};

export const LotSizeTab = () => {
    const { translate } = useLocalization();
    const width = useCellRange(ByLawItemType.LotWidth);
    const depth = useCellRange(ByLawItemType.LotDepth);

    const widthRange = { min: width.minShown ?? 1, max: width.maxShown ?? MAX_CELLS };
    const depthRange = { min: depth.minShown ?? 1, max: depth.maxShown ?? MAX_CELLS };

    return (
        <div className={styles.view}>
            <div className={styles.middle}>
                <div className={styles.depthColumn}>
                    <span className={styles.caption}>{translate('ZBL.Editor.DepthCells', 'depth, in cells')}</span>
                    <AnyNumberField width={46} value={depth.minShown} low={1} high={MAX_CELLS} anyAt="low"
                        onChange={v => depth.send(v ?? undefined, v != null && depth.maxShown != null && v > depth.maxShown ? v : depth.maxShown ?? undefined)} />
                    <span className={styles.toStacked}>{translate('ZBL.Editor.To', 'to')}</span>
                    <AnyNumberField width={46} value={depth.maxShown} low={1} high={MAX_CELLS} anyAt="high"
                        onChange={v => depth.send(v != null && depth.minShown != null && v < depth.minShown ? v : depth.minShown ?? undefined, v ?? undefined)} />
                </div>
                <Preview width={widthRange} depth={depthRange} />
                <div className={styles.spacer} />
            </div>
            <div className={styles.widthRow}>
                <MinToMax range={width} />
            </div>
            <span className={styles.caption}>{translate('ZBL.Editor.WidthCells', 'width, in cells')}</span>
        </div>
    );
};
