import { Scrollable } from 'cs2/ui';
import styles from './ByLawEditorView.module.scss';
import { useValue } from 'cs2/api';
import { byLawFields$, selectedByLawColor$, selectedByLawData$, selectedByLawName$, setByLawData, setByLawName, setByLawZoneColor, toggleByLawItemEnabled } from 'mods/bindings';
import { ByLawItem, ByLawItemType } from 'mods/types';
import { ConstraintListItem } from 'mods/components/ConstraintListItem/ConstraintListItem';
import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import { TextInputTheme } from 'mods/components/TextInput/TextInput';
import classNames from 'classnames';
import { VanillaComponentResolver } from 'vanillacomponentresolver';
import { Color, Entity } from 'cs2/bindings';
import * as utils from 'mods/utils';
import { useLocalization } from 'cs2/l10n';
import { LandUseSection } from 'mods/components/LandUseSection';
import { DensitySection } from 'mods/components/DensitySection';
import { AssetStyleSection } from 'mods/components/AssetStyleSection';
import { DimensionEditor, TabId } from 'mods/components/DimensionEditor/DimensionEditor';
import { ParkingSection } from 'mods/components/ParkingSection';
import { PollutionSection } from 'mods/components/PollutionSection';

interface _Props {
    searchQuery?: string;
    selectedByLaw: Entity;
}

/** Constraint keys that have their own controls above, so they are left out of "Other constraints". */
const EDITED_ELSEWHERE = [
    'Uses', 'LandUse', 'Density', 'AssetStyle', 'AssetPack', 'Theme',
    'LotWidth', 'LotDepth', 'FrontSetback', 'RearSetback', 'LeftSetback', 'RightSetback', 'Height',
    'Parking', 'AirPollutionLevel', 'GroundPollutionLevel', 'NoisePollutionLevel',
];

