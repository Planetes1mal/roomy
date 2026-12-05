import { MOTION, type Curve } from './curves.ts';

export { MOTION, type Curve };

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
