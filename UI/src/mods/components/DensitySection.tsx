import { ToggleRowSection } from './ToggleRowSection';
import { ByLawItemType, ByLawPropertyOperator } from 'mods/types';
import styles from './DensitySection.module.scss';

// Density option values (flags), matching BuildingDensity on the game side.
const LOW = 1, MEDIUM = 2, HIGH = 4;
const ORDER = [LOW, MEDIUM, HIGH];
const SELECTED_COLOR = '#1e83aa';

// Building icons in three sizes: a grey layer for the windows and a lighter layer for the outline (64x64).
const ICONS: Record<number, { grey: string; white: string }> = {
    [LOW]: {
        grey: 'M30.5 36v6h-6v-6h6Zm9 0v6h-6v-6h6Z',
        white: 'M29 44h6v9h-6zM46 36v20H18V36c0-2.76 2.24-5 5-5h18c2.76 0 5 2.24 5 5Zm-3 0c0-1.097-.903-2-2-2H23c-1.097 0-2 .903-2 2v17h22V36Z',
    },
    [MEDIUM]: {
        grey: 'M35 30v9h-6v-9h6Zm9 0v9h-6v-9h6Zm-18 0v9h-6v-9h6Z',
        white: 'M51 23v33H13V23c0-2.76 2.24-5 5-5h28c2.76 0 5 2.24 5 5Zm-3 0c0-1.097-.903-2-2-2H18c-1.097 0-2 .903-2 2v30h32V23ZM29 44h6v9h-6z',
    },
    [HIGH]: {
        grey: 'M30.5 30v9h-6v-9h6Zm9 0v9h-6v-9h6Zm9 0v9h-6v-9h6Zm-27 0v9h-6v-9h6Zm9-14v9h-6v-9h6Zm9 0v9h-6v-9h6Zm9 0v9h-6v-9h6Zm-27 0v9h-6v-9h6Z',
        white: 'M29 44h6v9h-6zM56 13v43H8V13c0-2.76 2.24-5 5-5h38c2.76 0 5 2.24 5 5Zm-3 0c0-1.097-.903-2-2-2H13c-1.097 0-2 .903-2 2v40h42V13Z',
    },
};

const DensityIcon = ({ value }: { value: number }) => {
    const icon = ICONS[value];
    if (!icon) return null;
    return (
        <svg viewBox="0 0 64 64" className={styles.icon}>
            <path d={icon.grey} fill="#d4d4d4" fillRule="evenodd" />
            <path d={icon.white} fill="#f4f4f4" fillRule="evenodd" />
        </svg>
    );
};

export const DensitySection = () => (
    <ToggleRowSection
        itemType={ByLawItemType.Density}
        labelKey="ZBL.ByLawItemType[Density]"
        order={ORDER}
        operatorOrder={[ByLawPropertyOperator.AtLeastOne, ByLawPropertyOperator.IsNot]}
        selectedColor={() => SELECTED_COLOR}
        renderIcon={v => <DensityIcon value={v} />}
        disabledKey="ZBL.Editor.SelectDensityFirst"
        disabledFallback="Select a density first"
    />
);
