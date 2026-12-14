/** Sizes and placement of the lot knobs, in rem. Pure, so the check scripts can run it directly. */
export const GRIP_HIT_REM = 36;
export const GRIP_BAR_THICK_REM = 8;
export const GRIP_BAR_LONG_REM = 28;
/**
 * How far the largest lot's knob is pushed along its drag axis when it would sit exactly on the smallest lot's
 * knob. Far enough that the whole visible bar lies outside the other knob's hit area (half the hit area plus half
 * the bar thickness, rounded up), so each can be grabbed on its own.
 */
export const GRIP_NUDGE_REM = 22;

/** True when a nudged bar lies entirely outside the hit area of the knob it was nudged away from. */
export const nudgeClearsHitArea = (nudge = GRIP_NUDGE_REM): boolean => nudge - GRIP_BAR_THICK_REM / 2 >= GRIP_HIT_REM / 2;
