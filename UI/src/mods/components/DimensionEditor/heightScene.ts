/** Pure geometry for the Height tab's picture: a gauge with landmarks beside a 3/4 view of the largest building. */
/** Same value as heightMath's MAX_HEIGHT_M (checked by the check script); repeated so this file needs no imports. */
export const MAX_HEIGHT_M = 830;

export type Pt = [number, number];
export type Shape =
    /** `fade`: the fill goes from opaque at `a` to transparent at `b` (a straight gradient between the two points). */
    | { kind: 'poly'; pts: Pt[]; fill: string; opacity?: number; fade?: { a: Pt; b: Pt } }
    | { kind: 'circle'; cx: number; cy: number; r: number; fill: string; opacity?: number };
export type Label = { x: number; y: number; w: number; align: 'left' | 'center' | 'right'; text: string; size: number; color: string };

/**
 * How an open maximum fades out upward: true uses a real SVG linear gradient, false stacks FADE_BANDS flat bands of
 * falling opacity (the fallback, in case Gameface doesn't render the gradient).
 */
export const USE_GRADIENT_FADE = true;
const FADE_BANDS = 8;

export const SCENE_W = 356;
export const SCENE_H = 236;
/** Padding kept clear inside the picture's box, and the gauge's label column (it ends just left of the ticks at x = 34). */
export const SCENE_PAD = 4;
const AXIS_X = SCENE_PAD, AXIS_W = 29;

export type LandmarkId = 'person' | 'house' | 'tenStorey' | 'bigBen' | 'eiffel' | 'cn' | 'burj';
type Landmark = { id: LandmarkId; height: number; aspect: number; outline: Pt[] };
/** Real heights in metres, `aspect` is width / height, `outline` the shape in 0..1 of its box. */
export const LANDMARKS: Landmark[] = [
    { id: 'person', height: 1.7, aspect: 0.4, outline: [[0.15, 0.25], [0.85, 0.25], [0.95, 0.6], [0.72, 0.6], [0.72, 1], [0.28, 1], [0.28, 0.6], [0.05, 0.6]] },
    { id: 'house', height: 9, aspect: 1.2, outline: [[0, 1], [0, 0.45], [0.5, 0], [1, 0.45], [1, 1]] },
    { id: 'tenStorey', height: 30, aspect: 0.45, outline: [[0, 1], [0, 0.06], [0.34, 0.06], [0.34, 0], [0.66, 0], [0.66, 0.06], [1, 0.06], [1, 1]] },
    { id: 'bigBen', height: 96, aspect: 0.16, outline: [[0.5, 0], [0.56, 0.12], [0.7, 0.2], [0.7, 0.3], [0.9, 0.32], [0.9, 0.38], [0.78, 0.4], [0.78, 1], [0.22, 1], [0.22, 0.4], [0.1, 0.38], [0.1, 0.32], [0.3, 0.3], [0.3, 0.2], [0.44, 0.12]] },
    { id: 'eiffel', height: 330, aspect: 0.2, outline: [[0.5, 0], [0.53, 0.12], [0.56, 0.3], [0.6, 0.4], [0.66, 0.55], [0.78, 0.78], [1, 1], [0.8, 1], [0.74, 0.9], [0.26, 0.9], [0.2, 1], [0, 1], [0.22, 0.78], [0.34, 0.55], [0.4, 0.4], [0.44, 0.3], [0.47, 0.12]] },
    { id: 'cn', height: 553, aspect: 0.2, outline: [[0.3, 1], [0.46, 0.38], [0.2, 0.36], [0.2, 0.3], [0.45, 0.28], [0.5, 0], [0.55, 0.28], [0.8, 0.3], [0.8, 0.36], [0.54, 0.38], [0.7, 1]] },
    { id: 'burj', height: 830, aspect: 0.17, outline: [[0.15, 1], [0.15, 0.55], [0.3, 0.5], [0.3, 0.35], [0.4, 0.3], [0.4, 0.15], [0.47, 0.08], [0.5, 0], [0.53, 0.08], [0.6, 0.15], [0.6, 0.3], [0.7, 0.35], [0.7, 0.5], [0.85, 0.55], [0.85, 1]] },
];

