import { useLayoutEffect, type RefObject } from 'react';
import { animate, type AnimationPlaybackControls, type Transition } from 'motion/react';
import { TOKENS, cssOf, type Curve } from './tokens';

export const M = TOKENS;

export function transition(curve: Curve): Transition {
    const delay = (curve.delay ?? 0) / 1000;
    if ('ease' in curve) return { duration: curve.ms / 1000, ease: [...curve.ease], delay };
    return { type: 'spring', visualDuration: curve.ms / 1000, bounce: curve.bounce, delay };
}

export const demoMotion = () => {
    const d = M.demo;
    return {
        threadOut: cssOf(d.threadOut), threadIn: cssOf(d.threadIn), threadRise: d.threadRise,
        chips: cssOf(d.chips), chipsStagger: d.chipsStagger, chipsRise: d.chipsRise, busyOut: cssOf(d.busyOut)
    };
};

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const INTERRUPTS = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;

export function onInterrupt(stop: () => void): () => void {
    for (const name of INTERRUPTS) addEventListener(name, stop, { once: true, passive: true });
    return () => { for (const name of INTERRUPTS) removeEventListener(name, stop); };
}

export function glideTo(target: HTMLElement, instant = false): AnimationPlaybackControls | null {
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    const top = Math.max(0, Math.min(target.getBoundingClientRect().top + scrollY - margin, document.documentElement.scrollHeight - innerHeight));
    const settle = () => target.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    if (instant || still() || Math.abs(top - scrollY) < 2) {
        scrollTo(0, top);
        settle();
        return null;
    }
    const controls = animate(scrollY, top, { ...transition(M.scroll), onUpdate: y => scrollTo(0, y), onComplete: settle });
    controls.finished.finally(onInterrupt(() => controls.stop()));
    return controls;
}

function splitLines(heading: HTMLElement) {
    const node = heading.firstChild;
    if (heading.childNodes.length !== 1 || !(node instanceof Text)) return { lines: [heading], restore: () => {} };
    const text = node.data;
    const range = document.createRange();
    const starts = [0];
    let top: number | null = null;
    for (let i = 0; i < text.length; i++) {
        if (/\s/.test(text[i])) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const rect = range.getClientRects()[0];
        if (!rect) continue;
        if (top !== null && rect.top > top + rect.height / 2) starts.push(i);
        top = rect.top;
    }
    if (starts.length === 1) return { lines: [heading], restore: () => {} };
    const lines = starts.map((start, index) => {
        const line = document.createElement('span');
        line.style.display = 'block';
        line.textContent = text.slice(start, starts[index + 1]);
        return line;
    });
    heading.replaceChildren(...lines);
    return { lines, restore: () => { if (heading.contains(lines[0])) heading.replaceChildren(node); } };
}

export function useEntrance(root: RefObject<HTMLElement | null>) {
    useLayoutEffect(() => {
        const hero = root.current;
        const heading = hero?.querySelector('h1');
        const tile = hero?.querySelector<HTMLElement>('.hero__popup');
        if (!hero || !heading || !tile || still()) return;
        const rest = [...hero.querySelectorAll<HTMLElement>('.hero__text > :not(h1, .actions), .hero__text > .actions > *')];
        const { hero: h } = M;
        const hidden = [heading, ...rest];
        hidden.forEach(element => { element.style.opacity = '0'; });
        tile.style.transform = `translateY(${h.tileRise}px) scale(${h.tileFrom})`;
        const controls: AnimationPlaybackControls[] = [];
        let restore = () => {};
        let cancelled = false;
        const clear = () => {
            restore();
            [...hidden, tile].forEach(element => { element.style.opacity = ''; element.style.transform = ''; });
        };
        Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 400))]).then(() => {
            if (cancelled) return;
            const split = splitLines(heading);
            restore = split.restore;
            const items = split.lines[0] === heading ? hidden : [...split.lines, ...rest];
            if (items !== hidden) heading.style.opacity = '';
            items.forEach((item, index) => {
                item.style.opacity = '0';
                controls.push(animate(item, { opacity: [0, 1], y: [h.rise, 0] }, { ...transition(h.line), delay: (index * h.stagger) / 1000 }));
            });
            controls.push(animate(tile, { y: [h.tileRise, 0], scale: [h.tileFrom, 1] }, transition(h.tile)));
            Promise.all(controls).then(() => { if (!cancelled) clear(); });
        });
        return () => {
            cancelled = true;
            controls.forEach(control => control.stop());
            clear();
        };
    }, [root]);
}
