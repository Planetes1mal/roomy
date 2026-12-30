import { ATTRIBUTES, VARIABLES, GEMINI_READING as MARK } from '../../shared/markers.ts';
import { chat, home, NOT_APPLICABLE, owners, UNKNOWN, type Effect, type ReadingEngine, type SiteAdapter, type Turn,
    type WidthSupport } from '../runtime/adapter.ts';
import { plain, put, type Declaration, type MutablePlan, type StylePlan } from '../runtime/ledger.ts';
import { lineCut, rootVariables, textMetrics, tokensFor, writeReading, type NodeMarks } from '../runtime/reading.ts';
import { findVisible, type Reads } from '../runtime/reads.ts';

const COLUMN = '.conversation-container, conversation-container';
const TURNS = `${COLUMN}, share-turn-viewer`;
const INPUT_AREAS = '.input-area-container, input-area-v2';
const COMPOSER = `input-container :is(${INPUT_AREAS})`;

export const selectors = {
    split: '[data-chat-container]',
    scrollport: '[data-chat-scrollport]',
    transcript: 'article > div:has([data-test-id="user-query"], [data-test-id="model-response"])',
    dock: '[data-chat-composer-dock]',
    composer: ':scope > div:has(form [data-test-id="prompt-input"])',
    scroller: 'chat-window infinite-scroller.chat-history',
    column: COLUMN,
    chatWindow: 'chat-window',
    input: 'input-container',
    layout: `${TURNS}, ${COMPOSER}`,
    shell: 'chat-window, input-container, share-viewer',
    userQuery: 'user-query, [data-test-id="user-query"]',
    queryLine: '.query-text-line, [data-testid="user-prompt-content"]',
    editor: 'textarea',
    dropScope: '.input-area-container, input-container, .chat-container',
    dropZone: '[class*="drop"], [class*="drag"], [class*="upload"], [class*="zone"], ' +
        '.xap-drag-in-progress :is([class*="drop" i], [class*="drag" i], [class*="upload" i], [class*="zone" i])',
    image: 'single-image',
    imageButton: '.image-button img',
    captionRow: '.hero-caption-row',
    loadedImage: 'single-image img',
    readingRoot: [
        '[data-chat-scrollport] :is([data-model-response-turn-id], [data-testid="user-prompt-content"]),',
        ':is(model-response, .model-response, response-container, .response-container, .presented-response-container,',
        '[data-message-author-role="assistant"], [data-message-author-role="model"])',
        ':is(.markdown, .markdown-main-panel, message-content),',
        ':is(user-query, user-query-content, [data-message-author-role="user"], [aria-label="User message"])',
        ':is(.query-text, .query-text-line, .gds-body-l)'
    ].join(' '),
    readingText: 'p, h1, h2, h3, h4, h5, h6, blockquote, ul, ol, li, td, th, pre, code, .code-container, ' +
        '.formatted-code-block-internal-container, ' +
        '[data-model-response-turn-id] :is(p, h1, h2, h3, h4, h5, h6, li > div) > span:not([aria-hidden="true"])',
    readingFixed: 'pre, td, th, code-block, .code-block, .code-container, .formatted-code-block-internal-container',
    readingExcluded: '.cdk-overlay-container, .cdk-overlay-pane, .mat-menu-panel, [role="dialog"], [role="menu"], dialog',
    codeBox: '.code-container, .formatted-code-block-internal-container',
    noSpacing: 'li, td, th, code, .code-container, .formatted-code-block-internal-container',
    markers: `${TURNS}, ${INPUT_AREAS}, user-query, input-container, upload-card, .upload-card, file-drop-area, ` +
        '.file-drop-area, single-image, [data-chat-container], [data-chat-scrollport], [data-chat-composer-dock], ' +
        '[data-test-id="prompt-input"], [data-test-id="user-query"], [data-test-id="model-response"]'
};

const HISTORY_PAGE = 10;
const FIT = `var(${VARIABLES.fit})`;
const CENTERED = [['max-width', FIT], ['margin-left', 'auto'], ['margin-right', 'auto']] as const;
const FULL = [['max-width', '100%']] as const;
const TABLE: readonly (readonly [selector: string, declarations: readonly (readonly [string, string])[]])[] = [
    [COLUMN, [['max-width', FIT]]],
    ['.conversation-container user-query, conversation-container user-query', FULL],
    [COMPOSER, CENTERED],
    ['.chat-container', [['max-width', '100%'], ['margin-left', 'auto'], ['margin-right', 'auto']]],
    ['.chat-container.xap-drag-in-progress > *', FULL],
    ['input-container upload-card', FULL],
    ['input-container .upload-card', FULL],
    ['input-container file-drop-area', FULL],
    ['input-container .file-drop-area', FULL],
    ['hallucination-disclaimer', [['display', 'none']]]
];

