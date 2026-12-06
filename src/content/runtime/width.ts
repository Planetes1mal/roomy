import type { SiteSettings } from '../../shared/codecs.ts';
import { ATTRIBUTES, CLASSES, VARIABLES } from '../../shared/markers.ts';
import { getWidthCssValue } from '../../shared/settings.ts';
import { isPlaced, widthOwners, type ChatSurface, type RailInsets, type SiteAdapter, type Surface,
    type Turn, type WidthSupport } from './adapter.ts';
import type { AttributePlan, Declaration, Retain, StylePlan, Writes } from './ledger.ts';
import { RAIL_WIDTH, type Bounds } from './timeline.ts';
import { isExcluded, outerBubble, type ReadingRules } from './reading.ts';
import { contentWidth, type Reads } from './reads.ts';

export type Held = { readonly element: Element; readonly amount: number };

export type WidthPlan = {
    readonly active: boolean;
    readonly gutterOnly: boolean;
    readonly columnWidth: number;
    readonly owners: AttributePlan;
    readonly styles: StylePlan;
    readonly retain: Retain;
    readonly gutter: StylePlan;
    readonly held: Held | null;
    readonly observe: readonly Element[];
};

export const DEFAULT_INSETS: RailInsets = { topInset: 56, bottomInset: 8, scrollInset: 72 };
const MESSAGE_SAMPLE = 40;
const plain = (value: string): Declaration => ({ value, priority: '' });

export function attachmentNames(element: Element, selector: string): string[] {
    return Array.from(element.querySelectorAll(selector), file => (file.getAttribute('aria-label') || file.getAttribute('title') ||
        file.getAttribute('alt') || file.textContent).trim()).filter(Boolean);
}

export function turnsOf(adapter: SiteAdapter, rules: ReadingRules, surface: ChatSurface): Turn[] {
    if (adapter.turns) return adapter.turns(surface).filter(turn => turn.element);
    if (!rules.userBubble && !surface.turn) return [];
    const bubbles = new Set(surface.turn ? surface.column.querySelectorAll(surface.turn)
        : [...surface.column.querySelectorAll(rules.userBubble!)].map(node => outerBubble(rules, node)));
    const turns: Turn[] = [];
    for (const element of bubbles) {
        if (!element || isExcluded(rules, element)) continue;
        const textNode = adapter.turnText ? element.querySelector(adapter.turnText) : null;
        turns.push({ element, key: adapter.turnKey?.(element) || null, text: (textNode ?? element).textContent,
            attachments: adapter.attachment ? attachmentNames(element, adapter.attachment) : [] });
    }
    return turns;
}

export function railBounds(reads: Reads, surface: ChatSurface & { readonly scroll: Element }, insets: RailInsets): Bounds {
    const rect = reads.rect(surface.scroll);
    const left = rect.left + reads.clientLeft(surface.scroll);
    const footerTop = surface.footer ? reads.rect(surface.footer).top : rect.bottom;
    return {
        left, right: left + reads.clientWidth(surface.scroll),
        top: rect.top + reads.clientTop(surface.scroll) + insets.topInset,
        bottom: Math.min(rect.bottom, footerTop) - insets.bottomInset
    };
}

export function contentRight(reads: Reads, rules: ReadingRules, column: Element): number {
    const roots = rules.messageRoot ? [...column.querySelectorAll(rules.messageRoot)].slice(-MESSAGE_SAMPLE) : [];
    if (roots.length) return Math.max(...roots.map(node => reads.rect(node).right));
    return reads.rect(column).right - (parseFloat(reads.computed(column, 'padding-right')) || 0);
}

function paneOf(surface: Surface): Element | null {
    if (surface.kind !== 'chat' && surface.kind !== 'home') return null;
    return surface.pane ?? surface.column?.parentElement ?? null;
}

