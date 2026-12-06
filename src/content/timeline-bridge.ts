import { createReads, type Reads } from './runtime/reads.ts';
import { createTimeline, MIN_TURNS, RAIL_WIDTH, type TimelineSource } from './runtime/timeline.ts';
import type { FrameReason } from './runtime/scheduler.ts';

type BridgeOptions = { onStale(): void };

function create(options: BridgeOptions) {
    const phase = createReads(() => null, sample => sample());
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function withReads<T>(read: (reads: Reads) => T): T {
        if (phase.isOpen) return read(phase.reads);
        phase.open();
        try {
            return read(phase.reads);
        } finally {
            phase.close();
        }
    }

    function cancel() {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        frame = 0;
        timer = undefined;
    }

    function scrolled() {
        cancel();
        withReads(reads => timeline.readScroll(reads));
        timeline.paint();
    }

    function request(reason: FrameReason) {
        if (reason !== 'scroll') {
            options.onStale();
            return;
        }
        if (frame) return;
        frame = requestAnimationFrame(scrolled);
        timer = setTimeout(scrolled, 120);
    }

    const timeline = createTimeline({ request, withReads, jump: 'smooth' });

    function cycle(source: TimelineSource | null) {
        withReads(reads => timeline.read(source, reads));
        timeline.paint();
    }

    return {
        update(source: TimelineSource | null) {
            const hidden = !timeline.visible;
            cycle(source);
            if (hidden && timeline.visible) cycle(source);
        },
        destroy() {
            cancel();
            timeline.destroy();
        },
        get visible() {
            return timeline.visible;
        },
        get count() {
            return timeline.count;
        }
    };
}

Object.assign(globalThis, { widerMessageNavigation: { create, RAIL_WIDTH, MIN_TURNS } });
