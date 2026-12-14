/**
 * What typed text in an AnyNumberField commits as: undefined keeps the previous value, 'any' sets the end back to
 * Any (an empty box, or text with no digits at all), and a number is the whole number typed. Non-digits are
 * dropped, so "1x2" reads as 12. "0" is a real 0: only an empty string means Any, never a falsy check.
 */
export const parseFieldText = (text: string): number | 'any' => {
    const digits = text.replace(/[^0-9]/g, '');
    return digits === '' ? 'any' : parseInt(digits, 10);
};

/**
 * What a right-click commits: the field's Any end (its lowest value for a minimum, its highest for a maximum), the
 * same as clearing the box and leaving it. Callers read that end back as null ("Any").
 */
export const rightClickValue = (anyAt: 'low' | 'high', low: number, high: number): number => (anyAt == 'low' ? low : high);