const important = (value: string): Declaration => ({ value, priority: 'important' });

function dropZones(reads: Reads, plan: MutablePlan) {
    for (const element of document.querySelectorAll(selectors.dropZone)) {
        if (!element.closest(selectors.dropScope)) continue;
        const position = reads.computed(element, 'position');
        if (reads.computed(element, 'display') !== 'none' && reads.computed(element, 'visibility') !== 'hidden' &&
            (parseInt(reads.computed(element, 'width')) > 100 || position === 'fixed' || position === 'absolute')) {
            put(plan, element, 'max-width', important('100%'));
        }
    }
}

function inlineWidth(reads: Reads, resolve: boolean): WidthSupport {
    const styles: MutablePlan = new Map();
    if (resolve) {
        for (const [selector, declarations] of TABLE) {
            for (const element of document.querySelectorAll(selector)) {
                for (const [property, value] of declarations) put(styles, element, property, important(value));
            }
        }
        dropZones(reads, styles);
    }
    return { mode: 'inline', styles };
}

const previews = new WeakMap<Element, string>();

function turns(scroller: Element): Turn[] {
    return [...scroller.querySelectorAll(selectors.userQuery)]
        .filter(query => !query.parentElement?.closest(selectors.userQuery))
        .map(element => {
            const lines = [...element.querySelectorAll(selectors.queryLine)];
            const editor = element.querySelector(selectors.editor);
            const text = lines.length ? lines.map(line => line.textContent).join('\n')
                : editor instanceof HTMLTextAreaElement ? (previews.get(element) ?? editor.value) : '';
            if (lines.length) previews.set(element, text);
            return { element, text, key: null };
        });
}

function createReading(): ReadingEngine {
    let active = false;
    let prepared = false;
    let ready = document.readyState !== 'loading';
    let applied: unknown = null;
    let measured = new WeakSet<Element>();
    let pending: Element[] = [];

    if (!ready) document.addEventListener('DOMContentLoaded', () => { ready = true; }, { once: true });

    function collect(scopes: readonly Element[]): Element[] {
        const candidates = new Set<Element>();
        const target = `${selectors.readingRoot}, ${selectors.readingText}`;
        const add = (node: Element | null) => {
            if (node && node.isConnected && node.closest(selectors.readingRoot) && !node.closest(selectors.readingExcluded)) {
                candidates.add(node);
            }
        };
        for (const scope of scopes) {
            if (scope.matches(target)) add(scope);
            scope.querySelectorAll(target).forEach(add);
            if (scope.matches(selectors.readingText) || scope.localName === 'div') {
                for (const sibling of [scope.previousElementSibling, scope.nextElementSibling]) {
                    if (sibling) measured.delete(sibling);
                    add(sibling);
                }
            }
        }
        for (const node of [...candidates]) if (!node.matches(selectors.codeBox)) add(node.parentElement);
        return [...candidates].filter(node => !measured.has(node));
    }

    function sample(reads: Reads, nodes: readonly Element[], scroller: Element | null): NodeMarks[] {
        const marks: NodeMarks[] = [];
        for (const { node, font, line, top, bottom, gap, display } of textMetrics(reads, nodes, scroller)) {
            measured.add(node);
            if (!(node instanceof HTMLElement)) continue;
            const styles = new Map<string, Declaration>();
            const attributes = new Map<string, string>();
            const root = node.matches(selectors.readingRoot);
            if ((node.matches(selectors.readingText) || root) && !node.querySelector(selectors.readingExcluded) &&
                Number.isFinite(font) && font > 0) {
                styles.set(VARIABLES.font, plain(`${font}px`));
                attributes.set(ATTRIBUTES.font, '');
                const fixed = node.closest(selectors.readingFixed) !== null;
                const inline = node.matches('code') && !fixed;
                if (inline) attributes.set(MARK.line, 'inline');
                if (Number.isFinite(line) && line > 0) {
                    styles.set(MARK.lineHeight, plain(`${line}px`));
                    styles.set(MARK.lineCut, plain(`${lineCut(font, line)}px`));
                    attributes.set(MARK.line, fixed ? 'fixed' : inline ? 'inline' : '');
                }
            }
            if (!root && !node.matches(selectors.noSpacing) && display !== 'inline' && display !== 'contents' &&
                Number.isFinite(top) && Number.isFinite(bottom)) {
                styles.set(VARIABLES.marginTop, plain(`${top}px`));
                styles.set(VARIABLES.marginBottom, plain(`${bottom}px`));
                attributes.set(ATTRIBUTES.space, node.previousElementSibling ? 'after' : 'first');
            }
            if (Number.isFinite(gap) && gap > 0) {
                styles.set(MARK.rowGap, plain(`${gap}px`));
                attributes.set(MARK.gap, '');
            }
            if (styles.size || attributes.size) marks.push({ element: node, styles, attributes });
        }
        return marks;
    }

    return {
        hasMessages: () => true,
        intake(records) {
            if (!prepared) return false;
            let changed = false;
            for (const record of records) {
                if (record.type !== 'childList') continue;
                for (const node of record.addedNodes) {
                    if (node instanceof Element) {
                        pending.push(node);
                        changed = true;
                    }
                }
                if (record.removedNodes.length && record.target instanceof Element) {
                    for (const child of record.target.children) measured.delete(child);
                    pending.push(record.target);
                    changed = true;
                }
            }
            return changed;
        },
        read(input, reads) {
            if (!input.siteActive) {
                pending = [];
                if (!active) return { kind: 'none' };
                return { kind: 'stop' };
            }
            const { settings, surface } = input;
            const apply = !active || settings !== applied;
            active = true;
            applied = settings;
            const tokens = tokensFor(settings);
            let scopes = pending;
            let reset = false;
            pending = [];
            if (!tokens) {
                reset = prepared;
                prepared = false;
                scopes = [];
            } else if (!prepared && ready && document.body) {
                prepared = true;
                measured = new WeakSet();
                scopes = [document.body];
            }
            const nodes = scopes.length ? collect(scopes) : [];
            const scroller = surface.kind === 'chat' ? surface.scroll : null;
            return {
                kind: 'apply', reset, bubbles: [],
                marks: nodes.length ? sample(reads, nodes, scroller ?? document.scrollingElement) : [],
                root: apply ? { tokens, full: settings.userFullWidth, variables: rootVariables(settings) } : null
            };
        },
        write(plan, writes) {
            if (plan.kind === 'stop') {
                active = false;
                prepared = false;
            }
            writeReading(plan, writes);
        }
    };
}

