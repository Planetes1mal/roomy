import { getContentMessagePatch, getSiteKeys, getStorageChangePatch, getSiteStorageKeys, getSiteWidthStoragePayload, normalizeSiteSettings,
    normalizeSiteWidthSettings, type SiteSettings } from '../../shared/codecs.ts';
import { ATTRIBUTES, CLASSES, LEGACY, type LegacyMarkers } from '../../shared/markers.ts';
import { LAYOUT_PORT, PROTOCOL_VERSION } from '../../shared/protocol.ts';
import { CORE_LOADED_FLAG, CORE_TAKEOVER_EVENT, LEGACY_TAKEOVER_EVENTS, get as siteById, hasCapability } from '../../shared/sites.ts';
import { isPlaced, widthOwners, widthSupported, type ChatSurface, type LayoutStatus, type SiteAdapter, type SiteContext, type Surface,
    type Turn } from './adapter.ts';
import type { AttributePlan, Writes } from './ledger.ts';
import { createTimeline, MIN_TURNS, type Timeline } from './timeline.ts';
import { createReading, fullPaths, readingRules, type ReadingPlan } from './reading.ts';
import type { Reads } from './reads.ts';
import { createScheduler, type Batch, type FrameReason, type Intake, type Scheduler } from './scheduler.ts';
import { contentRight, DEFAULT_INSETS, planWidth, railBounds, turnsOf, writeWidth, type Held, type WidthPlan } from './width.ts';

export const LOADED_FLAG = CORE_LOADED_FLAG;
export const TAKEOVER_EVENT = CORE_TAKEOVER_EVENT;
const LIGHT: ReadonlySet<FrameReason> = new Set(['content', 'scroll', 'effect']);

type FramePlan = {
    readonly sweep: boolean;
    readonly drift: boolean;
    readonly site: { readonly applies: boolean; readonly active: boolean } | null;
    readonly width: WidthPlan | null;
    readonly reading: ReadingPlan;
    readonly paths: AttributePlan;
    readonly effects: readonly unknown[];
};
type RailPlan = { readonly kind: 'none' | 'destroy' | 'paint' };

export type RuntimeHandle = {
    readonly retired: boolean;
    readonly surface: Surface;
    readonly navigation: { turns(): Turn[]; contentRight(): number };
};

type Stored = Record<string, unknown>;

function contextValid(): boolean {
    try {
        return Boolean(chrome.runtime?.id);
    } catch {
        return false;
    }
}