function neededGutter(reads: Reads, surface: Surface, settings: SiteSettings): number {
    const pane = paneOf(surface);
    const column = surface.kind === 'chat' || surface.kind === 'home' ? surface.column : null;
    if (!column || !pane) return 0;
    const available = reads.clientWidth(pane);
    const padding = parseFloat(reads.computed(column, 'padding-right')) || 0;
    const setting = settings.chatWidthSetting;
    const requested = setting.unit === 'percent' ? reads.viewportWidth() * setting.value / 100 : setting.value;
    const side = (available - Math.min(requested, available - padding * 2)) / 2;
    return side >= RAIL_WIDTH ? 0 : Math.max(0, Math.ceil(RAIL_WIDTH - padding) + 1);
}

export type WidthInput = {
    readonly surface: Surface;
    readonly settings: SiteSettings;
    readonly siteActive: boolean;
    readonly railWanted: boolean;
    readonly held: Held | null;
    free(reads: Reads): number;
};

function put(plan: Map<HTMLElement, Map<string, Declaration>>, element: Element, property: string, declaration: Declaration) {
    if (!(element instanceof HTMLElement)) return;
    let declarations = plan.get(element);
    if (!declarations) {
        declarations = new Map();
        plan.set(element, declarations);
    }
    declarations.set(property, declaration);
}

function columnSpace(reads: Reads, scroll: Element, column: Element): number {
    const rect = reads.rect(scroll);
    const left = rect.left + reads.clientLeft(scroll);
    const right = left + reads.clientWidth(scroll);
    if (column === scroll) return reads.clientWidth(scroll);
    const box = reads.rect(column);
    const center = (box.left + box.right) / 2;
    return 2 * Math.min(right - center, center - left);
}

function paddingGutter(reads: Reads, surface: ChatSurface, nativeFree: number, held: Held | null) {
    const plan = new Map<HTMLElement, Map<string, Declaration>>();
    const padding = surface.padding!;
    const [first] = padding.targets;
    const sides = padding.sides === 'both' ? ['padding-inline-start', 'padding-inline-end'] : ['padding-inline-end'];
    const holding = first && held?.element === first && reads.applied(first, 'padding-inline-end') !== null ? held.amount : 0;
    const free = nativeFree - holding;
    const amount = free < RAIL_WIDTH - 1 ? Math.ceil(RAIL_WIDTH - free) + 1 : 0;
    if (!amount || !first) return { plan, held: null };
    for (const element of padding.targets) {
        for (const property of sides) {
            const own = reads.applied(element, property) === null ? 0 : holding;
            const native = (parseFloat(reads.computed(element, property)) || 0) - own;
            put(plan, element, property, { value: `${native + amount}px`, priority: padding.priority });
        }
    }
    return { plan, held: { element: first, amount } };
}

function planInline(reads: Reads, input: WidthInput, width: Extract<WidthSupport, { mode: 'inline' }>): WidthPlan {
    const { surface, settings, railWanted } = input;
    const active = input.siteActive && settings.widthEnabled !== false;
    const styles = new Map<HTMLElement, Map<string, Declaration>>();
    const chat = surface.kind === 'chat' ? surface : null;
    if (active) {
        const setting = settings.chatWidthSetting;
        let fit = width.forced !== null ? `${width.forced}px` : getWidthCssValue(setting);
        const requested = width.forced ?? (setting.unit === 'percent' ? reads.viewportWidth() * setting.value / 100 : setting.value);
        if (railWanted && chat?.scroll) {
            const space = columnSpace(reads, chat.scroll, chat.column);
            if ((space - Math.min(requested, space)) / 2 < RAIL_WIDTH) fit = `min(${fit}, ${Math.floor(space) - (RAIL_WIDTH + 1) * 2}px)`;
        }
        put(styles, document.documentElement, VARIABLES.fit, plain(fit));
        for (const [element, declarations] of width.styles) {
            for (const [property, declaration] of declarations) put(styles, element, property, declaration);
        }
    }
    const padded = !active && railWanted && chat?.padding ? paddingGutter(reads, chat, input.free(reads), input.held) : null;
    const scroll = chat?.scroll ?? null;
    return { active, gutterOnly: false, columnWidth: 0, owners: new Map(), styles, retain: 'keep', gutter: padded?.plan ?? new Map(),
        held: padded?.held ?? null, observe: scroll ? [scroll] : [] };
}

