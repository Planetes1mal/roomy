import { createLedger, type Writes } from './ledger.ts';
import { createReads, type Reads } from './reads.ts';

export type FrameReason = 'mutation' | 'content' | 'drift' | 'resize' | 'settings' | 'navigation' | 'event' | 'effect' |
    'scroll' | 'status';
export type Batch = { readonly reasons: ReadonlySet<FrameReason> };
export type Round<P> = {
    read(batch: Batch, reads: Reads): P;
    write(plan: P, writes: Writes): void;
};
export type Intake = (records: readonly MutationRecord[]) => { reason: FrameReason | null; flush: boolean };
export type Scheduler = {
    request(reason: FrameReason): void;
    flush(reason: FrameReason): void;
    observe(target: Node, attributes: readonly string[]): void;
    observeSize(elements: readonly Element[]): void;
    withReads<T>(read: (reads: Reads) => T): T;
    afterPaint(callback: () => void): void;
    retire(last?: (writes: Writes) => void): void;
};

const FALLBACK_MS = 32;

export function createScheduler<A, B>(first: Round<A>, second: Round<B>, intake: Intake): Scheduler {
    const ledger = createLedger(() => request('drift'));
    const phase = createReads((element, property) => ledger.applied(element, property), (sample, layer) => ledger.native(sample, layer));
    const reasons = new Set<FrameReason>();
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    let retired = false;
    let sized: readonly Element[] = [];
    const painting = new Set<number>();

    const observer = new MutationObserver(records => {
        if (retired) return;
        const { reason, flush: now } = intake(records);
        if (!reason) return;
        if (now) flush(reason);
        else request(reason);
    });
    const resize = new ResizeObserver(() => request('resize'));

    function cancel() {
        if (frame) cancelAnimationFrame(frame);
        clearTimeout(timer);
        frame = 0;
        timer = undefined;
    }

    function read<P>(round: Round<P>, batch: Batch): P {
        phase.open();
        try {
            return round.read(batch, phase.reads);
        } finally {
            phase.close();
        }
    }

    function write<P>(round: Round<P>, plan: P) {
        ledger.open();
        try {
            round.write(plan, ledger.writes);
        } finally {
            ledger.close();
        }
    }

    function run() {
        cancel();
        const pending = observer.takeRecords();
        if (pending.length) {
            const { reason } = intake(pending);
            if (reason) reasons.add(reason);
        }
        const batch: Batch = { reasons: new Set(reasons) };
        reasons.clear();
        running = true;
        try {
            write(first, read(first, batch));
            write(second, read(second, batch));
        } finally {
            running = false;
            observer.takeRecords();
            ledger.discard();
        }
        if (reasons.size) schedule();
    }

    function schedule() {
        if (frame || retired) return;
        frame = requestAnimationFrame(() => {
            if (!retired) run();
        });
        timer = setTimeout(() => {
            if (!retired) run();
        }, FALLBACK_MS);
    }

    function request(reason: FrameReason) {
        if (retired) return;
        reasons.add(reason);
        if (!running) schedule();
    }

    function flush(reason: FrameReason) {
        if (retired) return;
        reasons.add(reason);
        if (running) return;
        run();
    }

    return {
        request,
        flush,
        observe(target, attributes) {
            observer.observe(target, {
                childList: true, subtree: true, attributes: true, attributeOldValue: true,
                attributeFilter: [...new Set(['class', 'hidden', 'inert', 'role', 'data-theme', ...attributes])]
            });
        },
        observeSize(elements) {
            if (elements.length === sized.length && elements.every((element, index) => element === sized[index])) return;
            resize.disconnect();
            sized = elements;
            for (const element of elements) resize.observe(element);
        },
        withReads(reader) {
            const nested = phase.isOpen;
            if (!nested) phase.open();
            try {
                return reader(phase.reads);
            } finally {
                if (!nested) phase.close();
            }
        },
        afterPaint(callback) {
            const outer = requestAnimationFrame(() => {
                painting.delete(outer);
                const inner = requestAnimationFrame(() => {
                    painting.delete(inner);
                    if (!retired) callback();
                });
                painting.add(inner);
            });
            painting.add(outer);
        },
        retire(last) {
            if (last) {
                ledger.open();
                try {
                    last(ledger.writes);
                } finally {
                    ledger.close();
                }
            }
            retired = true;
            cancel();
            for (const id of painting) cancelAnimationFrame(id);
            painting.clear();
            observer.disconnect();
            resize.disconnect();
            ledger.disconnect();
        }
    };
}
