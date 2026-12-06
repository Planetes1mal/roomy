import type { SiteSettings } from '../../shared/codecs.ts';
import { ATTRIBUTES, VARIABLES } from '../../shared/markers.ts';
import type { ReadingProfile, Surface } from './adapter.ts';
import type { Declaration, Writes } from './ledger.ts';
import type { Reads } from './reads.ts';

export const OVERLAY = '[role="dialog"], [role="menu"], dialog';
const BASE_FONT_TARGET = 'p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th, pre code';
const PROSE_LINE = 'p, li, h1, h2, h3, h4, h5, h6, blockquote';
const BASE_FIXED_LINE = 'pre, td, th';
const BLOCK_SPACING = 'p, ul, ol, blockquote, h1, h2, h3, h4, h5, h6, hr';
const BASE_EXCLUDED = 'form, button, textarea, [contenteditable], .katex, svg, canvas, iframe';
const MAX_PATH = 10;

const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(', ');

export type ReadingRules = {
    readonly assistantRoot: string | null;
    readonly userBubble: string | null;
    readonly messageRoot: string | null;
    readonly fontTarget: string;
    readonly fixedLine: string;
    readonly target: string;
    readonly excluded: string;
    readonly fullWidthBoundary: string | null;
    readonly fullWidthActions: string | null;
    readonly exclusion: Exclusion | null;
};

export type Exclusion = (node: Element, hit: Element) => boolean | Element;

export function readingRules(profile: ReadingProfile | undefined, exclusion: Exclusion | null = null): ReadingRules {
    const assistantRoot = profile?.assistantRoot ?? null;
    const userBubble = profile?.userBubble ?? null;
    const roots = join(assistantRoot, userBubble);
    const fontTarget = join(BASE_FONT_TARGET, profile?.fontTarget);
    const fixedLine = join(BASE_FIXED_LINE, profile?.fixedLine);
    return {
        assistantRoot, userBubble, messageRoot: roots ? `:is(${roots})` : null, fontTarget, fixedLine,
        target: join(fontTarget, fixedLine, BLOCK_SPACING),
        excluded: join(OVERLAY, profile?.exclude, BASE_EXCLUDED),
        fullWidthBoundary: profile?.fullWidthBoundary ?? null,
        fullWidthActions: profile?.fullWidthActions ?? null,
        exclusion
    };
}

export function isExcluded(rules: ReadingRules, node: Element): boolean {
    for (let current = node; ;) {
        const hit = current.closest(rules.excluded);
        if (!hit) return false;
        const verdict = rules.exclusion ? rules.exclusion(current, hit) : true;
        if (typeof verdict === 'boolean') return verdict;
        current = verdict;
    }
}

export function outerBubble(rules: ReadingRules, node: Element): Element | null {
    if (!rules.userBubble) return null;
    let bubble = node.closest(rules.userBubble);
    while (bubble?.parentElement?.closest(rules.userBubble)) bubble = bubble.parentElement.closest(rules.userBubble);
    return bubble;
}

export type NodeMarks = { readonly element: HTMLElement; readonly styles: Map<string, Declaration>; readonly attributes: Map<string, string> };

export type ReadingPlan =
    | { readonly kind: 'none' }
    | { readonly kind: 'stop' }
    | {
        readonly kind: 'apply';
        readonly reset: boolean;
        readonly root: { readonly tokens: string | null; readonly full: boolean; readonly variables: ReadonlyMap<string, Declaration> } | null;
        readonly marks: readonly NodeMarks[];
        readonly bubbles: readonly Element[];
    };

export type ReadingInput = {
    readonly settings: SiteSettings;
    readonly siteActive: boolean;
    readonly widthActive: boolean;
    readonly surface: Surface;
};

const plain = (value: string): Declaration => ({ value, priority: '' });

export function tokensFor(settings: SiteSettings): string | null {
    const progress = settings.messageCompactness / 100;
    const tokens: string[] = [];
    if (settings.messageFontSize !== 100) tokens.push('font');
    if (settings.messageSpacingCustom) tokens.push('custom');
    else if (progress > 0) tokens.push('line', 'space');
    else if (settings.messageFontSize !== 100) tokens.push('line');
    return tokens.length ? tokens.join(' ') : null;
}

export function rootVariables(settings: SiteSettings): Map<string, Declaration> {
    const progress = settings.messageCompactness / 100;
    return new Map([
        [VARIABLES.fontScale, plain(String(settings.messageFontSize / 100))],
        [VARIABLES.density, plain(String(progress))],
        [VARIABLES.spaceScale, plain(String(1 - 0.875 * progress))],
        [VARIABLES.manualLine, plain(String(settings.messageLineHeight))],
        [VARIABLES.manualGap, plain(`${settings.messageParagraphSpacing}px`)]
    ]);
}

