import { ByLawConstraintType, ByLawItem, ByLawItemType } from "mods/types";
import { ByLawItemBounds1Editor } from "./ByLawItemBounds1Editor";
import { Bounds1 } from "cs2/bindings";
import ByLawItemEnumEditor from "./ByLawItemEnumEditor";
import { getMeasurementString, isDynamicNameBasedMultiSelect, metresToUnit, unitToMetres, useDistanceUnit } from "mods/utils";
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
                // Edited in the player's unit, stored in whole metres.
                newValue = {
                    min: Math.round(unitToMetres(newValue.min, distanceUnit)),
                    max: Math.round(unitToMetres(newValue.max, distanceUnit)),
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
        if (isCellMeasurement) {
            boundsValue = {
                max: boundsValue.max / 8,
                min: boundsValue.min / 8,
            };
        } else if (isDistanceMeasurement && distanceUnit != "m") {
            boundsValue = {
                max: Math.round(metresToUnit(boundsValue.max, distanceUnit)),
                min: Math.round(metresToUnit(boundsValue.min, distanceUnit)),
            };
            // Feet are 3 per metre, so step by 3 to stay on whole metres; yards can step by 1.
            step = distanceUnit == "ft" ? 3 : 1;
        }
        return (
            <ByLawItemBounds1Editor
                name={ByLawItemType[byLawItem.byLawItemType]}
                bounds={boundsValue}
                step={step}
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
