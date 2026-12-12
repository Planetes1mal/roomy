import { spring } from 'motion';

type Bezier = readonly [number, number, number, number];
export type Curve =
    | { readonly ms: number; readonly ease: Bezier; readonly delay?: number }
    | { readonly ms: number; readonly bounce: number; readonly delay?: number };

export interface MotionTokens {
    hero: { line: Curve; tile: Curve; stagger: number; rise: number; tileFrom: number; tileRise: number };
    ruler: Curve;
    indicator: Curve;
    fold: { open: Curve; close: Curve; fadeIn: Curve; fadeOut: Curve };
    morph: Curve;
    dialog: { in: Curve; out: Curve };
    menu: { in: Curve; out: Curve; from: number; rise: number };
    demo: { threadOut: Curve; threadIn: Curve; threadRise: number; chips: Curve; chipsStagger: number; chipsRise: number; busyOut: Curve };
    scroll: Curve;
}

const OUT: Bezier = [0.16, 1, 0.3, 1];
const IN: Bezier = [0.7, 0, 0.84, 0];
const SETTLE: Bezier = [0.22, 0.74, 0.28, 1];

export const TOKENS: MotionTokens = {
    hero: { line: { ms: 440, bounce: 0.2 }, tile: { ms: 560, bounce: 0.2 }, stagger: 60, rise: 16, tileFrom: 0.95, tileRise: 20 },
    ruler: { ms: 160, ease: [0.25, 0.82, 0.26, 1] },
    indicator: { ms: 180, ease: SETTLE },
    fold: { open: { ms: 260, ease: SETTLE }, close: { ms: 260, ease: SETTLE }, fadeIn: { ms: 220, ease: OUT, delay: 60 }, fadeOut: { ms: 120, ease: IN } },
    morph: { ms: 260, ease: SETTLE },
    dialog: { in: { ms: 160, ease: OUT }, out: { ms: 100, ease: IN } },
    menu: { in: { ms: 240, bounce: 0.15 }, out: { ms: 110, ease: IN }, from: 0.96, rise: 6 },
    demo: { threadOut: { ms: 120, ease: IN }, threadIn: { ms: 320, bounce: 0.15 }, threadRise: 8, chips: { ms: 360, bounce: 0.25 }, chipsStagger: 60, chipsRise: 10, busyOut: { ms: 120, ease: IN } },
    scroll: { ms: 600, bounce: 0 }
};

export interface CssCurve { duration: number; easing: string; delay: number }

export function cssOf(curve: Curve): CssCurve {
    const delay = curve.delay ?? 0;
    if ('ease' in curve) return { duration: curve.ms, easing: `cubic-bezier(${curve.ease.join(', ')})`, delay };
    const [duration, easing] = spring({ keyframes: [0, 1], visualDuration: curve.ms / 1000, bounce: curve.bounce }).toString().split(/ (.*)/s);
    return { duration: parseFloat(duration), easing, delay };
}
