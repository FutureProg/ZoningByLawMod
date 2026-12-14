/**
 * Every one-time tip. Ids are saved in the player's settings, so never reuse or rename one, and
 * don't use commas.
 */
export const TipIds = {
    buildingPreview: 'building-preview',
    numberInputs: 'number-inputs'
} as const;

export type TipId = typeof TipIds[keyof typeof TipIds];
