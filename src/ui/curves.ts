export interface Curve { readonly duration: number; readonly easing: string; readonly delay?: number }

const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const IN = 'cubic-bezier(0.7, 0, 0.84, 0)';

export const MOTION = {
    indicator: {
        duration: 550,
        easing: 'linear(0, 0.1195, 0.3552, 0.5913, 0.7781, 0.9047, 0.9789, 1.0152, 1.0275, 1.0271, 1.0212, 1.0142, 1.0083, 1.004, 1.0013, 0.9999, 1, 1)'
    },
    foldOpen: {
        duration: 700,
        easing: 'linear(0, 0.0791, 0.2369, 0.4041, 0.5522, 0.6723, 0.7649, 0.8339, 0.884, 0.9198, 0.945, 0.9625, 0.9746, 0.9829, 0.9885, 0.9923, 0.9949, 0.9966, 0.9977, 0.9985, 0.999, 1, 1)'
    },
    foldClose: {
        duration: 500,
        easing: 'linear(0, 0.1495, 0.3955, 0.6061, 0.7562, 0.8542, 0.9148, 0.9512, 0.9724, 0.9846, 0.9914, 0.9953, 0.9974, 0.9986, 0.9992, 1, 1)'
    },
    menuIn: {
        duration: 450,
        easing: 'linear(0, 0.1652, 0.4457, 0.6838, 0.8434, 0.935, 0.9808, 1, 1.0058, 1.006, 1.0044, 1.0027, 1.0014, 1.0007, 1)'
    },
    menuOut: { duration: 110, easing: IN },
    fadeIn: { duration: 220, easing: OUT, delay: 60 },
    fadeOut: { duration: 120, easing: IN },
    morph: {
        duration: 750,
        easing: 'linear(0, 0.0615, 0.1992, 0.3623, 0.5209, 0.6594, 0.7716, 0.8572, 0.9191, 0.9613, 0.9882, 1.004, 1.012, 1.0149, 1.0148, 1.0131, 1.0108, 1.0083, 1.006, 1.0042, 1.0027, 1.0016, 1.0008, 1.0003, 1)'
    }
} as const satisfies Record<string, Curve>;

export const css = (curve: Curve) => `${curve.duration}ms ${curve.easing}${curve.delay ? ` ${curve.delay}ms` : ''}`;