export function createReading(rules: ReadingRules) {
    let scope: Element | null = null;
    let measured = new WeakSet<Element>();
    let applied: SiteSettings | null = null;
    let tokens: string | null = null;
    let active = false;
    let pending: Element[] = [];

    function collect(scopes: readonly Element[], root: Element) {
        const nodes = new Set<Element>();
        const bubbles = new Set<Element>();
        const add = (node: Element | null) => {
            if (!node || !node.isConnected || !root.contains(node) || isExcluded(rules, node)) return;
            if ((rules.userBubble && node.closest(rules.userBubble)) ||
                (rules.assistantRoot && node.matches(rules.target) && node.closest(rules.assistantRoot))) nodes.add(node);
        };
        const addBubble = (node: Element) => {
            const bubble = outerBubble(rules, node);
            if (!bubble || bubbles.has(bubble)) return;
            bubbles.add(bubble);
            const walker = document.createTreeWalker(bubble, NodeFilter.SHOW_TEXT);
            for (let text = walker.nextNode(); text; text = walker.nextNode()) {
                if (text.textContent?.trim()) add(text.parentElement);
            }
        };
        for (const item of scopes) {
            if (!item.isConnected || !root.contains(item)) continue;
            if (rules.userBubble && item.closest(rules.userBubble)) {
                addBubble(item);
                continue;
            }
            if (rules.userBubble) item.querySelectorAll(rules.userBubble).forEach(addBubble);
            if (!rules.assistantRoot) continue;
            const inside = item.closest(rules.assistantRoot);
            add(item);
            item.querySelectorAll(inside ? rules.target : `${rules.assistantRoot} :is(${rules.target})`).forEach(add);
            if (inside) {
                for (const sibling of [item.previousElementSibling, item.nextElementSibling]) {
                    if (sibling) measured.delete(sibling);
                    add(sibling);
                }
            }
        }
        return { nodes: [...nodes].filter(node => !measured.has(node)), bubbles: [...bubbles] };
    }

    function sample(reads: Reads, nodes: readonly Element[], scroller: Element | null): NodeMarks[] {
        const metrics = reads.native(() => nodes.map(node => ({
            node, display: reads.computed(node, 'display'),
            font: parseFloat(reads.computed(node, 'font-size')), line: parseFloat(reads.computed(node, 'line-height')),
            top: parseFloat(reads.computed(node, 'margin-top')), bottom: parseFloat(reads.computed(node, 'margin-bottom'))
        })), scroller, 'reading');
        const marks: NodeMarks[] = [];
        for (const { node, display, font, line, top, bottom } of metrics) {
            measured.add(node);
            if (!(node instanceof HTMLElement)) continue;
            const styles = new Map<string, Declaration>();
            const attributes = new Map<string, string>();
            const user = !rules.assistantRoot || !node.closest(rules.assistantRoot);
            if ((user || node.matches(rules.fontTarget)) && font > 0) {
                styles.set(VARIABLES.font, plain(`${font}px`));
                attributes.set(ATTRIBUTES.font, '');
            }
            if (line > 0 && (user || node.matches(`${PROSE_LINE}, ${rules.fixedLine}`))) {
                const prose = user || node.matches(PROSE_LINE);
                styles.set(VARIABLES.line, plain(`${line}px`));
                if (prose) styles.set(VARIABLES.lineCut, plain(`${line - Math.min(line, Math.max(font * 1.15, line * 0.82))}px`));
                attributes.set(ATTRIBUTES.line, prose ? 'prose' : 'fixed');
            }
            if (!user && node.matches(BLOCK_SPACING) && display !== 'inline' && display !== 'contents' &&
                Number.isFinite(top) && Number.isFinite(bottom)) {
                styles.set(VARIABLES.marginTop, plain(`${top}px`));
                styles.set(VARIABLES.marginBottom, plain(`${bottom}px`));
                attributes.set(ATTRIBUTES.space, node.previousElementSibling ? 'after' : 'first');
            }
            if (styles.size || attributes.size) marks.push({ element: node, styles, attributes });
        }
        return marks;
    }

    return {
        get scope() {
            return scope;
        },
        hasMessages(): boolean {
            return Boolean(scope && rules.messageRoot && scope.querySelector(rules.messageRoot));
        },
        intake(records: readonly MutationRecord[]): boolean {
            if (!scope || !active) return false;
            let changed = false;
            for (const record of records) {
                if (record.type !== 'childList' || !scope.contains(record.target)) continue;
                for (const node of record.addedNodes) {
                    if (node instanceof Element) pending.push(node);
                    else if (node.nodeType === Node.TEXT_NODE && node.parentElement) pending.push(node.parentElement);
                }
                if (record.removedNodes.length && record.target instanceof Element) {
                    for (const child of record.target.children) measured.delete(child);
                    pending.push(record.target);
                }
                changed = true;
            }
            return changed;
        },
        read(input: ReadingInput, reads: Reads): ReadingPlan {
            if (!rules.messageRoot) return { kind: 'none' };
            if (!input.siteActive) {
                pending = [];
                if (!active && !scope) return { kind: 'none' };
                return { kind: 'stop' };
            }
            const { settings, surface } = input;
            const next = surface.kind === 'chat' ? surface.root : null;
            const reset = next !== scope || !active;
            const apply = reset || settings !== applied;
            const scopes: Element[] = reset ? [] : pending;
            pending = [];
            if (reset) measured = new WeakSet();
            if (next && (reset || (apply && tokens === null))) scopes.push(next);
            scope = next;
            active = true;
            applied = settings;
            const sampling = settings.messageFontSize !== 100 || settings.messageCompactness !== 0 || settings.messageSpacingCustom;
            const fullWidth = settings.userFullWidth && input.widthActive;
            let marks: NodeMarks[] = [];
            let bubbles: Element[] = [];
            if (scope && scopes.length && (sampling || fullWidth)) {
                const found = collect(scopes, scope);
                if (fullWidth) bubbles = found.bubbles;
                if (sampling && found.nodes.length) {
                    marks = sample(reads, found.nodes, surface.kind === 'chat' ? surface.scroll ?? document.scrollingElement : null);
                }
            }
            if (apply) tokens = tokensFor(settings);
            return {
                kind: 'apply', reset, marks, bubbles,
                root: apply ? { tokens, full: settings.userFullWidth, variables: rootVariables(settings) } : null
            };
        },
        write(plan: ReadingPlan, writes: Writes) {
            if (plan.kind === 'stop') {
                scope = null;
                active = false;
                applied = null;
                tokens = null;
                measured = new WeakSet();
            }
            writeReading(plan, writes);
        }
    };
}

