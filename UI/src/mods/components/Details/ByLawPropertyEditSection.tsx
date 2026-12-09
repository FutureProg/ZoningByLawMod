import { BOUNDS_VALUE_DISABLED, ByLawConstraintType, ByLawItem, ByLawItemType } from "mods/types";
import { ByLawItemBounds1Editor } from "./ByLawItemBounds1Editor";
import { Bounds1 } from "cs2/bindings";
import ByLawItemEnumEditor from "./ByLawItemEnumEditor";
import { getMeasurementString, isDynamicNameBasedMultiSelect, metresToUnit, roundForDisplay, unitToMetres, useDistanceUnit } from "mods/utils";
import ByLawItemIconMultiSelectEditor from "./ByLawItemIconMultiSelectEditor";
import { CheckboxFieldData, FieldDataBase, RadioFieldData, RangeFieldData, setByLawItemValue } from "mods/bindings";

type Props = {
    fieldData: FieldDataBase;
    byLawItem: ByLawItem;
    isOpen: boolean;
    onChange?: (newItemValue: ByLawItem) => void;
};

/**
 * Responsible for choosing which editor to display based on the property type
 */
export default (
    { byLawItem, isOpen, onChange: onChangeCallback, fieldData }: Props,
): JSX.Element => {
    const distanceUnit = useDistanceUnit();
    const measurementSuffix = getMeasurementString(
        byLawItem.byLawItemType,
        byLawItem.constraintType,
    );
    let isCellMeasurement = measurementSuffix.indexOf("cells") >= 0;
    // The "disabled bound" sentinel is not a distance, so it passes through conversion unchanged.
    const toDisplay = (metres: number) =>
        metres == BOUNDS_VALUE_DISABLED ? metres : roundForDisplay(metresToUnit(metres, distanceUnit));
    const toMetres = (value: number) =>
        value == BOUNDS_VALUE_DISABLED ? value : Math.round(unitToMetres(value, distanceUnit));
    const isDistanceMeasurement = ["m", "yd", "ft"].includes(measurementSuffix);
    if (!isOpen) {
        return <></>;
    }

    let { constraintType: constraintType, byLawItemType: itemType } = byLawItem;

    if (
        fieldData.fieldType === "range"
    ) {
        let onChange = (name: string, newValue: Bounds1) => {
            // Handle conversions to metric
            if (isCellMeasurement) {
                newValue = {
                    min: newValue.min * 8,
                    max: newValue.max * 8,
                };
            } else if (isDistanceMeasurement && distanceUnit != "m") {
                // Edited in the player's unit, stored in whole metres (the stored value is the source of truth;
                // the two-decimal display rounding is never fed back).
                newValue = {
                    min: toMetres(newValue.min),
                    max: toMetres(newValue.max),
                };
            }
            let nItemVal = {
                ...byLawItem,
                valueBounds1: newValue,
            };
            // onChangeCallback && onChangeCallback(nItemVal);
            // Error Here: invalid cast on the C# side from here (guessing it's the whole "object" thing?)
            setByLawItemValue(ByLawItemType[itemType], [newValue.min, newValue.max]);
        };
        const rangeFieldData = fieldData as RangeFieldData;
        let boundsValue = byLawItem.valueBounds1;//{min: rangeFieldData.value[0], max: rangeFieldData.value[1]};
        let step = 1;
        let nextValue: ((value: number, direction: 1 | -1) => number) | undefined;
        if (isCellMeasurement) {
            boundsValue = {
                max: boundsValue.max / 8,
                min: boundsValue.min / 8,
            };
        } else if (isDistanceMeasurement && distanceUnit != "m") {
            boundsValue = {
                max: toDisplay(boundsValue.max),
                min: toDisplay(boundsValue.min),
            };
            // Each click moves the stored value by exactly one metre, whatever the rounded display value is.
            nextValue = (value, direction) => toDisplay(toMetres(value) + direction);
            // One step is one metre, the precision by-laws are stored at.
            step = roundForDisplay(metresToUnit(1, distanceUnit));
        }
        return (
            <ByLawItemBounds1Editor
                name={ByLawItemType[byLawItem.byLawItemType]}
                bounds={boundsValue}
                step={step}
                nextValue={nextValue}
                onChange={onChange}
            />
        );
    }    
    if (
        isDynamicNameBasedMultiSelect(itemType) && fieldData.fieldType === "checkbox"
    ) {
        let onChange = (nValue: number[]) => {
            setByLawItemValue(ByLawItemType[itemType], nValue);
        };
        let checkboxValue = (fieldData as CheckboxFieldData).value as number[] | number;
        return (
            <ByLawItemIconMultiSelectEditor
                constraintType={constraintType}
                itemType={itemType}
                itemArr={Array.isArray(checkboxValue) ? checkboxValue : checkboxValue != null ? [checkboxValue] : []}
                options={fieldData.options ?? []}
                onChange={onChange}
            />
        );
    }
    if (
        ["radio", "checkbox"].includes(fieldData.fieldType)
    ) {
        let onChange = (nValue: number[]) => {
            setByLawItemValue(ByLawItemType[itemType], nValue);
            // onChangeCallback && onChangeCallback(nItemVal);
        };
        console.log('Field Data Type:', fieldData.fieldType);
        return (
            <ByLawItemEnumEditor
                constraintType={fieldData.fieldType === "checkbox"? ByLawConstraintType.MultiSelect : ByLawConstraintType.SingleSelect}
                itemType={byLawItem.byLawItemType}
                fieldData={fieldData as RadioFieldData | CheckboxFieldData}
                onChange={onChange}
            />
        );
    }
    return <></>;
};
