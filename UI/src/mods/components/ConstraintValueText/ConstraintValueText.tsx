import { UnitSystem, useLocalization } from "cs2/l10n";
import { BOUNDS_VALUE_DISABLED, ByLawConstraintType, ByLawItem, ByLawItemType, ByLawZoneType, PollutionValues } from "mods/types";
import { DistanceUnit, getDistanceUnit, getMeasurementString, isDynamicNameBasedMultiSelect, metresToUnit, roundForDisplay, useDistanceUnitLabel } from "mods/utils";
import { useValue } from "cs2/api";
import { imperialDistanceUnit$ } from "mods/bindings";


//&#160; = space character code (should improve how all of this is done tbh...)
export default (props: {className?: string, item?: ByLawItem}) => {
    let textChild = <></>;
    let {translate, unitSettings} = useLocalization();
    const imperialUnit = useValue(imperialDistanceUnit$);
    const distanceUnitLabel = useDistanceUnitLabel(getDistanceUnit(unitSettings.unitSystem, imperialUnit));
    switch(props.item?.constraintType) {
        case ByLawConstraintType.Length:
        case ByLawConstraintType.Count: {       
            
            //TODO: Refactor next lines to find proper suffix
            let value = props.item.valueBounds1;
            let measurementSuffix = getMeasurementString(props.item.byLawItemType, props.item.constraintType, unitSettings.unitSystem, imperialUnit);
            let isUnits = measurementSuffix == ' cells';
            let isDistance = measurementSuffix == getDistanceUnit(unitSettings.unitSystem, imperialUnit);
            if (isDistance) {
                // By-laws store metres; show them in the player's unit. Bounds equal to the "disabled" sentinel are left alone.
                const convert = (v: number) => v > BOUNDS_VALUE_DISABLED ? roundForDisplay(metresToUnit(v, measurementSuffix as DistanceUnit)) : v;
                value = {
                    min: convert(value.min),
                    max: convert(value.max)
                }
            }
            let measurement = isUnits? measurementSuffix : (isDistance? distanceUnitLabel : '');
            let minText = value.min > BOUNDS_VALUE_DISABLED? `${isUnits? value.min/8 : value.min}${measurement}` : "";
            let maxText = value.max > BOUNDS_VALUE_DISABLED? `${isUnits? value.max/8 : value.max}${measurement}` : "";            
            let middleText = minText && maxText? " to " : "";
            if (!middleText) {
                textChild = <span>{minText}{minText? <span>&#160;&ge;</span> : <span>&le;&#160;</span>}{maxText}</span>; // gte sign : lte sign
            } else {
                textChild = <span>{minText}&#160;{translate("ZBL.ByLawValueText[BoundsTo]", "TO")}&#160;{maxText}</span>;
            }
            break; 
        }
        case ByLawConstraintType.MultiSelect: {
            // AssetPack/Theme options are a runtime-discovered list stored as valueNumberArray (a set of
            // prefab-name hashes), not a fixed-enum bitmask, so their count is just its length.
            let count = isDynamicNameBasedMultiSelect(props.item!.byLawItemType)
                ? (props.item.valueNumberArray?.length ?? 0)
                : Object.keys(ByLawZoneType)
                    .filter(key => !isNaN(Number(key)))
                    .map((key, _) => ((Number(key) & props.item!.valueByteFlag) != 0? 1 : 0) as number)
                    .reduce((prevValue, currentValue) => prevValue + currentValue, 0);
            textChild = <span>{count}&#160;{translate("ZBL.ByLawValueText[Items]", "item[s]")}</span>;
            break;
        }
        case ByLawConstraintType.SingleSelect: {
            let value = props.item.valueByteFlag;
            switch(props.item!.byLawItemType) {
                case ByLawItemType.AirPollutionLevel:
                case ByLawItemType.GroundPollutionLevel:
                case ByLawItemType.NoisePollutionLevel:
                    textChild = <span>{translate(`ZBL.FlagValues[${PollutionValues[value]}]`, PollutionValues[value])}</span>;
                    break;
            }
        }
    }
    return (
        <div className={props.className||""}>
            {textChild}
        </div>
    )
}