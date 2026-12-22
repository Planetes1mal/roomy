import { ATTRIBUTES } from '../../shared/markers.ts';
import { css, MOTION } from '../../ui/curves.ts';
import type { Turn } from './adapter.ts';
import type { Reads } from './reads.ts';
import type { FrameReason } from './scheduler.ts';

export const RAIL_WIDTH = 24;
export const MIN_TURNS = 2;
const ROW = 30;
const OLDER_SIZE = 24;
const OLDER_SETTLE_MS = 1500;
const OVERSCAN = 4;
const PANEL_MAX = 320;
const PANEL_NARROW = 280;
const OPEN_MS = 90;
const CLOSE_MS = 260;
const LINE_MAX = 200;
const RELOCATE_MS = 250;
const RELOCATE_TRIES = 4;
const SETTLE_MS = 5000;
const REMOVED_MS = 500;
const SETTLE_FALLBACK_MS = 1000;
const SCROLL_CANCELS = ['wheel', 'touchstart'] as const;
const PAGE_CANCELS = ['keydown', 'pointerdown'] as const;
const SVG = 'http://www.w3.org/2000/svg';
const CLIP = 'M10.5 4.5 5.8 9.2a1.4 1.4 0 0 0 2 2l5-5a2.8 2.8 0 0 0-4-4l-5 5a4.2 4.2 0 0 0 6 6l4.2-4.2';

export type Bounds = { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number };
export type TimelineSource = {
    readonly turns: readonly Turn[];
    readonly scrollRoot: Element;
    readonly bounds: Bounds;
    readonly scrollInset: number;
    readonly container: Element | null;
    readonly contentRight: number;
    readonly lead: Element | null;
    readonly historyPage: number | null;
};
export type TimelineOptions = {
    request(reason: FrameReason): void;
    withReads<T>(read: (reads: Reads) => T): T;
    readonly jump: ScrollBehavior;
};
export type Timeline = ReturnType<typeof createTimeline>;

const finite = (animation: Animation) => animation.playState === 'running' &&
    animation.effect?.getComputedTiming().endTime !== Infinity;

function moving(reads: Reads, root: Element): boolean {
    for (let element: Element | null = root; element; element = element.parentElement) {
        if (reads.animations(element).some(finite)) return true;
    }
    return false;
}

type Panel = 'closed' | 'open' | 'dismissed';
type HostTheme = { readonly ink: string; readonly surface: string; readonly tone: 'light' | 'dark' };
type Entry = {
    readonly id: unknown;
    readonly key: string | null;
    element: Element | null;
    line: string;
    attachments: readonly string[];
    offset: number | null;
    next: Entry | null;
};
type Row = {
    readonly item: HTMLLIElement;
    readonly button: HTMLButtonElement;
    readonly files: HTMLSpanElement;
    readonly count: HTMLSpanElement;
    readonly hint: HTMLSpanElement;
    readonly line: HTMLSpanElement;
    entry: Entry | null;
};
type Geometry = { readonly left: number; readonly top: number; readonly height: number; readonly view: number; readonly panel: number };
type ScrollCommand = { readonly top: number; readonly behavior: ScrollBehavior };
type Pending = { readonly entry: Entry; tries: number; timer: ReturnType<typeof setTimeout> | undefined };
type Settle = {
    readonly entry: Entry;
    readonly element: Element;
    height: number;
    moving: boolean;
    readonly deadline: number;
    readonly fallback: ReturnType<typeof setTimeout>;
};

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const px = (value: number) => `${Math.round(value * 100) / 100}px`;
const transparent = (color: string) => !color || color === 'transparent' || /^rgba\(.*,\s*0\)$/.test(color);

export function firstLine(text: string): string {
    for (const raw of text.split('\n')) {
        const line = raw.replace(/\s+/g, ' ').trim();
        if (line) return line.slice(0, LINE_MAX);
    }
    return '';
}

