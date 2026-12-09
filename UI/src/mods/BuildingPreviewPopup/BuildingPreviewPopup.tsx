import { useMemo } from 'react';
import { useValue } from 'cs2/api';
import { Button, Scrollable } from 'cs2/ui';
import { useLocalization } from 'cs2/l10n';
import { buildingPreviewList$, imperialDistanceUnit$, isBuildingPreviewOpen$, setBuildingPreviewOpen } from 'mods/bindings';
import { BuildingPreviewItem } from 'mods/types';
import { formatDistance, getDistanceUnit, useDistanceUnitLabel } from 'mods/utils';
import styles from './BuildingPreviewPopup.module.scss';

const PLACEHOLDER_ICON = 'coui://uil/Colored/BuildingGeneric.svg';

export const BuildingPreviewPopup = () => {
    const { translate, unitSettings } = useLocalization();
    const isOpen = useValue(isBuildingPreviewOpen$);
    const buildings = useValue(buildingPreviewList$);
    const imperialUnit = useValue(imperialDistanceUnit$);
    const unitLabel = useDistanceUnitLabel(getDistanceUnit(unitSettings.unitSystem, imperialUnit));

    const rows = useMemo(() => buildings
        .map(b => ({ ...b, displayName: translate(b.titleId, b.prefabName) ?? b.prefabName }))
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
        [buildings, translate]);

    if (!isOpen) {
        return null;
    }

    const landUse = (b: BuildingPreviewItem) => {
        const uses: string[] = [];
        if (b.isResidential) uses.push('Residential');
        if (b.isCommercial) uses.push('Commercial');
        if (b.isOffice) uses.push('Office');
        if (b.isIndustry) uses.push('Industrial');
        return uses.map(u => translate(`ZBL.FlagValues[${u}]`, u)).join(', ');
    };
    const density = (b: BuildingPreviewItem) => {
        const key = b.density == 1 ? 'Low' : b.density == 2 ? 'Medium' : b.density == 4 ? 'High' : null;
        return key ? translate(`ZBL.FlagValues[${key}]`, key) : null;
    };

    return (
        <div className={styles.view}>
            <div className={styles.header}>
                <div className={styles.title}>
                    {translate('ZBL.BuildingPreview[Title]', 'Eligible Buildings')}
                    <span className={styles.count}>{rows.length}</span>
                </div>
                <Button
                    variant='icon'
                    src='Media/Glyphs/Close.svg'
                    className={styles.closeButton}
                    onSelect={() => setBuildingPreviewOpen(false)} />
            </div>
            {rows.length == 0 ? (
                <div className={styles.empty}>
                    {translate('ZBL.BuildingPreview[Empty]', 'No buildings match this bylaw yet.')}
                </div>
            ) : (
                <Scrollable className={styles.list} vertical trackVisibility='always'>
                    {rows.map(b => {
                        const stats = [
                            `${b.lotWidth} × ${b.lotDepth}`,
                            b.height > 0 ? formatDistance(b.height, unitSettings.unitSystem, imperialUnit, unitLabel) : null,
                            landUse(b),
                            density(b)
                        ].filter(s => !!s);
                        return (
                            <div className={styles.row} key={`${b.entity.index}:${b.entity.version}`}>
                                <img className={styles.thumbnail} src={b.thumbnail || PLACEHOLDER_ICON} />
                                <div className={styles.details}>
                                    <div className={styles.name}>{b.displayName}</div>
                                    <div className={styles.stats}>{stats.join('  ·  ')}</div>
                                </div>
                            </div>
                        );
                    })}
                </Scrollable>
            )}
        </div>
    );
};