export function writeReading(plan: ReadingPlan, writes: Writes) {
    const root = document.documentElement;
    if (plan.kind === 'none') return;
    if (plan.kind === 'stop') {
        writes.attribute(root, ATTRIBUTES.reading, null);
        writes.attribute(root, ATTRIBUTES.full, null);
        writes.release('readingRoot');
        writes.release('reading');
        return;
    }
    if (plan.reset) writes.release('reading');
    if (plan.marks.length) {
        writes.styles('reading', new Map(plan.marks.filter(mark => mark.styles.size).map(mark => [mark.element, mark.styles])), 'keep');
        writes.attributes('reading', new Map(plan.marks.map(mark => [mark.element, mark.attributes])), 'keep');
    }
    if (plan.root) {
        writes.styles('readingRoot', new Map([[root, plan.root.variables]]));
        writes.attribute(root, ATTRIBUTES.reading, plan.root.tokens);
        writes.attribute(root, ATTRIBUTES.full, plan.root.full ? '' : null);
    }
}

export function fullPaths(reads: Reads, rules: ReadingRules, column: Element, columnWidth: number,
    bubbles: Iterable<Element>, fresh: boolean): Map<Element, ReadonlyMap<string, string>> {
    const paths = new Map<Element, ReadonlyMap<string, string>>();
    if (!(columnWidth > 0)) return paths;
    const seen = new Set<Element>();
    for (const node of bubbles) {
        const bubble = outerBubble(rules, node);
        if (!bubble || seen.has(bubble) || (!fresh && bubble.hasAttribute(ATTRIBUTES.fullPath)) || isExcluded(rules, bubble)) continue;
        seen.add(bubble);
        const boundary = (rules.fullWidthBoundary && bubble.closest(rules.fullWidthBoundary)) || column;
        const path: Element[] = [];
        let reached = false;
        for (let element: Element | null = bubble; element && path.length < MAX_PATH; element = element.parentElement) {
            if (element === boundary) {
                reached = true;
                break;
            }
            if (reads.computed(element, 'display') === 'contents') continue;
            if (reads.rect(element).width >= columnWidth - 1) {
                reached = true;
                break;
            }
            path.push(element);
        }
        if (!reached) continue;
        for (const element of path) {
            const label = element === bubble ? 'bubble' : rules.fullWidthActions && element.matches(rules.fullWidthActions) ? 'actions' : '';
            paths.set(element, new Map([[ATTRIBUTES.fullPath, label]]));
        }
    }
    return paths;
}
