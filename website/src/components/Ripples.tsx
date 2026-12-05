import { useEffect, useRef } from 'react';

const W = 160;
const H = 96;

function draw(context: CanvasRenderingContext2D, image: ImageData, time: number) {
    const data = image.data;
    for (let y = 0; y < H; y++) {
        const v = y / 14;
        for (let x = 0; x < W; x++) {
            const u = x / 14;
            const wu = u + Math.sin(v * 0.9 + time * 0.7) * 1.3 + Math.sin(v * 2.3 - time * 0.4) * 0.35;
            const wv = v + Math.sin(u * 0.8 - time * 0.6) * 1.3 + Math.sin(u * 2.1 + time * 0.5) * 0.35;
            const a = Math.sin(wu * 1.9 + time * 0.5);
            const b = Math.sin(wv * 2.1 - time * 0.45);
            const c = Math.sin((wu - wv) * 1.3 + time * 0.3);
            const light = Math.exp(-11 * a * a) * 0.9 + Math.exp(-11 * b * b) * 0.9 + Math.exp(-14 * c * c) * 0.6;
            const i = (y * W + x) * 4;
            data[i] = 255;
            data[i + 1] = 255;
            data[i + 2] = 255;
            data[i + 3] = Math.min(255, light * 105);
        }
    }
    context.putImageData(image, 0, 0);
}

export function Ripples() {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const element = canvas.current;
        const context = element?.getContext('2d');
        if (!element || !context) return;
        const image = context.createImageData(W, H);
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        let frame = 0;
        let visible = true;
        let last = 0;
        const tick = (now: number) => {
            frame = requestAnimationFrame(tick);
            if (!visible || now - last < 33) return;
            last = now;
            draw(context, image, now / 2600);
        };
        draw(context, image, 0);
        if (still) return;
        const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
        observer.observe(element);
        frame = requestAnimationFrame(tick);
        return () => { cancelAnimationFrame(frame); observer.disconnect(); };
    }, []);
    return <canvas ref={canvas} className="ripples" width={W} height={H} aria-hidden />;
}