export function planWidth(reads: Reads, input: WidthInput): WidthPlan {
    const { surface, settings, railWanted } = input;
    if (isPlaced(surface) && surface.width.mode === 'inline') return planInline(reads, input, surface.width);
    const owners = widthOwners(surface);
    const active = input.siteActive && settings.widthEnabled !== false && owners.length > 0;
    const column = surface.kind === 'chat' || surface.kind === 'home' ? surface.column : null;
    const measure = () => ({
        columnWidth: column ? reads.rect(column).width - parseFloat(reads.computed(column, 'padding-left')) -
            parseFloat(reads.computed(column, 'padding-right')) : 0,
        nativeFree: railWanted ? input.free(reads) : Infinity
    });
    const scroll = surface.kind === 'chat' || surface.kind === 'home' ? surface.scroll : null;
    const { columnWidth, nativeFree } = active || !owners.length ? measure() : reads.native(measure, scroll, 'width');
    const gutterOnly = !active && railWanted && owners.length > 0 && nativeFree < RAIL_WIDTH - 1;
    const reserve = active || gutterOnly;
    const pane = paneOf(surface);
    const host = surface.kind === 'chat' || surface.kind === 'home' ? surface.host : null;
    const observe = [...new Set([reserve ? pane : null, scroll, host].filter((element): element is Element => element !== null))];
    const marks = new Map<Element, ReadonlyMap<string, string>>();
    const styles = new Map<HTMLElement, Map<string, Declaration>>();
    const gutterPlan = new Map<HTMLElement, Map<string, Declaration>>();
    const root = document.documentElement;
    if (reserve) {
        styles.set(root, new Map([[VARIABLES.width, plain(active ? getWidthCssValue(settings.chatWidthSetting) : `${columnWidth}px`)]]));
        const available = pane ? contentWidth(reads, pane) : null;
        for (const owner of owners) {
            marks.set(owner.element, new Map([[ATTRIBUTES.width, owner.strategy]]));
            if (!(owner.element instanceof HTMLElement)) continue;
            const pad = (parseFloat(reads.computed(owner.element, 'padding-left')) || 0) +
                (parseFloat(reads.computed(owner.element, 'padding-right')) || 0);
            const box = reads.computed(owner.element, 'box-sizing') === 'border-box' ? pad : 0;
            const variables = new Map<string, Declaration>([[VARIABLES.pad, plain(`${pad}px`)], [VARIABLES.box, plain(`${box}px`)]]);
            const room = owner.available === undefined ? available : owner.available;
            if (room !== null) variables.set(VARIABLES.available, plain(`${room}px`));
            styles.set(owner.element, variables);
        }
    }
    let gutter = 0;
    if (reserve && railWanted && surface.kind === 'chat') {
        if (surface.fullGutter) gutter = RAIL_WIDTH;
        else gutter = active ? neededGutter(reads, surface, settings) : Math.ceil(RAIL_WIDTH - nativeFree) + 1;
    }
    if (gutter) gutterPlan.set(root, new Map([[VARIABLES.gutter, plain(`${gutter}px`)]]));
    const padded = !reserve && railWanted && surface.kind === 'chat' && surface.padding
        ? paddingGutter(reads, surface, nativeFree, input.held) : null;
    return { active, gutterOnly, columnWidth, owners: marks, styles, retain: 'replace', gutter: padded?.plan ?? gutterPlan,
        held: padded?.held ?? null, observe };
}

export function writeWidth(plan: WidthPlan, writes: Writes) {
    const root = document.documentElement;
    writes.toggleClass(root, CLASSES.widthActive, plan.active);
    writes.toggleClass(root, CLASSES.navGutter, plan.gutterOnly);
    writes.attributes('width', plan.owners);
    if (plan.retain === 'keep' && !plan.active) writes.release('width');
    else writes.styles('width', plan.styles, plan.retain);
    writes.styles('gutter', plan.gutter);
}