const captions: Effect<null, StylePlan> = {
    read: () => null,
    write: () => {},
    settle: {
        read(ctx, reads) {
            const plan: MutablePlan = new Map();
            if (!ctx.widthActive) return plan;
            for (const host of document.querySelectorAll(selectors.image)) {
                const image = host.querySelector(selectors.imageButton);
                const row = host.querySelector(selectors.captionRow);
                if (!image || !row) continue;
                const rtl = reads.computed(row, 'direction') === 'rtl';
                const [inner, outer] = [reads.rect(image), reads.rect(row)];
                const delta = rtl ? outer.right - inner.right : inner.left - outer.left;
                if (delta > 1) put(plan, row, rtl ? 'padding-right' : 'padding-left', important(`${Math.round(delta)}px`));
            }
            return plan;
        },
        write(plan, writes) {
            writes.styles('captions', plan);
        }
    }
};

export default {
    id: 'gemini',
    selectors,
    discover(reads, ctx) {
        const split = findVisible(reads, selectors.split);
        if (split) {
            const scroll = split.querySelector(selectors.scrollport);
            const column = scroll?.querySelector(selectors.transcript);
            const dock = split.querySelector(selectors.dock);
            const width: WidthSupport = { mode: 'inline', styles: new Map() };
            if (scroll && column) {
                return chat({
                    root: scroll, column, scroll, width, footer: dock,
                    padding: { targets: dock ? [scroll, dock] : [scroll], sides: 'both', priority: 'important' }
                });
            }
            if (dock?.querySelector(selectors.composer)) return home({ width });
            return UNKNOWN;
        }
        const scroller = findVisible(reads, selectors.scroller);
        const layout = document.querySelector(selectors.layout) !== null;
        const width = layout ? inlineWidth(reads, ctx.settings.siteEnabled && ctx.settings.widthEnabled) : owners();
        if (scroller) {
            const input = scroller.closest(selectors.chatWindow)?.querySelector(selectors.input);
            return chat({
                root: scroller, column: scroller.querySelector(selectors.column) ?? scroller, scroll: scroller, width, historyPage: HISTORY_PAGE,
                padding: { targets: input ? [scroller, input] : [scroller], sides: 'both', priority: 'important' }
            });
        }
        if (layout) return home({ width });
        return document.querySelector(selectors.shell) ? UNKNOWN : NOT_APPLICABLE;
    },
    engine: createReading,
    rail: { topInset: 16, bottomInset: 8, scrollInset: 16 },
    turns: surface => turns(surface.root),
    effects: [captions],
    watch: {
        markers: selectors.markers,
        attributes: ['data-chat-container', 'data-chat-scrollport', 'data-chat-composer-dock', 'data-test-id'],
        classes: ['xap-drag-in-progress', 'conversation-container', 'input-area-container', 'upload-card', 'file-drop-area'],
        events: [
            { type: 'dragenter', reason: 'event' },
            { type: 'dragover', reason: 'event' },
            { type: 'drop', reason: 'event', delay: 200 },
            { type: 'load', reason: 'effect', target: selectors.loadedImage }
        ],
        timing: 'frame'
    }
} satisfies SiteAdapter;