function lightInk(color: string): boolean {
    const values = (color.match(/[\d.]+%?/g) ?? []).map(value => value.endsWith('%') ? parseFloat(value) / 100 : parseFloat(value));
    if (/^ok(lch|lab)\(/.test(color)) return (values[0] ?? 0) > 0.6;
    const scale = color.startsWith('color(') ? 1 : 255;
    const [r = 0, g = 0, b = 0] = values.slice(0, 3).map(value => value / scale);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5;
}

function put(element: HTMLElement, property: string, value: string) {
    if (element.style.getPropertyValue(property) !== value) element.style.setProperty(property, value);
}

function mark(element: Element, name: string, value: string | null) {
    if (element.getAttribute(name) === value) return;
    if (value === null) element.removeAttribute(name);
    else element.setAttribute(name, value);
}

function text(element: Element, value: string) {
    if (element.textContent !== value) element.textContent = value;
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
    const element = document.createElement(tag);
    element.className = className;
    return element;
}

export function createTimeline(options: TimelineOptions) {
    const motion = (): ScrollBehavior => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : options.jump;
    const labels = {
        timeline: chrome.i18n.getMessage('navigationLabel') || 'Timeline',
        older: chrome.i18n.getMessage('navigationEarlier') || 'Earlier messages',
        attachment: chrome.i18n.getMessage('navigationAttachment') || 'Attachment',
        attachments: (n: number) => (chrome.i18n.getMessage('navigationAttachments') || 'Attachments: {n}').replace('{n}', String(n))
    };
    const nav = node('nav', 'wg-nav');
    nav.setAttribute('aria-label', labels.timeline);
    nav.setAttribute(ATTRIBUTES.own, '');
    nav.dataset.state = 'closed';
    nav.hidden = true;
    for (const [name, curve] of [['menu-in', MOTION.menuIn], ['menu-out', MOTION.menuOut], ['fade-in', MOTION.fadeIn],
        ['indicator', MOTION.indicator]] as const) nav.style.setProperty(`--wg-nav-${name}`, css(curve));
    const surface = node('div', 'wg-nav-surface');
    surface.setAttribute('aria-hidden', 'true');
    const older = node('button', 'wg-nav-older');
    older.type = 'button';
    older.tabIndex = -1;
    older.setAttribute('aria-label', labels.older);
    older.append(node('span', ''), node('span', ''), node('span', ''));
    older.hidden = true;
    const viewport = node('div', 'wg-nav-viewport');
    const list = node('ol', 'wg-nav-list');
    viewport.append(list);
    nav.append(surface, older, viewport);

    let entries: Entry[] = [];
    let measured: { height: number; width: number } | null = null;
    let pending: Pending | null = null;
    let settle: Settle | null = null;
    let ending: { readonly last: Entry; readonly at: number; readonly timer: ReturnType<typeof setTimeout> } | null = null;
    let path = location.pathname;
    let departing: { readonly ids: ReadonlySet<unknown>; readonly height: number } | null = null;
    let scrollRoot: Element | null = null;
    let scrollInset = 0;
    let lead: Element | null = null;
    let historyPage: number | null = null;
    let container: Element = document.documentElement;
    let theme: HostTheme | null = null;
    let themeSource: Element | null = null;
    let geometry: Geometry | null = null;
    let paintedView = 0;
    let shown = false;
    let following = false;
    let olderShown = false;
    let olderExhausted = false;
    let olderTimer: ReturnType<typeof setTimeout> | null = null;
    let olderCheck: Entry | null | undefined;
    let realignWanted = false;
    let scrolls: ScrollCommand[] = [];
    let active = -1;
    let wantedActive = -1;
    let focused: Entry | null = null;
    let hovered: Entry | null = null;
    let panel: Panel = 'closed';
    let intent: ReturnType<typeof setTimeout> | undefined;
    let inside = false;
    let refocusing = false;
    let listTop = 0;
    let frame: Bounds | null = null;
    const rows = new Map<Entry, Row>();
    const spare: Row[] = [];
    const rowOf = new WeakMap<Element, Row>();
    let destroyed = false;

    function makeRow(): Row {
        const item = node('li', 'wg-nav-row');
        const button = node('button', 'wg-nav-tick');
        button.type = 'button';
        button.tabIndex = -1;
        const body = node('span', 'wg-nav-text');
        const files = node('span', 'wg-nav-files');
        const icon = document.createElementNS(SVG, 'svg');
        icon.setAttribute('viewBox', '0 0 16 16');
        icon.setAttribute('aria-hidden', 'true');
        const pathNode = document.createElementNS(SVG, 'path');
        pathNode.setAttribute('d', CLIP);
        icon.append(pathNode);
        const count = node('span', 'wg-nav-count');
        count.setAttribute('aria-hidden', 'true');
        const hint = node('span', 'wg-nav-sr');
        files.append(icon, count, hint);
        const line = node('span', 'wg-nav-line');
        line.dir = 'auto';
        body.append(files, line);
        const tick = node('span', 'wg-nav-mark');
        tick.setAttribute('aria-hidden', 'true');
        button.append(body, tick);
        item.append(button);
        const row: Row = { item, button, files, count, hint, line, entry: null };
        rowOf.set(button, row);
        return row;
    }

    function fill(row: Row, entry: Entry) {
        row.entry = entry;
        const files = entry.attachments.length;
        if (row.files.hidden !== !files) row.files.hidden = !files;
        text(row.count, files > 1 ? String(files) : '');
        text(row.hint, files ? `${labels.attachments(files)} ` : '');
        text(row.line, entry.line || entry.attachments.join(', ') || labels.attachment);
        if (row.line.classList.contains('wg-nav-muted') === Boolean(entry.line)) row.line.classList.toggle('wg-nav-muted', !entry.line);
    }

    function measure(reads: Reads, root: Element) {
        const rootTop = reads.rect(root).top;
        const scrolled = reads.scrollTop(root);
        const height = reads.scrollHeight(root);
        const grown = measured ? height - measured.height : 0;
        let pivot: number | null = null;
        let added = Infinity;
        for (const entry of entries) {
            if (!entry.element || !entry.element.isConnected) continue;
            const offset = reads.rect(entry.element).top - rootTop + scrolled;
            if (entry.offset !== null) pivot = Math.min(pivot ?? Infinity, entry.offset);
            else added = Math.min(added, offset);
            entry.offset = offset;
        }
        // Mounted rows are the ones that change height, so rows on the far side of them move by the whole growth.
        // When every mounted row is new, the page may have loaded them above the rows that started there before.
        const side = scrollRange(reads, root)[0] < 0 ? -1 : 1;
        pivot ??= side > 0 ? Math.min(scrolled - grown, added - 3) : scrolled + grown;
        for (const entry of entries) {
            if (entry.element || entry.offset === null) continue;
            if ((entry.offset - pivot) * side > 0) entry.offset += grown * side;
        }
        measured = { height, width: reads.clientWidth(root) };
    }

    function ensureMeasured(reads: Reads, root: Element) {
        if (!measured || measured.height !== reads.scrollHeight(root) || measured.width !== reads.clientWidth(root) ||
            entries.some(entry => entry.offset === null)) measure(reads, root);
    }

    function merge(reads: Reads, root: Element, mounted: readonly Turn[]) {
        const previous = new Map(entries.map(entry => [entry.id, entry]));
        const current = mounted.map(turn => {
            const id = turn.key || turn.element;
            const entry = previous.get(id) ??
                { id, key: turn.key, element: null, line: '', attachments: [], offset: null, next: null };
            entry.element = turn.element;
            entry.line = firstLine(turn.text);
            if (entry.attachments.join('\n') !== turn.attachments.join('\n')) entry.attachments = turn.attachments;
            return entry;
        });
        // A page that fits on the screen and shows no question has none.
        if (!current.length && reads.scrollHeight(root) <= reads.clientHeight(root)) entries = [];
        const places = new Map(current.map((entry, index) => [entry.id, index]));
        settleDeparting(reads, root);
        if (departing && current.length) {
            const { ids } = departing;
            const kept = current.filter(entry => ids.has(entry.id)).length;
            if (!kept) entries = entries.filter(entry => !ids.has(entry.id));
            if (kept < current.length) departing = null;
        }
        const known = withoutReplaced(reads, root, current, previous, places);
        const remembered = known.filter(entry => entry.key && !places.has(entry.id) && entry.offset !== null);
        for (const entry of remembered) entry.element = null;
        entries = current.concat(remembered);
        measure(reads, root);
        entries = arrange(known, current, places);
        dropRemoved(reads, root, current.at(-1));
    }

    // A conversation that still grows under the new URL belongs to it: a new chat gets its URL after the first question.
    function settleDeparting(reads: Reads, root: Element) {
        if (departing && reads.scrollHeight(root) > departing.height &&
            entries.some(entry => entry.element?.isConnected && departing!.ids.has(entry.id))) departing = null;
    }

    // Editing a question replaces it and removes the ones after it: a new row now follows a row that had another neighbour.
    function withoutReplaced(reads: Reads, root: Element, current: readonly Entry[], previous: ReadonlyMap<unknown, Entry>, places: ReadonlyMap<unknown, number>) {
        let known = entries;
        const origin = reads.scrollTop(root) - reads.rect(root).top;
        const lastKnown = current.findLastIndex(entry => previous.has(entry.id));
        // Earlier messages also start where a known row started, but they make the page taller.
        const loaded = lastKnown < 0 && measured !== null && reads.scrollHeight(root) > measured.height;
        current.forEach((entry, index) => {
            if (!loaded && index > lastKnown && !previous.has(entry.id)) {
                // Nothing above an edited question changes, so the new row starts where the replaced one started.
                const top = reads.rect(entry.element!).top + origin;
                const cut = known.findIndex(item => !places.has(item.id) && item.offset !== null && Math.abs(item.offset - top) <= 2);
                if (cut >= 0) known = known.filter((item, at) => at < cut || places.has(item.id));
            }
            const next = current[index + 1] ?? null;
            if (next && entry.next && entry.next !== next && !previous.has(next.id) && !places.has(entry.next.id)) {
                const cut = known.indexOf(entry.next);
                if (cut >= 0) known = known.filter((item, at) => at < cut || places.has(item.id));
            }
            if (next) entry.next = next;
        });
        return known;
    }

    // Offsets of unmounted rows are estimates, so a row keeps its known order next to the mounted ones and the offsets follow it.
    function arrange(known: readonly Entry[], current: readonly Entry[], places: ReadonlyMap<unknown, number>): Entry[] {
        const end = current.length - 1;
        const before: Entry[] = [];
        const after: Entry[] = [];
        const following: (number | null)[] = [];
        let next: number | null = null;
        for (let index = known.length - 1; index >= 0; index--) {
            following[index] = next;
            next = places.get(known[index]!.id) ?? next;
        }
        let previous: number | null = null;
        known.forEach((entry, index) => {
            const place = places.get(entry.id);
            if (place !== undefined) {
                previous = place;
                return;
            }
            if (!entry.key || entry.offset === null) return;
            const upcoming = following[index]!;
            const closes = previous === end;
            const opens = upcoming === 0;
            if (previous === null && upcoming === null || closes && opens) {
                if (end < 0 || entry.offset < current[0]!.offset!) before.push(entry);
                else if (entry.offset > current[end]!.offset!) after.push(entry);
            } else if (opens || previous === null) {
                before.push(entry);
            } else if (closes || upcoming === null) {
                after.push(entry);
            }
        });
        if (end >= 0) {
            let limit = current[0]!.offset!;
            for (const entry of before.toReversed()) limit = entry.offset = Math.min(entry.offset!, limit - 1);
            limit = current[end]!.offset!;
            for (const entry of after) limit = entry.offset = Math.max(entry.offset!, limit + 1);
        }
        return [...before, ...current, ...after];
    }

    // Rows after the last mounted one are gone once the page rests at its end and still mounts nothing after it.
    function dropRemoved(reads: Reads, root: Element, last: Entry | undefined) {
        const index = last ? entries.indexOf(last) : -1;
        const ended = index >= 0 && index < entries.length - 1 && !pending && reads.scrollTop(root) >= scrollRange(reads, root)[1] - 1;
        if (!ended) {
            clearTimeout(ending?.timer);
            ending = null;
        } else if (ending?.last !== last) {
            clearTimeout(ending?.timer);
            ending = { last: last!, at: performance.now(), timer: setTimeout(() => options.request('content'), REMOVED_MS) };
        } else if (performance.now() - ending!.at >= REMOVED_MS - 1) {
            entries = entries.slice(0, index + 1);
            ending = null;
        }
    }

    function forget() {
        entries = [];
        measured = null;
        pending = null;
        clearSettle();
        clearTimeout(ending?.timer);
        ending = null;
        olderExhausted = false;
        olderCheck = undefined;
        if (olderTimer !== null) clearTimeout(olderTimer);
        olderTimer = null;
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
            const first = entries[0] ?? null;
            olderTimer = setTimeout(() => {
                olderTimer = null;
                olderCheck = first;
                options.request('scroll');
            }, OLDER_SETTLE_MS);
        }
        ensureMeasured(reads, root);
        const first = entries[0];
        const start = lead?.isConnected ? reads.rect(lead).bottom - reads.rect(root).top + reads.scrollTop(root) : scrollRange(reads, root)[0];
        const above = first && first.offset !== null ? first.offset - start : 0;
        const paged = historyPage !== null && entries.length >= historyPage;
        olderShown = !olderExhausted && !top && (paged || above > reads.clientHeight(root) / 2);
    }

    function updateActive(reads: Reads) {
        const root = scrollRoot;
        if (!root || !entries.length) return;
        updateOlder(reads, root);
        const target = pending?.entry ?? (settle?.moving ? settle.entry : null);
        if (target && entries.includes(target)) {
            wantedActive = entries.indexOf(target);
            return;
        }
        ensureMeasured(reads, root);
        const line = reads.scrollTop(root) + scrollInset + 8;
        let low = 0;
        let high = entries.length - 1;
        let index = 0;
        while (low <= high) {
            const mid = (low + high) >> 1;
            if (entries[mid]!.offset! <= line) {
                index = mid;
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        if (reads.scrollTop(root) >= scrollRange(reads, root)[1] - 1) {
            const lastMounted = entries.findLastIndex(entry => entry.element);
            if (lastMounted >= 0) index = lastMounted;
        }
        wantedActive = index;
    }

    function scrollTarget(reads: Reads, root: Element, element: Element, behavior: ScrollBehavior): ScrollCommand {
        const delta = reads.rect(element).top - reads.rect(root).top - scrollInset;
        const [min, max] = scrollRange(reads, root);
        return { top: clamp(reads.scrollTop(root) + delta, min, max), behavior };
    }

    function clearPending() {
        if (pending) clearTimeout(pending.timer);
        pending = null;
        clearSettle();
    }

    function settleOn(reads: Reads, root: Element, entry: Entry, element: Element, moving: boolean) {
        clearSettle();
        settle = { entry, element, height: reads.scrollHeight(root), moving, deadline: performance.now() + SETTLE_MS,
            fallback: setTimeout(onScrollEnd, moving ? SETTLE_FALLBACK_MS : 0) };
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
        const delta = reads.rect(settle.element).top - reads.rect(root).top - scrollInset;
        if (Math.abs(delta) > 2) scrolls.push(scrollTarget(reads, root, settle.element, 'auto'));
    }

    function resolvePending(reads: Reads) {
        const root = scrollRoot;
        const entry = pending?.entry;
        const element = entry?.element;
        if (!root || !entry || !element || !element.isConnected) return;
        clearPending();
        scrolls.push(scrollTarget(reads, root, element, 'auto'));
        settleOn(reads, root, entry, element, false);
    }

    function relocate() {
        const root = scrollRoot;
        const current = pending;
        if (!root || !current) return;
        const [min, max] = options.withReads(reads => scrollRange(reads, root));
        root.scrollTo({ top: clamp(current.entry.offset! - scrollInset, min, max), behavior: 'auto' });
        current.timer = setTimeout(() => {
            if (!pending) return;
            options.request('content');
            current.timer = setTimeout(() => {
                if (!pending) return;
                if (++current.tries < RELOCATE_TRIES && entries.includes(current.entry)) {
                    relocate();
                    return;
                }
                clearPending();
                entries = entries.filter(entry => entry !== current.entry);
                options.request('content');
            }, RELOCATE_MS);
        }, RELOCATE_MS);
    }

    function cancelRelocation(event: Event) {
        if ((pending || settle) && !nav.contains(event.target as Node)) clearPending();
    }

    function scrollToTurn(index: number) {
        const entry = entries[index];
        const root = scrollRoot;
        if (!entry || !root) return;
        clearPending();
        const element = entry.element;
        if (element && element.isConnected) {
            const target = options.withReads(reads => {
                const command = scrollTarget(reads, root, element, motion());
                settleOn(reads, root, entry, element, command.behavior === 'smooth');
                return command;
            });
            root.scrollTo(target);
            setActive(index);
            return;
        }
        if (!entry.key) {
            options.request('content');
            return;
        }
        pending = { entry, tries: 0, timer: undefined };
        relocate();
        setActive(index);
    }

    function setActive(index: number) {
        wantedActive = index;
        if (index === active) return;
        active = index;
        if (!nav.contains(document.activeElement)) focused = entries[active] ?? null;
        if (panel === 'open' && inside) renderRows();
        else reveal(active, panel !== 'open');
    }

    function viewHeight() {
        return geometry?.view ?? 0;
    }

    function reveal(index: number, center: boolean) {
        const view = viewHeight();
        if (index >= 0 && view) {
            const top = index * ROW;
            let target = listTop;
            if (center) target = top - view / 2 + ROW / 2;
            else if (top < listTop + ROW) target = top - ROW;
            else if (top + ROW > listTop + view - ROW) target = top + 2 * ROW - view;
            listTop = clamp(Math.round(target), 0, Math.max(0, entries.length * ROW - view));
        }
        renderRows();
    }

    function renderRows() {
        const n = entries.length;
        const view = viewHeight();
        listTop = clamp(listTop, 0, Math.max(0, n * ROW - view));
        put(list, 'height', px(n * ROW));
        put(list, 'transform', `translateY(${px(-listTop)})`);
        const first = Math.max(0, Math.floor(listTop / ROW) - OVERSCAN);
        const last = Math.min(n - 1, Math.ceil((listTop + view) / ROW) + OVERSCAN);
        const wanted: [Entry, number][] = [];
        for (let index = first; index <= last; index++) wanted.push([entries[index]!, index]);
        const focusIndex = focused ? entries.indexOf(focused) : -1;
        if (focusIndex >= 0 && focusIndex < first) wanted.unshift([focused!, focusIndex]);
        if (focusIndex > last) wanted.push([focused!, focusIndex]);
        const keep = new Set(wanted.map(([entry]) => entry));
        for (const [entry, row] of rows) {
            if (keep.has(entry)) continue;
            rows.delete(entry);
            spare.push(row);
        }
        for (const row of spare) if (row.item.parentNode) row.item.remove();
        const tabStop = focusIndex >= 0 ? focusIndex : active;
        wanted.forEach(([entry, index], position) => {
            let row = rows.get(entry);
            if (!row) {
                row = spare.pop() ?? makeRow();
                rows.set(entry, row);
            }
            if (list.children[position] !== row.item) list.insertBefore(row.item, list.children[position] ?? null);
            sync(row, entry, index, n, tabStop);
        });
    }

    function sync(row: Row, entry: Entry, index: number, total: number, tabStop: number) {
        fill(row, entry);
        put(row.item, 'transform', `translateY(${px(index * ROW)})`);
        mark(row.item, 'aria-posinset', String(index + 1));
        mark(row.item, 'aria-setsize', String(total));
        mark(row.button, 'aria-current', index === active ? 'location' : null);
        const tabIndex = index === tabStop ? 0 : -1;
        if (row.button.tabIndex !== tabIndex) row.button.tabIndex = tabIndex;
        if (row.button.classList.contains('wg-nav-hover') !== (entry === hovered)) row.button.classList.toggle('wg-nav-hover', entry === hovered);
    }

    function setHover(entry: Entry | null) {
        if (entry === hovered) return;
        const previous = hovered && rows.get(hovered);
        hovered = entry;
        previous?.button.classList.remove('wg-nav-hover');
        if (entry) rows.get(entry)?.button.classList.add('wg-nav-hover');
    }

    function clearIntent() {
        clearTimeout(intent);
        intent = undefined;
    }

    function keyboardFocus() {
        const current = document.activeElement;
        return Boolean(current && nav.contains(current) && current.matches(':focus-visible'));
    }

    function setPanel(next: Panel) {
        clearIntent();
        if (next === panel) return;
        panel = next;
        mark(nav, 'data-state', next === 'open' ? 'open' : 'closed');
        if (next === 'open') return;
        setHover(null);
        if (!nav.contains(document.activeElement)) focused = entries[active] ?? null;
        reveal(active, true);
    }

    function focusRow(index: number) {
        const entry = entries[clamp(index, 0, entries.length - 1)];
        if (!entry) return;
        focused = entry;
        refocusing = true;
        reveal(entries.indexOf(entry), false);
        rows.get(entry)?.button.focus({ preventScroll: true });
        refocusing = false;
    }

    nav.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch') return;
        inside = true;
        clearIntent();
        if (panel === 'closed') intent = setTimeout(() => setPanel('open'), OPEN_MS);
    });
    nav.addEventListener('pointerleave', event => {
        if (event.pointerType === 'touch') return;
        inside = false;
        clearIntent();
        setHover(null);
        if (panel === 'dismissed') setPanel('closed');
        else if (panel === 'open' && !keyboardFocus()) intent = setTimeout(() => setPanel('closed'), CLOSE_MS);
    });
    nav.addEventListener('focusin', event => {
        const row = rowOf.get(event.target as Element);
        if (row?.entry) focused = row.entry;
        if (panel === 'closed' && (event.target as Element).matches(':focus-visible')) setPanel('open');
    });
    nav.addEventListener('focusout', event => {
        if (refocusing || nav.contains(event.relatedTarget as Node | null)) return;
        focused = entries[active] ?? null;
        if (panel === 'dismissed' || (panel === 'open' && !inside)) setPanel('closed');
        else renderRows();
    });
    nav.addEventListener('pointerdown', event => {
        if (nav.classList.contains('wg-nav--hosted')) event.stopPropagation();
    });
    list.addEventListener('click', event => {
        const row = rowOf.get((event.target as Element).closest('.wg-nav-tick')!);
        if (!row?.entry) return;
        focused = row.entry;
        scrollToTurn(entries.indexOf(row.entry));
    });
    list.addEventListener('pointermove', event => {
        const row = rowOf.get((event.target as Element).closest('.wg-nav-tick')!);
        setHover(row?.entry ?? null);
    });
    nav.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            if (panel === 'open') {
                event.preventDefault();
                setPanel('dismissed');
            }
            return;
        }
        const current = event.target === older ? -1 : focused ? entries.indexOf(focused) : active;
        const page = Math.max(1, Math.floor(viewHeight() / ROW) - 1);
        const moves: Record<string, number> = { ArrowUp: current - 1, ArrowDown: current + 1, Home: 0, End: entries.length - 1,
            PageUp: current - page, PageDown: current + page };
        if (!Object.hasOwn(moves, event.key)) return;
        event.preventDefault();
        if (panel !== 'open') setPanel('open');
        const next = moves[event.key]!;
        if (next < 0 && !older.hidden) older.focus({ preventScroll: true });
        else focusRow(next);
    });
    viewport.addEventListener('wheel', event => {
        const view = viewHeight();
        if (panel !== 'open' || entries.length * ROW <= view) return;
        event.preventDefault();
        const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? ROW : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? view : 1;
        listTop += event.deltaY * unit;
        renderRows();
    }, { passive: false });
    older.addEventListener('click', () => {
        const root = scrollRoot;
        if (!root) return;
        clearPending();
        const [min] = options.withReads(reads => scrollRange(reads, root));
        root.scrollTo({ top: min, behavior: motion() });
    });

    const onScroll = () => options.request('scroll');

    function setScrollRoot(next: Element | null) {
        if (next === scrollRoot) return;
        if (scrollRoot) {
            scrollRoot.removeEventListener('scroll', onScroll);
            scrollRoot.removeEventListener('scrollend', onScrollEnd);
            for (const type of SCROLL_CANCELS) scrollRoot.removeEventListener(type, cancelRelocation, true);
            for (const type of PAGE_CANCELS) document.removeEventListener(type, cancelRelocation, true);
        }
        scrollRoot = next;
        clearPending();
        forget();
        themeSource = null;
        if (scrollRoot) {
            scrollRoot.addEventListener('scroll', onScroll, { passive: true });
            scrollRoot.addEventListener('scrollend', onScrollEnd, { passive: true });
            for (const type of SCROLL_CANCELS) scrollRoot.addEventListener(type, cancelRelocation, { capture: true, passive: true });
            for (const type of PAGE_CANCELS) document.addEventListener(type, cancelRelocation, { capture: true, passive: true });
        }
    }

    function readTheme(reads: Reads, root: Element): HostTheme {
        if (!themeSource || !themeSource.isConnected || !themeSource.contains(root) ||
            transparent(reads.computed(themeSource, 'background-color'))) {
            themeSource = null;
            for (let element: Element | null = root; element; element = element.parentElement) {
                if (!transparent(reads.computed(element, 'background-color'))) {
                    themeSource = element;
                    break;
                }
            }
        }
        const ink = reads.computed(root, 'color');
        const tone = lightInk(ink) ? 'dark' : 'light';
        const fallback = tone === 'dark' ? 'rgb(32, 33, 36)' : 'rgb(255, 255, 255)';
        return { ink, tone, surface: themeSource ? reads.computed(themeSource, 'background-color') : fallback };
    }

    function origin(reads: Reads): { left: number; top: number } {
        if (nav.hidden || nav.parentNode !== container) {
            if (container === document.documentElement) return { left: 0, top: 0 };
            const box = reads.rect(container);
            return { left: box.left + reads.clientLeft(container), top: box.top + reads.clientTop(container) };
        }
        const rect = reads.rect(nav);
        return { left: rect.left - (parseFloat(nav.style.left) || 0), top: rect.top - (parseFloat(nav.style.top) || 0) };
    }

    function place(bounds: Bounds): Geometry {
        const olderSpace = olderShown ? OLDER_SIZE : 0;
        const available = Math.max(ROW, bounds.bottom - bounds.top - olderSpace);
        const view = Math.min(entries.length * ROW, Math.floor(available / ROW) * ROW);
        const height = view + olderSpace;
        const width = bounds.right - bounds.left;
        return {
            left: bounds.right - RAIL_WIDTH,
            top: bounds.top + Math.max(0, (bounds.bottom - bounds.top - height) / 2),
            height, view,
            panel: Math.max(RAIL_WIDTH, width < PANEL_NARROW ? width - 8 : Math.min(PANEL_MAX, width - 32))
        };
    }

    function paintGeometry(next: Geometry) {
        put(nav, 'left', px(next.left));
        put(nav, 'top', px(next.top));
        put(nav, 'height', px(next.height));
        put(nav, '--wg-nav-panel', px(next.panel));
        put(viewport, 'height', px(next.view));
        mark(viewport, 'data-more', entries.length * ROW > next.view ? '' : null);
    }

    return {
        get visible() {
            return !nav.hidden;
        },
        known(root: Element): number {
            return root === scrollRoot && location.pathname === path ? entries.length : 0;
        },
        read(source: TimelineSource | null, reads: Reads) {
            if (destroyed) return;
            scrolls = [];
            following = false;
            if (!source || source.bounds.right - source.contentRight < RAIL_WIDTH - 1) {
                shown = false;
                return;
            }
            if (location.pathname !== path) {
                path = location.pathname;
                const known = new Set(entries.map(entry => entry.id));
                clearPending();
                forget();
                departing = { ids: new Set(source.turns.flatMap(turn => turn.key && known.has(turn.key) ? [turn.key] : [])),
                    height: reads.scrollHeight(source.scrollRoot) };
            }
            setScrollRoot(source.scrollRoot);
            scrollInset = source.scrollInset;
            lead = source.lead;
            historyPage = source.historyPage;
            const first = entries[0];
            merge(reads, source.scrollRoot, source.turns);
            if (first && entries.indexOf(first) > 0) olderExhausted = false;
            if (entries.length < MIN_TURNS) {
                shown = false;
                return;
            }
            container = source.container ?? document.documentElement;
            theme = readTheme(reads, source.scrollRoot);
            const at = origin(reads);
            shown = true;
            updateActive(reads);
            frame = { left: source.bounds.left - at.left, right: source.bounds.right - at.left,
                top: source.bounds.top - at.top, bottom: source.bounds.bottom - at.top };
            geometry = place(frame);
            following = moving(reads, source.scrollRoot);
            resolvePending(reads);
            realign(reads);
        },
        readScroll(reads: Reads) {
            if (destroyed || !scrollRoot) return;
            settleDeparting(reads, scrollRoot);
            if (!shown) return;
            scrolls = [];
            dropRemoved(reads, scrollRoot, entries.findLast(entry => entry.element));
            if (olderCheck !== undefined) {
                if (atTop(reads, scrollRoot) && entries[0] === olderCheck) olderExhausted = true;
                olderCheck = undefined;
            }
            const before = olderShown;
            updateActive(reads);
            if (before !== olderShown && frame) geometry = place(frame);
            if (realignWanted) realign(reads);
        },
        paint() {
            if (destroyed) return;
            if (!shown) {
                if (!nav.hidden) {
                    setPanel('closed');
                    nav.hidden = true;
                }
                return;
            }
            const hosted = container !== document.documentElement;
            if (nav.parentNode !== container) container.append(nav);
            if (nav.classList.contains('wg-nav--hosted') !== hosted) nav.classList.toggle('wg-nav--hosted', hosted);
            put(nav, '--wg-nav-ink', theme!.ink);
            put(nav, '--wg-nav-surface', theme!.surface);
            mark(nav, 'data-tone', theme!.tone);
            if (nav.hidden) nav.hidden = false;
            if (older.hidden === olderShown) older.hidden = !olderShown;
            paintGeometry(geometry!);
            if (focused && !entries.includes(focused)) {
                // Removing the focused row would fire focusout in the middle of a render, so the current row takes the focus first.
                if (rows.get(focused)?.button === document.activeElement) focusRow(wantedActive);
                else focused = null;
            }
            if (hovered && !entries.includes(hovered)) hovered = null;
            const changed = wantedActive !== active;
            const resized = geometry!.view !== paintedView;
            paintedView = geometry!.view;
            if (changed) setActive(wantedActive);
            else if (resized && panel !== 'open') reveal(active, true);
            else renderRows();
            const root = scrollRoot;
            for (const command of scrolls) root?.scrollTo(command);
            scrolls = [];
            if (following) options.request('effect');
        },
        destroy() {
            destroyed = true;
            clearIntent();
            if (olderTimer !== null) clearTimeout(olderTimer);
            setScrollRoot(null);
            nav.remove();
            rows.clear();
        }
    };
}