export function boot(adapter: SiteAdapter): RuntimeHandle | null {
    const flags = window as unknown as Record<string, unknown>;
    if (flags[LOADED_FLAG]) return null;
    flags[LOADED_FLAG] = true;
    const site = siteById(adapter.id);
    const STORAGE_KEYS = getSiteStorageKeys(adapter.id);
    const KEYS = getSiteKeys(adapter.id);
    const exclusion = adapter.isExcluded;
    const rules = readingRules(adapter.reading, exclusion ? (node, hit) => exclusion(node, hit, surface) : null);
    const insetsOf = (value: ChatSurface) => value.insets ?? adapter.rail ?? DEFAULT_INSETS;
    const reading = adapter.engine?.() ?? createReading(rules);
    const legacy: LegacyMarkers = (LEGACY as Record<string, LegacyMarkers>)[adapter.id] ?? LEGACY.core;
    const listeners = new AbortController();
    const layoutPorts = new Map<chrome.runtime.Port, string>();
    const sweepPending = document.readyState !== 'loading';
    let swept = false;
    let stored: Stored = {};
    let pendingChanges: Stored = {};
    let loaded = false;
    let readToken = 0;
    let settings: SiteSettings = normalizeSiteSettings({}, adapter.id);
    let surface: Surface = { kind: 'unknown' };
    let discovered = false;
    let siteActive = false;
    let width: WidthPlan | null = null;
    let held: Held | null = null;
    let rail: Timeline | null = null;
    let railTurns: readonly Turn[] = [];
    let railReady = false;
    let retired = false;
    let started = false;

    const ctx: SiteContext = {
        get settings() {
            return settings;
        },
        get surface() {
            return surface;
        },
        get siteActive() {
            return siteActive;
        },
        get widthActive() {
            return width?.active ?? false;
        },
        get retired() {
            return retired;
        },
        request: reason => scheduler.request(reason),
        flush: reason => scheduler.flush(reason),
        afterPaint: callback => scheduler.afterPaint(callback)
    };

    const chatScroll = (value: Surface): value is ChatSurface & { readonly scroll: Element } =>
        value.kind === 'chat' && value.scroll !== null;
    const railWanted = () => siteActive && settings.navigationEnabled === true && chatScroll(surface) && surface.timeline;

    const enoughTurns = () => railTurns.length >= MIN_TURNS ||
        (railWanted() && chatScroll(surface) && (rail?.known(surface.scroll) ?? 0) >= MIN_TURNS);

    function discover(reads: Reads) {
        surface = adapter.discover(reads, ctx);
        discovered = true;
        if (loaded) {
            const applies = !site?.modeUrl || isPlaced(surface);
            siteActive = applies && settings.siteEnabled;
            return { applies, active: siteActive };
        }
        return null;
    }

    function free(reads: Reads): number {
        if (!chatScroll(surface)) return Infinity;
        return railBounds(reads, surface, insetsOf(surface)).right - contentRight(reads, rules, surface.column);
    }

    const first = {
        read(batch: Batch, reads: Reads): FramePlan {
            if (!contextValid()) {
                queueMicrotask(retire);
                return { sweep: false, drift: false, site: null, width: null, reading: { kind: 'none' }, paths: new Map(), effects: [] };
            }
            const light = discovered && [...batch.reasons].every(reason => LIGHT.has(reason));
            const siteState = light ? null : discover(reads);
            let nextWidth: WidthPlan | null = null;
            const wasReady = railReady;
            if (!light || batch.reasons.has('content')) {
                railTurns = railWanted() && chatScroll(surface) ? turnsOf(adapter, rules, surface) : [];
            }
            railReady = enoughTurns();
            if (!light || railReady !== wasReady) {
                nextWidth = planWidth(reads, { surface, settings, siteActive, railWanted: railReady, held, free });
                width = nextWidth;
            }
            const readingPlan = loaded ? reading.read({ settings, siteActive, widthActive: width?.active ?? false, surface }, reads)
                : { kind: 'none' as const };
            const fresh = (readingPlan.kind === 'apply' && readingPlan.reset) || (sweepPending && !swept);
            const bubbles = new Set<Element>(readingPlan.kind === 'apply' ? readingPlan.bubbles : []);
            const column = isPlaced(surface) ? surface.column : null;
            if (!light && width?.active && settings.userFullWidth && column && rules.userBubble) {
                for (const bubble of column.querySelectorAll(rules.userBubble)) bubbles.add(bubble);
            }
            const columnWidth = width?.columnWidth ?? 0;
            const measurePaths = () => fullPaths(reads, rules, column!, columnWidth, bubbles, fresh);
            const paths = !column || !bubbles.size ? new Map()
                : fresh ? reads.native(measurePaths, chatScroll(surface) ? surface.scroll : null, 'reading') : measurePaths();
            const effects = loaded ? (adapter.effects ?? []).map(effect => effect.read(ctx, reads)) : [];
            return { sweep: loaded && sweepPending && !swept, drift: batch.reasons.has('drift'), site: siteState, width: nextWidth,
                reading: readingPlan, paths, effects };
        },
        write(plan: FramePlan, writes: Writes) {
            const root = document.documentElement;
            if (plan.sweep) {
                swept = true;
                writes.sweep(legacy);
            }
            if (plan.site) {
                if (plan.site.applies) writes.attribute(root, ATTRIBUTES.site, adapter.id);
                else if (root.getAttribute(ATTRIBUTES.site) === adapter.id) writes.attribute(root, ATTRIBUTES.site, null);
                writes.toggleClass(root, CLASSES.siteActive, plan.site.active);
                writes.attribute(root, ATTRIBUTES.codeWrap, plan.site.active && settings.codeWrap ? '' : null);
            }
            if (plan.width) {
                writeWidth(plan.width, writes);
                held = plan.width.held;
                scheduler.observeSize(plan.width.observe);
            }
            reading.write(plan.reading, writes);
            if (plan.drift) for (const group of ['readingRoot', 'reading']) writes.refresh(group);
            if (plan.paths.size) writes.attributes('reading', plan.paths, 'keep');
            (adapter.effects ?? []).forEach((effect, index) => {
                if (index < plan.effects.length) effect.write(plan.effects[index], writes, ctx);
            });
            if (plan.site && layoutPorts.size) publishLayout();
        }
    };

    const second = {
        read(batch: Batch, reads: Reads): { rail: RailPlan; effects: readonly unknown[] } {
            const effects = loaded ? (adapter.effects ?? []).map(effect => effect.settle?.read(ctx, reads) ?? null) : [];
            if (!railWanted() || !chatScroll(surface)) return { rail: { kind: rail ? 'destroy' : 'none' }, effects };
            if (rail && [...batch.reasons].every(reason => reason === 'scroll')) {
                rail.readScroll(reads);
                return { rail: { kind: 'paint' }, effects };
            }
            rail ??= createTimeline({
                request: reason => scheduler.request(reason),
                withReads: read => scheduler.withReads(read),
                jump: adapter.jump ?? 'smooth'
            });
            const insets = insetsOf(surface);
            rail.read({ turns: railTurns, scrollRoot: surface.scroll, bounds: railBounds(reads, surface, insets),
                scrollInset: insets.scrollInset, container: surface.container, contentRight: contentRight(reads, rules, surface.column),
                lead: surface.lead, historyPage: surface.historyPage },
            reads);
            // The width was planned from the rows known before this read.
            if (enoughTurns() !== railReady) scheduler.request('content');
            return { rail: { kind: 'paint' }, effects };
        },
        write(plan: { rail: RailPlan; effects: readonly unknown[] }, writes: Writes) {
            if (plan.rail.kind === 'destroy') {
                rail?.destroy();
                rail = null;
            } else if (plan.rail.kind === 'paint') {
                rail?.paint();
            }
            (adapter.effects ?? []).forEach((effect, index) => {
                if (effect.settle && index < plan.effects.length) effect.settle.write(plan.effects[index], writes, ctx);
            });
        }
    };

    const markers = adapter.watch.markers;
    const classes = adapter.watch.classes;
    const tokens = (value: string | null) => new Set((value ?? '').split(/\s+/).filter(Boolean));
    const classTouches = (record: MutationRecord) => {
        const before = tokens(record.oldValue);
        const after = tokens((record.target as Element).getAttribute('class'));
        return classes!.some(name => before.has(name) !== after.has(name));
    };
    const hasMarker = (node: Node) => node instanceof Element && Boolean(markers) &&
        (node.matches(markers) || node.querySelector(markers) !== null);
    const touchesMarker = (record: MutationRecord) => record.type === 'attributes'
        ? (classes && record.attributeName === 'class' ? classTouches(record) : hasMarker(record.target))
        : [...record.addedNodes].some(hasMarker) || [...record.removedNodes].some(hasMarker);
    const sealed = (record: MutationRecord) => surface.kind === 'chat' && surface.sealed && record.target !== surface.root &&
        surface.root.contains(record.target);
    const own = (record: MutationRecord) => {
        const target = record.target instanceof Element ? record.target : record.target.parentElement;
        return Boolean(target?.closest(`[${ATTRIBUTES.own}]`));
    };
    const couldChangeSurface = (record: MutationRecord) => {
        if (record.type === 'childList' && !record.removedNodes.length && surface.kind === 'chat' &&
            widthOwners(surface).length && record.target !== surface.root && surface.root.contains(record.target)) return false;
        return touchesMarker(record);
    };
    const intake: Intake = records => {
        if (!loaded) return { reason: null, flush: false };
        const relevant = records.filter(record => !own(record));
        const root = surface.kind === 'chat' ? surface.root : null;
        const content = reading.intake(relevant) ||
            (railWanted() && root !== null && relevant.some(record => record.type === 'childList' && root.contains(record.target)));
        const changed = relevant.some(record => !sealed(record) &&
            ((record.type === 'attributes' && record.attributeName !== 'class') || touchesMarker(record)));
        if (changed) {
            const now = adapter.watch.timing === 'beforePaint' && relevant.some(couldChangeSurface);
            return { reason: 'mutation', flush: now };
        }
        return { reason: content ? 'content' : null, flush: false };
    };

    const scheduler: Scheduler = createScheduler(first, second, intake);

    function retire() {
        if (retired) return;
        retired = true;
        listeners.abort();
        if (contextValid()) {
            chrome.runtime.onConnect?.removeListener(watchLayout);
            for (const port of layoutPorts.keys()) port.disconnect();
        }
        layoutPorts.clear();
        scheduler.retire(writes => {
            for (const effect of adapter.effects ?? []) effect.retire?.(writes);
            if (held) writes.release('gutter');
        });
        rail?.destroy();
        rail = null;
    }

    function applySettings() {
        if (!loaded || retired) return;
        settings = normalizeSiteSettings(stored, adapter.id);
        scheduler.flush('settings');
    }

    function readSettings() {
        if (!contextValid()) return;
        const token = ++readToken;
        chrome.storage.sync.get(STORAGE_KEYS, result => {
            if (!contextValid() || chrome.runtime.lastError || token !== readToken || retired) return;
            stored = { ...result, ...pendingChanges };
            pendingChanges = {};
            loaded = true;
            applySettings();
        });
    }

    function widthState() {
        const widthEnabled = settings.widthEnabled !== false;
        const pauseReason = !settings.siteEnabled ? 'site' : !widthEnabled ? 'width' : null;
        const nativeOnly = surface.kind === 'notApplicable' || (isPlaced(surface) && surface.width.mode === 'native');
        const supported = widthSupported(surface);
        const state = !loaded ? 'loading' : pauseReason === 'site' ? 'sitePaused' : pauseReason === 'width' ? 'paused'
            : supported ? 'active' : document.readyState === 'loading' ? 'loading' : nativeOnly ? 'notApplicable' : 'unsupported';
        return { widthEnabled, pauseReason, nativeOnly, supported, state } as const;
    }

    function status(layout = widthState()) {
        const { widthEnabled, pauseReason, nativeOnly, supported, state } = layout;
        const chatSurface = surface.kind === 'chat';
        const messages = reading.hasMessages();
        const supportsReading = hasCapability(adapter.id, 'reading');
        const conversation = Boolean(supportsReading && surface.kind === 'chat' && !messages && surface.root.textContent.trim());
        const readingStatus = !loaded ? 'loading' : !settings.siteEnabled ? 'paused'
            : !supportsReading || !chatSurface ? 'notApplicable' : messages ? 'active' : conversation ? 'unsupported' : 'idle';
        const paused = !settings.siteEnabled ? 'paused' : null;
        const turns = surface.kind === 'chat' && settings.navigationEnabled ? turnsOf(adapter, rules, surface).length : 0;
        const widthActive = width?.active ?? false;
        const full: LayoutStatus = {
            site: adapter.id, protocolVersion: PROTOCOL_VERSION,
            siteEnabled: settings.siteEnabled, widthEnabled, enabled: widthEnabled, supported, status: state, pauseReason,
            surface: { kind: isPlaced(surface) ? surface.label ?? surface.kind : surface.kind },
            width: { active: widthActive },
            reading: { active: siteActive && messages, status: readingStatus },
            capabilities: {
                width: paused || (!widthEnabled ? 'off' : supported ? 'active' : nativeOnly ? 'notApplicable' : 'unsupported'),
                reading: readingStatus,
                fullWidth: paused || (!settings.userFullWidth ? 'off' : !widthActive ? 'idle'
                    : document.querySelector(`[${ATTRIBUTES.fullPath}]`) ? 'active' : 'idle'),
                navigation: settings.navigationEnabled === undefined ? 'notApplicable' : paused || (!settings.navigationEnabled ? 'off'
                    : !chatSurface ? 'notApplicable' : rail?.visible ? 'active' : 'idle')
            },
            navigation: { turns, visible: Boolean(rail?.visible) }
        };
        return adapter.status ? adapter.status(full, ctx) : full;
    }

    function publishLayout() {
        const layout = widthState();
        for (const [port, previous] of layoutPorts) {
            if (layout.state === previous) continue;
            layoutPorts.set(port, layout.state);
            port.postMessage(status(layout));
        }
    }

    function watchLayout(port: chrome.runtime.Port) {
        if (port.name !== LAYOUT_PORT || retired) return;
        layoutPorts.set(port, '');
        port.onDisconnect.addListener(() => layoutPorts.delete(port));
        publishLayout();
    }

    function onStorage(changes: Record<string, chrome.storage.StorageChange>, area: string) {
        if (area !== 'sync' || !contextValid() || retired) return;
        const values: Stored = {};
        for (const key of STORAGE_KEYS) if (Object.hasOwn(changes, key)) values[key] = changes[key]?.newValue;
        if (!Object.keys(values).length) return;
        Object.assign(values, getStorageChangePatch(adapter.id, values, changes));
        ++readToken;
        if (!loaded) {
            Object.assign(pendingChanges, values);
            readSettings();
            return;
        }
        Object.assign(stored, values);
        applySettings();
    }

    function onMessage(request: unknown, _sender: chrome.runtime.MessageSender, sendResponse: (reply: unknown) => void) {
        if (!contextValid() || retired || !request || typeof request !== 'object') return;
        const message = request as { action?: unknown; enabled?: unknown; ranges?: unknown; setting?: unknown; values?: unknown };
        const patch = getContentMessagePatch(adapter.id, message);
        if (message.action === 'getLayoutStatus') {
            scheduler.flush('status');
            sendResponse(status());
        } else if (patch) {
            if (loaded) {
                Object.assign(stored, patch);
                applySettings();
            } else {
                Object.assign(pendingChanges, patch);
            }
            sendResponse({ success: true });
        } else if (message.action === 'previewSettings') {
            if (message.values && typeof message.values === 'object') {
                onStorage(Object.fromEntries(Object.entries(message.values).map(([key, newValue]) => [key, { newValue }])), 'sync');
            }
            sendResponse({ success: true });
        } else if (message.action === 'updateSiteEnabled' || message.action === 'updateReadingSettings' || message.action === 'refreshSettings') {
            if (loaded) readSettings();
            sendResponse({ success: true, protocolVersion: PROTOCOL_VERSION });
        } else if (message.action === 'updateWidthEnabled' || message.action === 'updateWidthSetting') {
            if (loaded) {
                const next: Stored = { ...normalizeSiteWidthSettings(stored, adapter.id) };
                if (typeof message.enabled === 'boolean') next.widthEnabled = message.enabled;
                if (message.action === 'updateWidthSetting') {
                    Object.assign(next, message.ranges && typeof message.ranges === 'object' ? message.ranges : {}, { chatWidthSetting: message.setting });
                }
                if (KEYS.width) stored[KEYS.width] = next;
                else Object.assign(stored, getSiteWidthStoragePayload(next, adapter.id));
                applySettings();
            }
            sendResponse({ success: true });
        }
    }

    function start() {
        if (started || retired) return;
        started = true;
        scheduler.observe(adapter.watch.timing === 'beforePaint' ? document : document.documentElement, adapter.watch.attributes ?? []);
        const options = { signal: listeners.signal };
        const navigation = (window as { navigation?: EventTarget }).navigation;
        navigation?.addEventListener('navigatesuccess', () => scheduler.request('navigation'), options);
        addEventListener('popstate', () => scheduler.request('navigation'), options);
        addEventListener('hashchange', () => scheduler.request('navigation'), options);
        addEventListener('resize', () => scheduler.request('resize'), options);
        for (const event of adapter.watch.events ?? []) {
            document.addEventListener(event.type, ({ target }) => {
                if (event.target && !(target instanceof Element && target.matches(event.target))) return;
                if (event.delay) setTimeout(() => scheduler.request(event.reason), event.delay);
                else scheduler.request(event.reason);
            }, { ...options, capture: true });
        }
        if (loaded) scheduler.flush('navigation');
    }

    for (const event of [...LEGACY_TAKEOVER_EVENTS, TAKEOVER_EVENT]) document.dispatchEvent(new Event(event));
    document.addEventListener(TAKEOVER_EVENT, retire, { signal: listeners.signal });
    const handle: RuntimeHandle = {
        get retired() {
            return retired;
        },
        get surface() {
            return surface;
        },
        navigation: {
            turns: () => surface.kind === 'chat' ? turnsOf(adapter, rules, surface) : [],
            contentRight: () => {
                const column = isPlaced(surface) ? surface.column : null;
                return column ? scheduler.withReads(reads => contentRight(reads, rules, column)) : 0;
            }
        }
    };
    if (!contextValid()) return handle;

    chrome.storage.onChanged.addListener(onStorage);
    chrome.runtime.onMessage.addListener(onMessage);
    chrome.runtime.onConnect?.addListener(watchLayout);
    if (document.readyState === 'loading') {
        if (adapter.watch.timing === 'beforePaint') start();
        document.addEventListener('DOMContentLoaded', () => {
            if (adapter.watch.timing === 'beforePaint') scheduler.request('navigation');
            else start();
        }, { once: true, signal: listeners.signal });
    } else {
        start();
    }
    readSettings();
    return handle;
}
