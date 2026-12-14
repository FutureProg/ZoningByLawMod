/** Pure helpers for reading stored bounds; no imports, so the check scripts can run them directly. */

/** Any negative end is open (the game treats negative bounds as no limit; -1 is the sentinel, and older editors left -8). */
export const openIfNegative = (n: number): number | undefined => n < 0 ? undefined : n;

/** The smallest whole number of cells that satisfies a stored minimum in metres (rounded up). */
export const minMetresToCells = (metres: number, cellMetres: number): number => Math.ceil(metres / cellMetres);
/** The largest whole number of cells that satisfies a stored maximum in metres (rounded down). */
export const maxMetresToCells = (metres: number, cellMetres: number): number => Math.floor(metres / cellMetres);
