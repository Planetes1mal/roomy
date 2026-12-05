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
    fadeIn: { duration: 220, easing: OUT, delay: 60 },
    fadeOut: { duration: 120, easing: IN },
    morph: {
        duration: 750,
        easing: 'linear(0, 0.0615, 0.1992, 0.3623, 0.5209, 0.6594, 0.7716, 0.8572, 0.9191, 0.9613, 0.9882, 1.004, 1.012, 1.0149, 1.0148, 1.0131, 1.0108, 1.0083, 1.006, 1.0042, 1.0027, 1.0016, 1.0008, 1.0003, 1)'
    }
} as const satisfies Record<string, Curve>;

document.documentElement.style.setProperty('--motion-indicator', `${MOTION.indicator.duration}ms ${MOTION.indicator.easing}`);

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function play(element: Element, keyframes: Keyframe[], curve: Curve, options: KeyframeAnimationOptions = {}): Animation {
    return element.animate(keyframes, { duration: curve.duration, easing: curve.easing, delay: curve.delay ?? 0, fill: 'backwards', ...options });
}

export function flip(element: HTMLElement, from: DOMRect | null, curve: Curve) {
    element.getAnimations().forEach(animation => animation.cancel());
    if (!from?.width || still()) return;
    const to = element.getBoundingClientRect();
    if (!to.width || !to.height) return;
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    const sx = from.width / to.width;
    const sy = from.height / to.height;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
    play(element, [
        { transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
        { transformOrigin: '0 0', transform: 'none' }
    ], curve);
}

interface Running { keyframes: Keyframe[]; timing: EffectTiming; pseudoElement: string | null; time: CSSNumberish | null }

export function running(element: Element): Running[] {
    return element.getAnimations({ subtree: true }).map(animation => {
        const effect = animation.effect as KeyframeEffect;
        return { keyframes: effect.getKeyframes(), timing: effect.getTiming(), pseudoElement: effect.pseudoElement, time: animation.currentTime };
    });
}

export function resume(element: Element, list: Running[]) {
    for (const { keyframes, timing, pseudoElement, time } of list) {
        element.animate(keyframes, { ...timing, pseudoElement } as KeyframeAnimationOptions).currentTime = time;
    }
}

const folds = new WeakMap<HTMLElement, () => void>();

export function swap(container: HTMLElement, nodes: HTMLElement[], fold: boolean) {
    const from = container.getBoundingClientRect().height;
    folds.get(container)?.();
    if (!fold) {
        container.replaceChildren(...nodes);
        return;
    }
    const shared = container.querySelector<HTMLElement>('[data-morph]');
    const sharedFrom = shared?.getBoundingClientRect() ?? null;
    const target = shared ? nodes.find(node => node.dataset.morph === shared.dataset.morph) : undefined;
    const reduced = still();
    const leaving = reduced ? null : document.createElement('div');
    if (leaving) {
        leaving.className = 'fold__out';
        leaving.inert = true;
        leaving.setAttribute('aria-hidden', 'true');
        leaving.append(...container.childNodes);
        if (target) shared!.style.cssText = 'background: none; box-shadow: none';
    }
    container.replaceChildren(...nodes, ...(leaving ? [leaving] : []));
    const entering = nodes.flatMap(node => node === target && leaving ? [...node.children] : [node]);
    const animations = entering.map(node => play(node, [{ opacity: 0 }, { opacity: 1 }], MOTION.fadeIn));
    if (!leaving) return;
    animations.push(play(leaving, [{ opacity: 1 }, { opacity: 0 }], MOTION.fadeOut, { fill: 'forwards' }));
    container.dataset.folding = '';
    const to = container.getBoundingClientRect().height;
    animations.push(play(container, [{ height: `${from}px` }, { height: `${to}px` }], to < from ? MOTION.foldClose : MOTION.foldOpen));
    let surface: HTMLElement | null = null;
    if (target) {
        surface = document.createElement('span');
        surface.className = 'card__surface';
        target.prepend(surface);
        flip(surface, sharedFrom, MOTION.morph);
        animations.push(...surface.getAnimations());
    }
    const finish = () => {
        folds.delete(container);
        animations.forEach(animation => animation.cancel());
        leaving.remove();
        surface?.remove();
        delete container.dataset.folding;
    };
    folds.set(container, finish);
    void Promise.all(animations.map(animation => animation.finished)).then(() => { if (folds.get(container) === finish) finish(); }, () => {});
}
