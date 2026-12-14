/** Pure geometry for the Height tab's picture: a gauge with landmarks beside a 3/4 view of the largest building. */
/** Same value as heightMath's MAX_HEIGHT_M (checked by the check script); repeated so this file needs no imports. */
const MAX_HEIGHT_M = 830;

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

export type LandmarkId = 'person' | 'house' | 'tenStorey' | 'bigBen' | 'eiffel' | 'cn' | 'burj';
type Landmark = { id: LandmarkId; h: number; a: number; p: Pt[] };
/** Real heights in metres, `a` is width / height, `p` the outline in 0..1 of its box. */
export const LANDMARKS: Landmark[] = [
    { id: 'person', h: 1.7, a: 0.4, p: [[0.15, 0.25], [0.85, 0.25], [0.95, 0.6], [0.72, 0.6], [0.72, 1], [0.28, 1], [0.28, 0.6], [0.05, 0.6]] },
    { id: 'house', h: 9, a: 1.2, p: [[0, 1], [0, 0.45], [0.5, 0], [1, 0.45], [1, 1]] },
    { id: 'tenStorey', h: 30, a: 0.45, p: [[0, 1], [0, 0.06], [0.34, 0.06], [0.34, 0], [0.66, 0], [0.66, 0.06], [1, 0.06], [1, 1]] },
    { id: 'bigBen', h: 96, a: 0.16, p: [[0.5, 0], [0.56, 0.12], [0.7, 0.2], [0.7, 0.3], [0.9, 0.32], [0.9, 0.38], [0.78, 0.4], [0.78, 1], [0.22, 1], [0.22, 0.4], [0.1, 0.38], [0.1, 0.32], [0.3, 0.3], [0.3, 0.2], [0.44, 0.12]] },
    { id: 'eiffel', h: 330, a: 0.2, p: [[0.5, 0], [0.53, 0.12], [0.56, 0.3], [0.6, 0.4], [0.66, 0.55], [0.78, 0.78], [1, 1], [0.8, 1], [0.74, 0.9], [0.26, 0.9], [0.2, 1], [0, 1], [0.22, 0.78], [0.34, 0.55], [0.4, 0.4], [0.44, 0.3], [0.47, 0.12]] },
    { id: 'cn', h: 553, a: 0.2, p: [[0.3, 1], [0.46, 0.38], [0.2, 0.36], [0.2, 0.3], [0.45, 0.28], [0.5, 0], [0.55, 0.28], [0.8, 0.3], [0.8, 0.36], [0.54, 0.38], [0.7, 1]] },
    { id: 'burj', h: 830, a: 0.17, p: [[0.15, 1], [0.15, 0.55], [0.3, 0.5], [0.3, 0.35], [0.4, 0.3], [0.4, 0.15], [0.47, 0.08], [0.5, 0], [0.53, 0.08], [0.6, 0.15], [0.6, 0.3], [0.7, 0.35], [0.7, 0.5], [0.85, 0.55], [0.85, 1]] },
];

const ZOOMS = [12, 24, 48, 96, 192, 384];
/** The gauge's top, in metres: the smallest zoom that holds the heights with some headroom. */
export const chooseZoom = (minM: number, maxM: number): number => {
    const top = maxM >= MAX_HEIGHT_M ? Math.max(24, minM * 1.5) : maxM;
    return ZOOMS.find(z => z >= top * 1.15) ?? MAX_HEIGHT_M;
};

const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500];
/** The gauge's tick spacing in metres: the smallest nice step that is at least 24 units apart. */
export const chooseStep = (unitsPerMetre: number): number => STEPS.find(s => s * unitsPerMetre >= 24) ?? 500;

