import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion, type AnimationPlaybackControls } from 'motion/react';
import { M, transition } from '.';

export function Fold({ group, children }: { group: string; children: ReactNode }) {
    const outer = useRef<HTMLDivElement>(null);
    const shown = useRef(group);
    const settled = useRef(0);
    const running = useRef<AnimationPlaybackControls | null>(null);
    const reduced = useReducedMotion();

    useLayoutEffect(() => {
        const element = outer.current;
        if (!element) return;
        const observer = new ResizeObserver(() => { if (!running.current) settled.current = element.getBoundingClientRect().height; });
        observer.observe(element);
        return () => { observer.disconnect(); running.current?.stop(); };
    }, []);

    useLayoutEffect(() => {
        const element = outer.current;
        if (!element || shown.current === group) return;
        shown.current = group;
        const from = running.current ? element.getBoundingClientRect().height : settled.current;
        running.current?.stop();
        running.current = null;
        element.style.height = '';
        const to = element.getBoundingClientRect().height;
        if (reduced || !from || Math.abs(from - to) < 1) return;
        element.dataset.folding = '';
        const controls = animate(element, { height: [from, to] }, transition(to < from ? M.fold.close : M.fold.open));
        running.current = controls;
        controls.then(() => {
            if (running.current !== controls) return;
            running.current = null;
            element.style.height = '';
            delete element.dataset.folding;
            settled.current = element.getBoundingClientRect().height;
        });
    }, [group, reduced]);

    return (
        <div ref={outer} className="fold">
            <AnimatePresence initial={false} mode="popLayout">
                <motion.div key={group} className="fold__group"
                    initial={{ opacity: 0 }} animate={{ opacity: 1, transition: transition(M.fold.fadeIn) }} exit={{ opacity: 0, transition: transition(M.fold.fadeOut) }}>
                    {children}
                </motion.div>
            </AnimatePresence>
        </div>
    );
}