export const ByLawEditorView = ({ searchQuery, selectedByLaw } : _Props) => {
    let byLawData = useValue(selectedByLawData$);
    let byLawName = useValue(selectedByLawName$);
    let byLawColor = useValue(selectedByLawColor$);
    let [_byLawName, set_ByLawName] = useState(byLawName);
    let [colorText, setColorText] = useState(utils.rgbaToHex(byLawColor[0]));
    let {translate} = useLocalization();
    let fieldData = Object.fromEntries(useValue(byLawFields$).map(fd => [fd.Key, fd.Value]));

    useEffect(() => {
        set_ByLawName(byLawName);
    }, [byLawName]);
    useEffect(() => {
        setColorText(utils.rgbaToHex(byLawColor[0]));
    }, [byLawColor[0]]);


    let onNameChange = ({ target }: ChangeEvent<HTMLInputElement>) => {
        setByLawName(target.value);
    }

    let onColorChange = (col: Color) => {
        setByLawZoneColor(col, byLawColor[1]);
    }
    let onColorChangeHex = ({ target }: ChangeEvent<HTMLInputElement>) => {
        let hex = target.value;
        try {
            let newColor = utils.hexToRGBA(hex);
            onColorChange(newColor);
        } catch {
            // Was an error converting to hex, so ignoring the change
        }
    }

    let onConstraintUpdate = (newItemValue: ByLawItem) => {
        if (selectedByLaw.index <= 0) {
            return;
        }
        let nByLawData = utils.deepCopy(byLawData);
        let itemData = nByLawData.blocks[0].itemData;
        nByLawData.blocks[0].itemData = itemData.map(item => item.byLawItemType == newItemValue.byLawItemType ? newItemValue : item);
        setByLawData(nByLawData);
    }
    let onChangeConstraintEnabled = (newEnabledValue: boolean, itemType: ByLawItemType) => {
        // if (selectedByLaw.index <= 0) {
        //     return;
        // }
        // let nByLawData = utils.deepCopy(byLawData);
        // if (newEnabledValue) {
        //     nByLawData.blocks[0].itemData.push({
        //         ...utils.GetDefaultByLawItem(),
        //         byLawItemType: itemType,
        //         itemCategory: utils.getItemCategories(itemType),
        //         constraintType: utils.getConstraintTypes(itemType)[0],
        //         propertyOperator: utils.getDefaultPropertyOperator(itemType)
        //     });
        // } else {
        //     nByLawData.blocks[0].itemData = nByLawData.blocks[0].itemData.filter((item) => item.byLawItemType != itemType);
        // }
        // setByLawData(nByLawData);
        toggleByLawItemEnabled(itemType);
    }    

    let items = byLawData.blocks != null ? byLawData.blocks[0].itemData : [];
    let itemMap = useMemo(() =>
        Object.fromEntries(
            items.map((item) => [ByLawItemType[item.byLawItemType].toString(), item])
        )
        , [items, fieldData]);
    
    const readableName = (key: string) => (key == 'Uses' ? 'LandUse' : key).split(/(?<![A-Z])(?=[A-Z])/).join(' ');
    let listItems = Object.entries(fieldData)
        .filter(([key]) => !EDITED_ELSEWHERE.includes(key)) // Edited in their own sections
        .filter(([key, field]) => !searchQuery
            || readableName(key).toUpperCase().indexOf(searchQuery.toUpperCase()) >= 0
            || (translate(field.label, field.label) ?? '').toUpperCase().indexOf(searchQuery.toUpperCase()) >= 0)
        // .filter(([key, readableName]) => key != 'AssetPack') // TODO: Remove when AssetPacks are ready
        .map(([key, field]) => {
            const itemType = key == 'Uses' ? ByLawItemType.LandUse : ByLawItemType[key as keyof typeof ByLawItemType];
            return (
                <ConstraintListItem
                    key={key}
                    fieldData={field}
                    itemType={itemType}
                    value={itemMap[key == 'Uses'? 'LandUse' : key] || undefined}
                    onValueChange={onConstraintUpdate}
                    onChangeConstraintEnabled={onChangeConstraintEnabled}
                />
            );
        });    
    if (selectedByLaw.index <= 0 || byLawData.blocks == null) {
        return (<></>);
    }
    const matches = (...labels: string[]) => !searchQuery || labels.some(l => l.toUpperCase().indexOf(searchQuery.toUpperCase()) >= 0);
    const otherTitle = translate("ZBL.Editor.OtherConstraints", "Other constraints");
    // The first dimension tab whose labels match the search; the editor opens on it so a match is never hidden.
    const dimensionTabs: [TabId, string[]][] = [
        ['lotSize', ["Lot Size", "Lot Width", "Lot Depth", "Dimensions", translate("ZBL.ByLawItemType[LotWidth]") ?? "", translate("ZBL.ByLawItemType[LotDepth]") ?? "", translate("ZBL.Editor.LotSizeTab") ?? ""]],
        ['setbacks', ["Setbacks", "Setback", "Front Setback", "Rear Setback", "Left Setback", "Right Setback", "Front", "Rear", "Left", "Right",
            translate("ZBL.ByLawItemType[FrontSetback]") ?? "", translate("ZBL.ByLawItemType[RearSetback]") ?? "", translate("ZBL.ByLawItemType[LeftSetback]") ?? "", translate("ZBL.ByLawItemType[RightSetback]") ?? "", translate("ZBL.Editor.SetbacksTab") ?? ""]],
        ['height', ["Height", translate("ZBL.ByLawItemType[Height]") ?? "", translate("ZBL.Editor.HeightTab") ?? ""]],
    ];
    const dimensionTab = dimensionTabs.find(([, labels]) => matches(...labels))?.[0];
    return (
        <Scrollable className={styles.view} vertical trackVisibility='always'>
            <div className={styles.sections}>
                <div className={classNames(styles.section, { [styles.invisible]: !matches("Name") })}>
                    <label className={styles.sectionLabel}>{translate("ZBL.ByLawItemType[Name]")}</label>
                    <input
                        type={'text'}
                        value={_byLawName}
                        className={classNames(TextInputTheme.input, styles.textBox)}
                        onChange={({ target }) => set_ByLawName(target.value)}
                        onBlur={onNameChange}
                    />
                </div>
                <div className={classNames(styles.section, { [styles.invisible]: !matches("Color", "Colour") })}>
                    <label className={styles.sectionLabel}>{translate("ZBL.ByLawItemType[Color]")}</label>
                    <div className={styles.colorRow}>
                        <VanillaComponentResolver.instance.ColorField
                            value={byLawColor[0]}
                            onChange={onColorChange}
                            className={styles.colorButton}
                        />
                        <input
                            type={'text'}
                            value={colorText}
                            className={classNames(TextInputTheme.input, styles.textBox)}
                            onChange={({ target }) => setColorText(target.value)}
                            onBlur={onColorChangeHex}
                        />
                    </div>
                </div>
                {matches("Land Use", translate("ZBL.ByLawItemType[LandUse]") ?? "") ? <LandUseSection /> : null}
                {matches("Density", translate("ZBL.ByLawItemType[Density]") ?? "") ? <DensitySection /> : null}
                {matches("Asset Style", translate("ZBL.ByLawItemType[AssetStyle]") ?? "") ? <AssetStyleSection /> : null}
                {dimensionTab ? <DimensionEditor key={dimensionTab} initialTab={dimensionTab} /> : null}
                {matches("Parking", translate("ZBL.ByLawItemType[Parking]") ?? "") ? <ParkingSection /> : null}
                {matches("Pollution", "Air", "Ground", "Noise", translate("ZBL.Editor.Pollution") ?? "", translate("ZBL.ByLawItemType[AirPollutionLevel]") ?? "", translate("ZBL.ByLawItemType[GroundPollutionLevel]") ?? "", translate("ZBL.ByLawItemType[NoisePollutionLevel]") ?? "", translate("ZBL.Editor.Air") ?? "", translate("ZBL.Editor.Ground") ?? "", translate("ZBL.Editor.Noise") ?? "") ? <PollutionSection /> : null}
                <div className={classNames(styles.section, styles.stacked)}>
                    <div className={styles.sectionHeading}>{otherTitle}</div>
                    <div className={styles.constraintList}>
                        {listItems}
                    </div>
                </div>
            </div>
        </Scrollable>
    )
}