const ZOOMS = [12, 24, 48, 96, 192, 384];
/** The gauge's top, in metres: the smallest zoom that holds the heights with some headroom. */
export const chooseZoom = (minM: number, maxM: number): number => {
    const top = maxM >= MAX_HEIGHT_M ? Math.max(24, minM * 1.5) : maxM;
    return ZOOMS.find(zoom => zoom >= top * 1.15) ?? MAX_HEIGHT_M;
};

const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500];
/** The gauge's tick spacing in metres: the smallest nice step that is at least 24 units apart. */
export const chooseStep = (unitsPerMetre: number): number => STEPS.find(step => step * unitsPerMetre >= 24) ?? 500;

/** Up to 4 landmarks that fit the gauge's zoom, the shortest dropping first when space runs out. */
export const pickLandmarks = (zoomMax: number, unitsPerMetre: number): Landmark[] => {
    const cand = LANDMARKS.filter(landmark => landmark.height <= zoomMax && landmark.height * unitsPerMetre >= 12 && landmark.height * unitsPerMetre * landmark.aspect <= 56);
    const pick = cand.length > 4
        ? [cand[0], cand[Math.floor((cand.length - 1) / 3)], cand[Math.floor(2 * (cand.length - 1) / 3)], cand[cand.length - 1]]
        : cand.slice();
    const widthOf = (landmark: Landmark) => Math.max(5, landmark.height * unitsPerMetre * landmark.aspect);
    while (pick.length > 1 && pick.reduce((total, landmark) => total + widthOf(landmark) + 8, -8) > 70) pick.shift();
    return pick;
};

export type SceneInput = {
    minM: number;
    maxM: number; // MAX_HEIGHT_M is "Any"
    /** Largest lot and smallest lot in metres (width, depth). */
    lotLarge: { w: number; d: number };
    lotSmall: { w: number; d: number };
    /** Minimum setbacks in metres. */
    setbacks: { left: number; right: number; front: number; rear: number };
    /** Formats a length in metres for the current unit, with its label. */
    fmt: (m: number) => string;
    /** Axis labels: the number only (the unit sits beside the fields), so they fit the narrow label column. Defaults to `fmt`. */
    fmtAxis?: (m: number) => string;
    anyText: string;
    streetText: string;
    names: Record<LandmarkId, string>;
};

export type Scene = { shapes: Shape[]; labels: Label[]; zoomMax: number };

const BLUE = { top: '#5db4d8', front: '#1e83aa', right: '#16698a' };
const AMBER = { top: '#f3df9a', front: '#E3C65A', right: '#b99f3e' };