/** Up to 4 landmarks that fit the gauge's zoom, the shortest dropping first when space runs out. */
export const pickLandmarks = (zoomMax: number, unitsPerMetre: number): Landmark[] => {
    const cand = LANDMARKS.filter(r => r.h <= zoomMax && r.h * unitsPerMetre >= 12 && r.h * unitsPerMetre * r.a <= 56);
    const pick = cand.length > 4
        ? [cand[0], cand[Math.floor((cand.length - 1) / 3)], cand[Math.floor(2 * (cand.length - 1) / 3)], cand[cand.length - 1]]
        : cand.slice();
    const widthOf = (r: Landmark) => Math.max(5, r.h * unitsPerMetre * r.a);
    while (pick.length > 1 && pick.reduce((t, r) => t + widthOf(r) + 8, -8) > 70) pick.shift();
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
    anyText: string;
    streetText: string;
    names: Record<LandmarkId, string>;
};

export type Scene = { shapes: Shape[]; labels: Label[]; zoomMax: number };

const BLUE = { top: '#5db4d8', front: '#1e83aa', right: '#16698a' };
const AMBER = { top: '#f3df9a', front: '#E3C65A', right: '#b99f3e' };

export const buildScene = (input: SceneInput): Scene => {
    const AREA = 48, STREET = 16, C = 0.866, K = 0.82;
    const GY = SCENE_H - 22;
    const { minM, maxM } = input;
    const unsetMax = maxM >= MAX_HEIGHT_M;
    const zoomMax = chooseZoom(minM, maxM);
    const zBar = unsetMax ? zoomMax * 0.96 : maxM;
    const gs = (GY - 24) / zoomMax;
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
    const step = chooseStep(gs);
    for (let v = step; v <= zoomMax + 0.01; v += step) {
        const y = GY - v * gs;
        rect(34, y - 0.5, 8, 1, '#ffffff', 0.5);
        label(0, y - 5, 31, 'right', input.fmt(v), 10, 'rgba(255,255,255,0.8)');
    }
    const barX = 46, barW = 34;
    const minPx = minM * gs;
    if (minM > 0) rect(barX, GY - minPx, barW, minPx, BLUE.front);
    const upTop = GY - zBar * gs;
    const upH = (zBar - minM) * gs;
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

    let cx = 88;
    pickLandmarks(zoomMax, gs).forEach(r => {
        const ph = r.h * gs;
        const pw = Math.max(5, ph * r.a);
        if (cx + pw > 158) return;
        poly(r.p.map(q => [cx + q[0] * pw, GY - ph + q[1] * ph] as Pt), '#ffffff', 0.8);
        if (r.id == 'person') shapes.push({ kind: 'circle', cx: cx + pw * 0.5, cy: GY - ph + ph * 0.11, r: ph * 0.11, fill: '#ffffff', opacity: 0.8 });
        label(cx, Math.max(3, GY - ph - 13), 80, 'left', input.names[r.id], 10);
        cx += pw + 8;
    });

    // ----- 3/4 view (x along the lot's width from its left, d into the lot from the street) -----
    const s = Math.min(190 / ((AREA + STREET + AREA) * C), (GY - 12) / (AREA + STREET * 0.5 + K * zoomMax));
    const ox = 164 + (AREA + STREET) * C * s;
    const baseY = GY - STREET * 0.5 * s;
    const P = (x: number, d: number, z: number): Pt => [ox + (d - (AREA - x)) * C * s, baseY - ((AREA - x) + d) * 0.5 * s - z * K * s];
    poly([P(0, 0, 0), P(AREA, 0, 0), P(AREA, AREA, 0), P(0, AREA, 0)], '#ffffff', 0.1);
    poly([P(0, -STREET, 0), P(AREA, -STREET, 0), P(AREA, 0, 0), P(0, 0, 0)], '#969eaa', 0.45);
    for (let i = 0; i < 6; i++) seg(P(i * 8 + 1.5, -STREET / 2, 0), P(i * 8 + 5.5, -STREET / 2, 0), 1.4, '#ffe078');
    for (let i = 0; i <= 6; i++) {
        const o = i == 0 || i == 6 ? 0.4 : 0.18;
        shapes.push({ kind: 'poly', pts: [P(i * 8, 0, 0), P(i * 8, AREA, 0), [P(i * 8, AREA, 0)[0], P(i * 8, AREA, 0)[1] + 1], [P(i * 8, 0, 0)[0], P(i * 8, 0, 0)[1] + 1]], fill: '#ffffff', opacity: o });
        shapes.push({ kind: 'poly', pts: [P(0, i * 8, 0), P(AREA, i * 8, 0), [P(AREA, i * 8, 0)[0], P(AREA, i * 8, 0)[1] + 1], [P(0, i * 8, 0)[0], P(0, i * 8, 0)[1] + 1]], fill: '#ffffff', opacity: o });
    }
    const outline = (lot: { w: number; d: number }, opacity: number) => {
        const c0 = P(0, 0, 0), c1 = P(lot.w, 0, 0), c2 = P(lot.w, lot.d, 0), c3 = P(0, lot.d, 0);
        seg(c0, c1, 1.5, '#ffffff', opacity); seg(c1, c2, 1.5, '#ffffff', opacity); seg(c3, c2, 1.5, '#ffffff', opacity); seg(c0, c3, 1.5, '#ffffff', opacity);
    };
    outline(input.lotLarge, 0.7);
    outline(input.lotSmall, 0.4);

    // The largest building: the largest lot minus the minimum setbacks, at least 2 m each way.
    const x1 = Math.max(0, input.setbacks.left);
    let x2 = Math.min(AREA, input.lotLarge.w - input.setbacks.right);
    const d1 = Math.max(0, input.setbacks.front);
    let d2 = Math.min(AREA, input.lotLarge.d - input.setbacks.rear);
    if (x2 - x1 < 2) x2 = x1 + 2;
    if (d2 - d1 < 2) d2 = d1 + 2;
    const faceRight = (za: number, zb: number, fill: string, o?: number, f?: { a: Pt; b: Pt }) => poly([P(x2, d1, za), P(x2, d2, za), P(x2, d2, zb), P(x2, d1, zb)], fill, o, f);
    const faceFront = (za: number, zb: number, fill: string, o?: number, f?: { a: Pt; b: Pt }) => poly([P(x1, d1, za), P(x2, d1, za), P(x2, d1, zb), P(x1, d1, zb)], fill, o, f);
    const zm = Math.max(0, Math.min(minM, zBar));
    if (zm > 0) { faceRight(0, zm, BLUE.right); faceFront(0, zm, BLUE.front); }
    if (zBar > zm) {
        if (unsetMax) {
            if (USE_GRADIENT_FADE) {
                faceRight(zm, zBar, AMBER.right, 1, { a: P(x2, d1, zm), b: P(x2, d1, zBar) });
                faceFront(zm, zBar, AMBER.front, 1, { a: P(x1, d1, zm), b: P(x1, d1, zBar) });
            } else {
                for (let i = 0; i < FADE_BANDS; i++) {
                    const za = zm + ((zBar - zm) * i) / FADE_BANDS, zb = zm + ((zBar - zm) * (i + 1)) / FADE_BANDS;
                    faceRight(za, zb + 0.01, AMBER.right, (FADE_BANDS - i) / FADE_BANDS);
                    faceFront(za, zb + 0.01, AMBER.front, (FADE_BANDS - i) / FADE_BANDS);
                }
            }
        } else { faceRight(zm, zBar, AMBER.right); faceFront(zm, zBar, AMBER.front); }
    }
    if (!unsetMax) poly([P(x1, d1, zBar), P(x2, d1, zBar), P(x2, d2, zBar), P(x1, d2, zBar)], zBar > zm ? AMBER.top : BLUE.top);

    if (zoomMax <= 24) {
        // A person standing in the street, for scale.
        const pp = P(12, -6, 0);
        const ph3 = Math.max(11, 1.7 * K * s);
        const pw3 = ph3 * 0.4;
        const pl = LANDMARKS[0];
        poly(pl.p.map(q => [pp[0] - pw3 / 2 + q[0] * pw3, pp[1] - ph3 + q[1] * ph3] as Pt), '#ffffff');
        shapes.push({ kind: 'circle', cx: pp[0], cy: pp[1] - ph3 + ph3 * 0.12, r: ph3 * 0.135, fill: '#ffffff' });
    }
    const fm = P(AREA / 2, -STREET, 0);
    label(fm[0] - 38, fm[1] + 3, 76, 'center', input.streetText, 11);
    return { shapes, labels, zoomMax };
};
