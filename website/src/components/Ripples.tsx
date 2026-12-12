import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Pause, Play } from 'lucide-react';
import { createRippleRenderer, type RippleRenderer } from './ripple-renderer';

let paused = false;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const playback = () => reduced.matches ? 'still' : paused ? 'paused' : 'playing';
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    reduced.addEventListener('change', listener);
    return () => {
        listeners.delete(listener);
        reduced.removeEventListener('change', listener);
    };
};
const setPaused = (next: boolean) => {
    paused = next;
    listeners.forEach(listener => listener());
};

export function Ripples() {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const element = canvas.current;
        const pool = element?.parentElement;
        if (!element || !pool) return;
        const panel = pool.querySelector<HTMLElement>('.stage__chat, .popup');
        let renderer: RippleRenderer | null = null;
        let visible = false;
        let frame = 0;
        let last = 0;
        const tick = (now: number) => {
            if (last) renderer?.advance(now - last);
            last = now;
            frame = requestAnimationFrame(tick);
        };
        const run = () => {
            cancelAnimationFrame(frame);
            frame = 0;
            last = 0;
            if (renderer && visible && !document.hidden && playback() === 'playing') frame = requestAnimationFrame(tick);
        };
        const size = new ResizeObserver(() => renderer?.webgl?.resize());
        const sync = () => {
            if (visible && !document.hidden) {
                renderer ??= createRippleRenderer(element, panel);
                if (renderer?.webgl) {
                    size.observe(element);
                    if (panel) size.observe(panel);
                }
            } else {
                size.disconnect();
            }
            run();
        };
        const pulse = (event: PointerEvent) => {
            if (frame) renderer?.webgl?.pulse(event);
        };
        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            sync();
        });
        observer.observe(element);
        const unsubscribe = subscribe(run);
        pool.addEventListener('pointerdown', pulse, { passive: true });
        document.addEventListener('visibilitychange', sync);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            size.disconnect();
            pool.removeEventListener('pointerdown', pulse);
            document.removeEventListener('visibilitychange', sync);
            unsubscribe();
            renderer?.webgl?.dispose();
        };
    }, []);
    return <canvas ref={canvas} className="ripples" aria-hidden />;
}

export function RipplesToggle({ pause, play }: { pause: string; play: string }) {
    const state = useSyncExternalStore(subscribe, playback);
    if (state === 'still') return null;
    const isPaused = state === 'paused';
    return (
        <button type="button" className="motionbtn" onClick={() => setPaused(!isPaused)}>
            {isPaused ? <Play aria-hidden size={14} /> : <Pause aria-hidden size={14} />}
            <span>{isPaused ? play : pause}</span>
        </button>
    );
}
