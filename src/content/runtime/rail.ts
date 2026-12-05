import { ATTRIBUTES } from '../../shared/markers.ts';
import type { Turn } from './adapter.ts';
import type { Reads } from './reads.ts';
import type { FrameReason } from './scheduler.ts';

export const RAIL_WIDTH = 24;
export const MIN_TURNS = 2;
const MAX_PITCH = 24;
const MAGNIFY_RADIUS = 72;
const OLDER_SIZE = 24;
const OLDER_SETTLE_MS = 1500;
const MAX_VISIBLE = 20;
const RELOCATE_MS = 250;
const RELOCATE_TRIES = 4;
const SETTLE_MS = 5000;
const SETTLE_FALLBACK_MS = 1000;
const PREVIEW_MAX = 280;
const PREVIEW_MIN = 120;
const CANCEL_EVENTS = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;

export type Bounds = { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number };
export type RailSource = { readonly turns: readonly Turn[]; readonly scrollRoot: Element; readonly bounds: Bounds; readonly container: Element | null };
export type RailLabels = {
    readonly rail: string;
    readonly older: string;
    readonly attachment: string;
    message(n: number, total: number): string;
};
export type RailOptions = {
    readonly labels: RailLabels;
    readonly scrollInset: number;
    request(reason: FrameReason): void;
    withReads<T>(read: (reads: Reads) => T): T;
};
export type Rail = ReturnType<typeof createRail>;

type Entry = {
    readonly id: unknown;
    readonly key: string | null;
    element: Element | null;
    text: string;
    offset: number | null;
    y: number;
    button: HTMLButtonElement | null;
};
type HostStyle = { readonly ink: string; readonly surface: string; readonly font: string };
type ScrollCommand = { readonly top: number; readonly behavior: ScrollBehavior };
type Pending = { readonly entry: Entry; tries: number; timer: ReturnType<typeof setTimeout> | undefined };
type Settle = { readonly element: Element; height: number; moving: boolean; readonly deadline: number; readonly fallback: ReturnType<typeof setTimeout> };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const motion = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