export const buildScene = (input: SceneInput): Scene => {
    const AREA = 48, STREET = 16, ISO_X = 0.866, ISO_Z = 0.82; // lot area and street width in metres; isometric scales
    const GY = SCENE_H - 22;
    const { minM, maxM } = input;
    const unsetMax = maxM >= MAX_HEIGHT_M;
    const zoomMax = chooseZoom(minM, maxM);
    const zBar = unsetMax ? zoomMax * 0.96 : maxM;
    const pixelsPerMetre = (GY - 24) / zoomMax;
    const shapes: Shape[] = [];
    const labels: Label[] = [];
    const poly = (pts: Pt[], fill: string, opacity?: number, fade?: { a: Pt; b: Pt }) => shapes.push({ kind: 'poly', pts, fill, opacity, fade });
    const rect = (x: number, y: number, w: number, h: number, fill: string, opacity?: number) =>
        poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, opacity);
    const seg = (a: Pt, b: Pt, t: number, fill: string, opacity?: number) => poly([a, b, [b[0], b[1] + t], [a[0], a[1] + t]], fill, opacity);
    const label = (x: number, y: number, w: number, align: Label['align'], text: string, size = 10, color = 'rgba(255,255,255,0.85)') =>
        labels.push({ x, y, w, align, text, size, color });

    // ----- gauge -----
    rect(10, GY, 146, 1.5, '#ffffff', 0.6);
    const step = chooseStep(pixelsPerMetre);
    for (let v = step; v <= zoomMax + 0.01; v += step) {
        const y = GY - v * pixelsPerMetre;
        rect(34, y - 0.5, 8, 1, '#ffffff', 0.5);
        label(AXIS_X, y - 5, AXIS_W, 'right', (input.fmtAxis ?? input.fmt)(v), 10, 'rgba(255,255,255,0.8)');
    }
    const barX = 46, barW = 34;
    const minPx = minM * pixelsPerMetre;
    if (minM > 0) rect(barX, GY - minPx, barW, minPx, BLUE.front);
    const upTop = GY - zBar * pixelsPerMetre;
    const upH = (zBar - minM) * pixelsPerMetre;
    if (upH > 0.5) {
        if (unsetMax) {
            // No maximum: the bar fades out towards the top.
            if (USE_GRADIENT_FADE) poly([[barX, upTop], [barX + barW, upTop], [barX + barW, upTop + upH], [barX, upTop + upH]], AMBER.front, 1, { a: [barX, upTop + upH], b: [barX, upTop] });
            else for (let i = 0; i < FADE_BANDS; i++) rect(barX, upTop + (upH * i) / FADE_BANDS, barW, upH / FADE_BANDS + 0.5, AMBER.front, (i + 1) / FADE_BANDS);
        } else rect(barX, upTop, barW, upH, AMBER.front);
    }
    const maxText = unsetMax ? input.anyText : input.fmt(maxM);
    if (upH >= 16) label(barX, upTop + 3, barW, 'center', maxText, 10, '#14202b');
    else label(barX - 6, upTop - 13, barW + 12, 'center', maxText, 10, '#ffffff');
    if (minM > 0 && minPx >= 16) label(barX, GY - minPx + 3, barW, 'center', input.fmt(minM), 10, '#14202b');

    let nextX = 88;
    pickLandmarks(zoomMax, pixelsPerMetre).forEach(landmark => {
        const heightPx = landmark.height * pixelsPerMetre;
        const widthPx = Math.max(5, heightPx * landmark.aspect);
        if (nextX + widthPx > 158) return;
        poly(landmark.outline.map(q => [nextX + q[0] * widthPx, GY - heightPx + q[1] * heightPx] as Pt), '#ffffff', 0.8);
        if (landmark.id == 'person') shapes.push({ kind: 'circle', cx: nextX + widthPx * 0.5, cy: GY - heightPx + heightPx * 0.11, r: heightPx * 0.11, fill: '#ffffff', opacity: 0.8 });
        label(nextX, GY - heightPx - 13, Math.min(80, 160 - nextX), 'left', input.names[landmark.id], 10);
        nextX += widthPx + 8;
    });

    // ----- 3/4 view (x along the lot's width from its left, d into the lot from the street) -----
    const metreScale = Math.min(190 / ((AREA + STREET + AREA) * ISO_X), (GY - 12) / (AREA + STREET * 0.5 + ISO_Z * zoomMax));
    const ox = 164 + (AREA + STREET) * ISO_X * metreScale;
    const baseY = GY - STREET * 0.5 * metreScale;
    const project = (across: number, depth: number, up: number): Pt => [ox + (depth - (AREA - across)) * ISO_X * metreScale, baseY - ((AREA - across) + depth) * 0.5 * metreScale - up * ISO_Z * metreScale];
    poly([project(0, 0, 0), project(AREA, 0, 0), project(AREA, AREA, 0), project(0, AREA, 0)], '#ffffff', 0.1);
    poly([project(0, -STREET, 0), project(AREA, -STREET, 0), project(AREA, 0, 0), project(0, 0, 0)], '#969eaa', 0.45);
    for (let i = 0; i < 6; i++) seg(project(i * 8 + 1.5, -STREET / 2, 0), project(i * 8 + 5.5, -STREET / 2, 0), 1.4, '#ffe078');
    for (let i = 0; i <= 6; i++) {
        const o = i == 0 || i == 6 ? 0.4 : 0.18;
        shapes.push({ kind: 'poly', pts: [project(i * 8, 0, 0), project(i * 8, AREA, 0), [project(i * 8, AREA, 0)[0], project(i * 8, AREA, 0)[1] + 1], [project(i * 8, 0, 0)[0], project(i * 8, 0, 0)[1] + 1]], fill: '#ffffff', opacity: o });
        shapes.push({ kind: 'poly', pts: [project(0, i * 8, 0), project(AREA, i * 8, 0), [project(AREA, i * 8, 0)[0], project(AREA, i * 8, 0)[1] + 1], [project(0, i * 8, 0)[0], project(0, i * 8, 0)[1] + 1]], fill: '#ffffff', opacity: o });
    }
    const outline = (lot: { w: number; d: number }, opacity: number) => {
        const cornerA = project(0, 0, 0), cornerB = project(lot.w, 0, 0), cornerC = project(lot.w, lot.d, 0), cornerD = project(0, lot.d, 0);
        seg(cornerA, cornerB, 1.5, '#ffffff', opacity); seg(cornerB, cornerC, 1.5, '#ffffff', opacity); seg(cornerD, cornerC, 1.5, '#ffffff', opacity); seg(cornerA, cornerD, 1.5, '#ffffff', opacity);
    };
    outline(input.lotLarge, 0.7);
    outline(input.lotSmall, 0.4);

    // The largest building: the largest lot minus the minimum setbacks, at least 2 m each way.
    const footLeft = Math.max(0, input.setbacks.left);
    let footRight = Math.min(AREA, input.lotLarge.w - input.setbacks.right);
    const footFront = Math.max(0, input.setbacks.front);
    let footRear = Math.min(AREA, input.lotLarge.d - input.setbacks.rear);
    if (footRight - footLeft < 2) footRight = footLeft + 2;
    if (footRear - footFront < 2) footRear = footFront + 2;
    const faceRight = (zFrom: number, zTo: number, fill: string, opacity?: number, fade?: { a: Pt; b: Pt }) => poly([project(footRight, footFront, zFrom), project(footRight, footRear, zFrom), project(footRight, footRear, zTo), project(footRight, footFront, zTo)], fill, opacity, fade);
    const faceFront = (zFrom: number, zTo: number, fill: string, opacity?: number, fade?: { a: Pt; b: Pt }) => poly([project(footLeft, footFront, zFrom), project(footRight, footFront, zFrom), project(footRight, footFront, zTo), project(footLeft, footFront, zTo)], fill, opacity, fade);
    const zMin = Math.max(0, Math.min(minM, zBar));
    if (zMin > 0) { faceRight(0, zMin, BLUE.right); faceFront(0, zMin, BLUE.front); }
    if (zBar > zMin) {
        if (unsetMax) {
            if (USE_GRADIENT_FADE) {
                faceRight(zMin, zBar, AMBER.right, 1, { a: project(footRight, footFront, zMin), b: project(footRight, footFront, zBar) });
                faceFront(zMin, zBar, AMBER.front, 1, { a: project(footLeft, footFront, zMin), b: project(footLeft, footFront, zBar) });
            } else {
                for (let i = 0; i < FADE_BANDS; i++) {
                    const zFrom = zMin + ((zBar - zMin) * i) / FADE_BANDS, zTo = zMin + ((zBar - zMin) * (i + 1)) / FADE_BANDS;
                    faceRight(zFrom, zTo + 0.01, AMBER.right, (FADE_BANDS - i) / FADE_BANDS);
                    faceFront(zFrom, zTo + 0.01, AMBER.front, (FADE_BANDS - i) / FADE_BANDS);
                }
            }
        } else { faceRight(zMin, zBar, AMBER.right); faceFront(zMin, zBar, AMBER.front); }
    }
    if (!unsetMax) poly([project(footLeft, footFront, zBar), project(footRight, footFront, zBar), project(footRight, footRear, zBar), project(footLeft, footRear, zBar)], zBar > zMin ? AMBER.top : BLUE.top);

    if (zoomMax <= 24) {
        // A person standing in the street, for scale.
        const personPos = project(12, -6, 0);
        const personHeight = Math.max(11, 1.7 * ISO_Z * metreScale);
        const personWidth = personHeight * 0.4;
        const person = LANDMARKS[0];
        poly(person.outline.map(q => [personPos[0] - personWidth / 2 + q[0] * personWidth, personPos[1] - personHeight + q[1] * personHeight] as Pt), '#ffffff');
        shapes.push({ kind: 'circle', cx: personPos[0], cy: personPos[1] - personHeight + personHeight * 0.12, r: personHeight * 0.135, fill: '#ffffff' });
    }
    const streetMid = project(AREA / 2, -STREET, 0);
    label(streetMid[0] - 38, streetMid[1] + 3, 76, 'center', input.streetText, 11);
    // Nothing may be drawn outside the box: clamp every label into it (a label is about 1.2 x its size tall).
    for (const l of labels) {
        l.w = Math.min(l.w, SCENE_W - 2 * SCENE_PAD);
        l.x = Math.min(Math.max(l.x, SCENE_PAD), SCENE_W - SCENE_PAD - l.w);
        l.y = Math.min(Math.max(l.y, 2), SCENE_H - 2 - Math.ceil(l.size * 1.2));
    }
    return { shapes, labels, zoomMax };
};