export function createRail(options: RailOptions) {
    const { labels } = options;
    const rail = document.createElement('nav');
    rail.className = 'wg-nav';
    rail.setAttribute('aria-label', labels.rail);
    rail.setAttribute(ATTRIBUTES.own, '');
    rail.hidden = true;
    const older = document.createElement('button');
    older.type = 'button';
    older.className = 'wg-nav-older';
    older.setAttribute('aria-label', labels.older);
    older.append(document.createElement('span'), document.createElement('span'), document.createElement('span'));
    older.hidden = true;
    const list = document.createElement('div');
    list.className = 'wg-nav-list';
    rail.append(older, list);
    const preview = document.createElement('div');
    preview.className = 'wg-nav-preview';
    preview.id = `wg-nav-preview-${Math.random().toString(36).slice(2)}`;
    preview.setAttribute('role', 'tooltip');
    preview.setAttribute(ATTRIBUTES.own, '');
    preview.hidden = true;
    const previewText = document.createElement('span');
    previewText.className = 'wg-nav-preview-text';
    preview.append(previewText);

    let pool: Entry[] = [];
    let turns: Entry[] = [];
    let visible: Entry[] = [];
    let start = 0;
    let measured: { height: number; width: number } | null = null;
    let pending: Pending | null = null;
    let settle: Settle | null = null;
    let path = location.pathname;
    let scrollRoot: Element | null = null;
    let container: Element = document.documentElement;
    let host: HostStyle | null = null;
    let bounds: Bounds | null = null;
    let shown = false;
    let olderShown = false;
    let railTop = 0;
    let pitch = MAX_PITCH;
    let activeIndex = -1;
    let wantedActive = -1;
    let focusIndex = 0;
    let hoverIndex = -1;
    let pointerY: number | null = null;
    let olderExhausted = false;
    let olderTimer: ReturnType<typeof setTimeout> | null = null;
    let olderCheck: Entry | null | undefined;
    let realignWanted = false;
    let scrolls: ScrollCommand[] = [];
    let destroyed = false;

    const textOf = (entry: Entry) => entry.text ? entry.text : labels.attachment;

    function magnifyCenter(): number | null {
        if (pointerY !== null) return pointerY;
        if (rail.contains(document.activeElement) && turns[focusIndex]) return MAX_PITCH / 2 + pitch * focusIndex;
        return null;
    }

    function tickPositions(): number[] {
        const n = turns.length;
        const base = turns.map((_, i) => MAX_PITCH / 2 + pitch * i);
        const center = magnifyCenter();
        if (center === null || pitch >= MAX_PITCH || n < 2) return base;
        const reach = MAGNIFY_RADIUS / MAX_PITCH;
        const index = (center - MAX_PITCH / 2) / pitch;
        const weights: number[] = [];
        for (let i = 0; i < n - 1; i++) weights.push(Math.max(0, 1 - Math.abs(i + 0.5 - index) / reach));
        const total = weights.reduce((sum, w) => sum + w, 0);
        const span = pitch * (n - 1);
        if (n - 1 - total < 0.5) return base;
        const spread = Math.min(MAX_PITCH, span / 2 / Math.max(total, 1e-6));
        const rest = (span - spread * total) / (n - 1 - total);
        const positions = [base[0]!];
        for (let i = 0; i < n - 1; i++) positions.push(positions[i]! + rest + (spread - rest) * weights[i]!);
        return positions;
    }

    function layout() {
        if (!bounds || !turns.length) return;
        const olderSpace = older.hidden ? 0 : OLDER_SIZE;
        const available = Math.max(0, bounds.bottom - bounds.top - olderSpace);
        const n = turns.length;
        pitch = n * MAX_PITCH <= available ? MAX_PITCH : Math.max(0, (available - MAX_PITCH) / Math.max(n - 1, 1));
        const height = pitch * (n - 1) + MAX_PITCH;
        const total = height + olderSpace;
        railTop = bounds.top + Math.max(0, (bounds.bottom - bounds.top - total) / 2);
        rail.style.left = `${bounds.right - RAIL_WIDTH}px`;
        rail.style.top = `${railTop}px`;
        rail.style.height = `${total}px`;
        list.style.height = `${height}px`;
        rail.classList.toggle('wg-nav--dense', pitch < MAX_PITCH);
        tickPositions().forEach((y, i) => {
            const turn = turns[i]!;
            turn.button!.style.top = `${y - MAX_PITCH / 2}px`;
            turn.y = y;
        });
    }

    function measure(reads: Reads, root: Element) {
        const rootTop = reads.rect(root).top;
        const scrolled = reads.scrollTop(root);
        const shifts: number[] = [];
        for (const entry of pool) {
            if (!entry.element || !entry.element.isConnected) continue;
            const offset = reads.rect(entry.element).top - rootTop + scrolled;
            if (entry.offset !== null) shifts.push(offset - entry.offset);
            entry.offset = offset;
        }
        if (shifts.length) {
            shifts.sort((a, b) => a - b);
            const shift = shifts[shifts.length >> 1]!;
            if (shift) for (const entry of pool) if (!entry.element && entry.offset !== null) entry.offset += shift;
        }
        measured = { height: reads.scrollHeight(root), width: reads.clientWidth(root) };
    }

    function ensureMeasured(reads: Reads, root: Element) {
        if (!measured || measured.height !== reads.scrollHeight(root) || measured.width !== reads.clientWidth(root) ||
            pool.some(entry => entry.offset === null)) measure(reads, root);
    }

    function merge(reads: Reads, root: Element, mounted: readonly Turn[]) {
        const previous = new Map(pool.map(entry => [entry.id, entry]));
        const current = mounted.map(turn => {
            const id = turn.key || turn.element;
            const entry = previous.get(id) ?? { id, key: turn.key || null, element: null, text: '', offset: null, y: 0, button: null };
            entry.element = turn.element;
            entry.text = turn.text;
            return entry;
        });
        const ids = new Set(current.map(entry => entry.id));
        const remembered = pool.filter(entry => entry.key && !ids.has(entry.id) && entry.offset !== null);
        for (const entry of remembered) entry.element = null;
        pool = current.concat(remembered);
        if (!current.length) {
            pool = [];
            return;
        }
        measure(reads, root);
        const first = current[0]!.offset!;
        const last = current[current.length - 1]!.offset!;
        const sorted = remembered.sort((a, b) => a.offset! - b.offset!);
        pool = sorted.filter(entry => entry.offset! < first).concat(current, sorted.filter(entry => entry.offset! > last));
    }

    function forget() {
        pool = [];
        start = 0;
        measured = null;
        pending = null;
        clearSettle();
    }

    function selectWindow(index: number): number {
        const activeEntry = pool[index];
        while (pool.length > MAX_VISIBLE) {
            let far = -1;
            pool.forEach((entry, i) => {
                if (!entry.element && entry !== pending?.entry && (far < 0 || Math.abs(i - index) > Math.abs(far - index))) far = i;
            });
            if (far < 0) break;
            pool.splice(far, 1);
            index = activeEntry ? pool.indexOf(activeEntry) : index;
        }
        const size = Math.min(MAX_VISIBLE, pool.length);
        const edge = Math.min(3, size >> 2);
        if (start > pool.length - size || index < start + edge || index >= start + size - edge) {
            start = clamp(index - (size >> 1), 0, pool.length - size);
        }
        visible = pool.slice(start, start + size);
        return index;
    }

    function scrollRange(reads: Reads, root: Element): [number, number] {
        const range = reads.scrollHeight(root) - reads.clientHeight(root);
        return reads.computed(root, 'flex-direction') === 'column-reverse' ? [-range, 0] : [0, range];
    }

    function atTop(reads: Reads, root: Element) {
        return reads.scrollTop(root) <= scrollRange(reads, root)[0] + 1;
    }

    function updateOlder(reads: Reads, root: Element) {
        const top = atTop(reads, root);
        if (top && !olderExhausted && olderTimer === null) {
            const first = pool[0] ?? null;
            olderTimer = setTimeout(() => {
                olderTimer = null;
                olderCheck = first;
                options.request('scroll');
            }, OLDER_SETTLE_MS);
        }
        olderShown = !olderExhausted && !top;
    }

    function updateActive(reads: Reads) {
        const root = scrollRoot;
        if (!root || !pool.length) return;
        ensureMeasured(reads, root);
        const line = reads.scrollTop(root) + options.scrollInset + 8;
        let low = 0;
        let high = pool.length - 1;
        let index = 0;
        while (low <= high) {
            const mid = (low + high) >> 1;
            if (pool[mid]!.offset! <= line) {
                index = mid;
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        if (reads.scrollTop(root) >= scrollRange(reads, root)[1] - 1) {
            const lastMounted = pool.findLastIndex(entry => entry.element);
            if (lastMounted >= 0) index = lastMounted;
        }
        index = selectWindow(index);
        wantedActive = index - start;
        updateOlder(reads, root);
    }

    function scrollTarget(reads: Reads, root: Element, element: Element, behavior: ScrollBehavior): ScrollCommand {
        const delta = reads.rect(element).top - reads.rect(root).top - options.scrollInset;
        const [min, max] = scrollRange(reads, root);
        return { top: clamp(reads.scrollTop(root) + delta, min, max), behavior };
    }

    function clearPending() {
        if (pending) clearTimeout(pending.timer);
        pending = null;
        clearSettle();
    }

    function settleOn(reads: Reads, root: Element, element: Element) {
        clearSettle();
        settle = { element, height: reads.scrollHeight(root), moving: true, deadline: performance.now() + SETTLE_MS,
            fallback: setTimeout(onScrollEnd, SETTLE_FALLBACK_MS) };
    }

    function clearSettle() {
        if (settle) clearTimeout(settle.fallback);
        settle = null;
    }

    function onScrollEnd() {
        if (!settle) return;
        clearTimeout(settle.fallback);
        settle.moving = false;
        realignWanted = true;
        options.request('scroll');
    }

    function realign(reads: Reads) {
        realignWanted = false;
        const root = scrollRoot;
        if (!settle || settle.moving || !root) return;
        if (performance.now() > settle.deadline || !settle.element.isConnected) {
            clearSettle();
            return;
        }
        const height = reads.scrollHeight(root);
        if (height === settle.height) return;
        settle.height = height;
        const delta = reads.rect(settle.element).top - reads.rect(root).top - options.scrollInset;
        if (Math.abs(delta) > 2) scrolls.push(scrollTarget(reads, root, settle.element, 'auto'));
    }

    function resolvePending(reads: Reads) {
        const root = scrollRoot;
        const element = pending?.entry.element;
        if (!root || !element || !element.isConnected) return;
        clearPending();
        scrolls.push(scrollTarget(reads, root, element, 'auto'));
        settleOn(reads, root, element);
    }

    function relocate() {
        const root = scrollRoot;
        const current = pending;
        if (!root || !current) return;
        const [min, max] = options.withReads(reads => scrollRange(reads, root));
        root.scrollTo({ top: clamp(current.entry.offset! - options.scrollInset, min, max), behavior: 'auto' });
        current.timer = setTimeout(() => {
            if (!pending) return;
            options.request('content');
            current.timer = setTimeout(() => {
                if (!pending) return;
                if (++current.tries >= RELOCATE_TRIES || !pool.includes(current.entry)) clearPending();
                else relocate();
            }, RELOCATE_MS);
        }, RELOCATE_MS);
    }

    function cancelRelocation(event: Event) {
        if ((pending || settle) && !rail.contains(event.target as Node)) clearPending();
    }

    function setActive(index: number) {
        if (index === activeIndex) return;
        turns[activeIndex]?.button!.removeAttribute('aria-current');
        activeIndex = index;
        turns[index]?.button!.setAttribute('aria-current', 'location');
    }

    function scrollToTurn(index: number) {
        const turn = turns[index];
        const root = scrollRoot;
        if (!turn || !root) return;
        clearPending();
        const element = turn.element;
        if (element && element.isConnected) {
            const target = options.withReads(reads => {
                const command = scrollTarget(reads, root, element, motion());
                settleOn(reads, root, element);
                return command;
            });
            root.scrollTo(target);
            setActive(index);
            return;
        }
        if (!turn.key) {
            options.request('content');
            return;
        }
        pending = { entry: turn, tries: 0, timer: undefined };
        relocate();
        setActive(index);
    }

    function showPreview(index: number) {
        const turn = turns[index];
        if (!turn || !bounds) return;
        previewText.textContent = textOf(turn);
        preview.hidden = false;
        for (const item of turns) item.button!.removeAttribute('aria-describedby');
        turn.button!.setAttribute('aria-describedby', preview.id);
        const tickY = railTop + (older.hidden ? 0 : OLDER_SIZE) + turn.y;
        const width = Math.min(PREVIEW_MAX, Math.max(PREVIEW_MIN, bounds.right - bounds.left - RAIL_WIDTH - 24));
        preview.style.maxWidth = `${width}px`;
        const rect = options.withReads(reads => reads.rect(preview));
        preview.style.left = `${Math.max(bounds.left + 8, bounds.right - RAIL_WIDTH - rect.width - 8)}px`;
        preview.style.top = `${clamp(tickY - rect.height / 2, bounds.top, Math.max(bounds.top, bounds.bottom - rect.height))}px`;
    }

    function hidePreview() {
        preview.hidden = true;
        for (const turn of turns) turn.button!.removeAttribute('aria-describedby');
    }

    function setHover(index: number) {
        if (hoverIndex === index) return;
        turns[hoverIndex]?.button!.classList.remove('wg-nav-hover');
        hoverIndex = index;
        turns[index]?.button!.classList.add('wg-nav-hover');
    }

    function listTop() {
        return options.withReads(reads => reads.rect(list).top);
    }

    function nearestTick(clientY: number) {
        const y = clientY - listTop();
        let best = -1;
        let distance = Infinity;
        turns.forEach((turn, i) => {
            const d = Math.abs(turn.y - y);
            if (d < distance) {
                best = i;
                distance = d;
            }
        });
        return best;
    }

    function focusTurn(index: number) {
        const next = turns[clamp(index, 0, turns.length - 1)];
        if (!next) return;
        for (const turn of turns) turn.button!.tabIndex = -1;
        next.button!.tabIndex = 0;
        focusIndex = turns.indexOf(next);
        next.button!.focus({ preventScroll: true });
    }

    function makeButton(turn: Entry) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'wg-nav-tick';
        button.tabIndex = -1;
        button.append(document.createElement('span'));
        button.addEventListener('click', event => {
            if (event.detail === 0) scrollToTurn(turns.indexOf(turn));
        });
        button.addEventListener('focus', () => {
            focusIndex = turns.indexOf(turn);
            layout();
            showPreview(focusIndex);
        });
        button.addEventListener('blur', event => {
            if (!rail.contains(event.relatedTarget as Node | null) && pointerY === null) {
                hidePreview();
                layout();
            }
        });
        return button;
    }

    older.addEventListener('click', () => {
        const root = scrollRoot;
        if (!root) return;
        clearPending();
        const [min] = options.withReads(reads => scrollRange(reads, root));
        root.scrollTo({ top: min, behavior: motion() });
    });
    list.addEventListener('pointermove', event => {
        const y = event.clientY - listTop();
        pointerY = clamp(y, 0, pitch * (turns.length - 1) + MAX_PITCH);
        layout();
        setHover(nearestTick(event.clientY));
        showPreview(hoverIndex);
    });
    list.addEventListener('pointerleave', () => {
        pointerY = null;
        setHover(-1);
        if (!rail.contains(document.activeElement)) hidePreview();
        layout();
    });
    list.addEventListener('click', event => {
        if (event.detail === 0) return;
        const index = nearestTick(event.clientY);
        if (index >= 0) scrollToTurn(index);
    });
    list.addEventListener('keydown', event => {
        const keys: Record<string, number> = { ArrowUp: focusIndex - 1, ArrowDown: focusIndex + 1, Home: 0, End: turns.length - 1 };
        if (event.key === 'Escape') {
            hidePreview();
            return;
        }
        if (!Object.hasOwn(keys, event.key)) return;
        event.preventDefault();
        focusTurn(keys[event.key]!);
    });
    rail.addEventListener('pointerdown', event => {
        if (rail.classList.contains('wg-nav--hosted')) event.stopPropagation();
    });

    const onScroll = () => options.request('scroll');

    function setScrollRoot(next: Element | null) {
        if (next === scrollRoot) return;
        if (scrollRoot) {
            scrollRoot.removeEventListener('scroll', onScroll);
            scrollRoot.removeEventListener('scrollend', onScrollEnd);
            for (const type of CANCEL_EVENTS) scrollRoot.removeEventListener(type, cancelRelocation, true);
        }
        scrollRoot = next;
        clearPending();
        forget();
        olderExhausted = false;
        if (olderTimer !== null) clearTimeout(olderTimer);
        olderTimer = null;
        if (scrollRoot) {
            scrollRoot.addEventListener('scroll', onScroll, { passive: true });
            scrollRoot.addEventListener('scrollend', onScrollEnd, { passive: true });
            for (const type of CANCEL_EVENTS) scrollRoot.addEventListener(type, cancelRelocation, { capture: true, passive: true });
        }
    }

    function hostStyle(reads: Reads, root: Element): HostStyle {
        let surface = '';
        for (let element: Element | null = root; element; element = element.parentElement) {
            const color = reads.computed(element, 'background-color');
            if (color && color !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(color)) {
                surface = color;
                break;
            }
        }
        return { ink: reads.computed(root, 'color'), surface: surface || '#ffffff', font: reads.computed(root, 'font-family') };
    }

    function origin(reads: Reads): { left: number; top: number } {
        if (rail.hidden || rail.parentNode !== container) return { left: 0, top: 0 };
        const rect = reads.rect(rail);
        return { left: rect.left - (parseFloat(rail.style.left) || 0), top: rect.top - (parseFloat(rail.style.top) || 0) };
    }

    function render() {
        const same = visible.length === turns.length && visible.every((entry, i) => entry === turns[i]);
        if (same) return;
        const focused = turns.find(turn => turn.button === document.activeElement);
        const hadFocus = rail.contains(document.activeElement);
        setActive(-1);
        setHover(-1);
        turns = visible;
        for (const turn of turns) turn.button ??= makeButton(turn);
        const keep = new Set(turns.map(turn => turn.button));
        for (const button of [...list.children]) if (!keep.has(button as HTMLButtonElement)) button.remove();
        turns.forEach((turn, i) => {
            if (list.children[i] !== turn.button) list.insertBefore(turn.button!, list.children[i] ?? null);
        });
        focusIndex = focused && turns.includes(focused) ? turns.indexOf(focused) : clamp(focusIndex, 0, turns.length - 1);
        if (hadFocus && !rail.contains(document.activeElement)) focusTurn(focusIndex);
    }

    return {
        get visible() {
            return !rail.hidden;
        },
        get count() {
            return rail.hidden ? 0 : turns.length;
        },
        read(source: RailSource | null, reads: Reads) {
            if (destroyed) return;
            scrolls = [];
            if (!source) {
                shown = false;
                return;
            }
            if (location.pathname !== path) {
                path = location.pathname;
                clearPending();
                forget();
            }
            setScrollRoot(source.scrollRoot);
            const first = pool[0];
            merge(reads, source.scrollRoot, source.turns);
            if (first && pool.indexOf(first) > 0) olderExhausted = false;
            if (pool.length < MIN_TURNS) {
                shown = false;
                return;
            }
            container = source.container ?? document.documentElement;
            host = hostStyle(reads, source.scrollRoot);
            const at = origin(reads);
            bounds = { left: source.bounds.left - at.left, right: source.bounds.right - at.left,
                top: source.bounds.top - at.top, bottom: source.bounds.bottom - at.top };
            shown = true;
            updateActive(reads);
            resolvePending(reads);
            realign(reads);
        },
        readScroll(reads: Reads) {
            if (destroyed || !shown || !scrollRoot) return;
            scrolls = [];
            if (olderCheck !== undefined) {
                if (atTop(reads, scrollRoot) && pool[0] === olderCheck) olderExhausted = true;
                olderCheck = undefined;
            }
            updateActive(reads);
            if (realignWanted) realign(reads);
        },
        paint() {
            if (destroyed) return;
            if (!shown) {
                if (!rail.hidden) rail.hidden = true;
                if (!preview.hidden) hidePreview();
                return;
            }
            const hosted = container !== document.documentElement;
            if (rail.parentNode !== container || preview.parentNode !== container) container.append(rail, preview);
            rail.classList.toggle('wg-nav--hosted', hosted);
            preview.classList.toggle('wg-nav--hosted', hosted);
            for (const target of [rail, preview]) {
                for (const [name, value] of [['--wg-nav-ink', host!.ink], ['--wg-nav-surface', host!.surface], ['--wg-nav-font', host!.font]] as const) {
                    if (target.style.getPropertyValue(name) !== value) target.style.setProperty(name, value);
                }
            }
            if (rail.hidden) rail.hidden = false;
            if (older.hidden === olderShown) older.hidden = !olderShown;
            render();
            setActive(wantedActive);
            turns.forEach((turn, i) => {
                const button = turn.button!;
                const label = `${labels.message(i + 1, turns.length)}: ${textOf(turn).slice(0, 80)}`;
                const tabIndex = i === focusIndex ? 0 : -1;
                if (button.tabIndex !== tabIndex) button.tabIndex = tabIndex;
                if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
            });
            layout();
            const root = scrollRoot;
            for (const command of scrolls) root?.scrollTo(command);
            scrolls = [];
        },
        destroy() {
            destroyed = true;
            if (olderTimer !== null) clearTimeout(olderTimer);
            setScrollRoot(null);
            rail.remove();
            preview.remove();
            turns = [];
        }
    };
}
