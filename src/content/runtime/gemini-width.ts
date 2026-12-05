import { ATTRIBUTES, CLASSES, VARIABLES } from '../../shared/markers.ts';
import { getWidthCssValue, type WidthSetting } from '../../shared/settings.ts';
import type { Declaration, StylePlan } from './ledger.ts';
import type { Reads } from './reads.ts';
import type { Intake, Round } from './scheduler.ts';

export type WidthContext = {
    readonly siteActive: boolean;
    readonly widthEnabled: boolean;
    readonly setting: WidthSetting;
    readonly userFullWidth: boolean;
    readonly codeWrap: boolean;
    readonly navigationEnabled: boolean;
};

export type WidthState = {
    readonly siteActive: boolean;
    readonly widthActive: boolean;
    readonly railShown: boolean;
};

type WidthPlan = WidthState & {
    readonly gutterHeld: Gutter | null;
    readonly fullWidth: boolean;
    readonly codeWrap: boolean;
    readonly styles: StylePlan;
    readonly gutter: StylePlan;
    readonly observe: readonly Element[];
};

type MutablePlan = Map<HTMLElement, Map<string, Declaration>>;

export const WIDTH_LAYOUT_SELECTOR = '.conversation-container, conversation-container, ' +
    'input-container .input-area-container, input-container input-area-v2';
const SCROLLER = 'chat-window infinite-scroller.chat-history';
const COLUMN = '.conversation-container, conversation-container';
const DEEP_RESEARCH = '#extended-response-message-content';
const DEEP_RESEARCH_PX = 1600;
const RAIL_WIDTH = 24;
const MIN_TURNS = 2;
const FIT = `var(${VARIABLES.fit})`;
const CENTERED = [['max-width', FIT], ['margin-left', 'auto'], ['margin-right', 'auto']] as const;
const FULL = [['max-width', '100%']] as const;

const TABLE: readonly (readonly [selector: string, declarations: readonly (readonly [string, string])[]])[] = [
    [COLUMN, [['max-width', FIT]]],
    ['.conversation-container user-query, conversation-container user-query', FULL],
    ['input-container .input-area-container', CENTERED],
    ['input-container input-area-v2', CENTERED],
    ['.chat-container', [['max-width', '100%'], ['margin-left', 'auto'], ['margin-right', 'auto']]],
    ['.chat-container.xap-drag-in-progress', FULL],
    ['.chat-container.xap-drag-in-progress > *', FULL],
    ['input-container upload-card', FULL],
    ['input-container .upload-card', FULL],
    ['input-container file-drop-area', FULL],
    ['input-container .file-drop-area', FULL],
    ['hallucination-disclaimer', [['display', 'none']]]
];
const DROP_SELECTORS = ['[class*="drop"]', '[class*="drag"]', '[class*="upload"]', '[class*="zone"]',
    '.xap-drag-in-progress', '.xap-drag-in-progress *'];
const DROP_WORDS = ['drop', 'drag', 'upload', 'zone'];
const DRAG_CHILD_WORDS = ['drop', 'drag', 'upload'];

const MARKERS = '.conversation-container, conversation-container, user-query, .input-area-container, input-container, ' +
    'upload-card, .upload-card, file-drop-area, .file-drop-area, single-image';
const CLASS_MARKERS = ['xap-drag-in-progress', 'conversation-container', 'input-area-container', 'upload-card', 'file-drop-area'];

const touches = (node: Node) => node instanceof Element && (node.matches(MARKERS) || node.querySelector(MARKERS) !== null);
const classTouches = (record: MutationRecord) => {
    const before = new Set((record.oldValue ?? '').split(/\s+/));
    const after = new Set(((record.target as Element).getAttribute('class') ?? '').split(/\s+/));
    return CLASS_MARKERS.some(name => after.has(name) !== before.has(name));
};

export const geminiIntake: Intake = records => ({
    reason: records.some(record => record.type === 'attributes'
        ? record.attributeName === 'class' && classTouches(record)
        : [...record.addedNodes].some(touches) || [...record.removedNodes].some(touches)) ? 'mutation' : null,
    flush: false
});

const important = (value: string): Declaration => ({ value, priority: 'important' });

function put(plan: MutablePlan, element: HTMLElement, property: string, declaration: Declaration) {
    let declarations = plan.get(element);
    if (!declarations) {
        declarations = new Map();
        plan.set(element, declarations);
    }
    declarations.set(property, declaration);
}

function classText(element: Element): string {
    return (element.getAttribute('class') ?? '').toLowerCase();
}

function dropZones(reads: Reads, plan: MutablePlan) {
    const seen = new Set<Element>();
    for (const selector of DROP_SELECTORS) {
        for (const element of document.querySelectorAll(selector)) {
            if (seen.has(element) || !(element instanceof HTMLElement)) continue;
            const classes = classText(element);
            if (!DROP_WORDS.some(word => classes.includes(word))) continue;
            if (!element.closest('.input-area-container, input-container, .chat-container')) continue;
            const position = reads.computed(element, 'position');
            if (reads.computed(element, 'display') !== 'none' && reads.computed(element, 'visibility') !== 'hidden' &&
                (parseInt(reads.computed(element, 'width')) > 100 || position === 'fixed' || position === 'absolute')) {
                seen.add(element);
                put(plan, element, 'max-width', important('100%'));
            }
        }
    }
    const container = document.querySelector('.chat-container.xap-drag-in-progress');
    if (!container) return;
    for (const child of container.querySelectorAll('*')) {
        if (!(child instanceof HTMLElement)) continue;
        const classes = classText(child);
        if (!DRAG_CHILD_WORDS.some(word => classes.includes(word))) continue;
        if (reads.computed(child, 'display') !== 'none' && parseInt(reads.computed(child, 'width')) > 100) {
            put(plan, child, 'max-width', important('100%'));
        }
    }
}

function visibleScroller(reads: Reads): HTMLElement | null {
    for (const element of document.querySelectorAll(SCROLLER)) {
        if (element instanceof HTMLElement && reads.isVisible(element)) return element;
    }
    return null;
}

function turnCount(scroller: Element): number {
    return [...scroller.querySelectorAll('user-query')].filter(query => !query.parentElement?.closest('user-query')).length;
}

type Gutter = { readonly scroller: Element; readonly amount: number };

function gutterPlan(reads: Reads, scroller: HTMLElement, held: Gutter | null): { plan: MutablePlan; amount: number } {
    const plan: MutablePlan = new Map();
    const holding = held !== null && held.scroller === scroller && reads.applied(scroller, 'padding-inline-end') !== null ? held.amount : 0;
    const right = reads.rect(scroller).left + reads.clientLeft(scroller) + reads.clientWidth(scroller);
    const column = scroller.querySelector(COLUMN);
    const nativeFree = (column ? right - reads.rect(column).right : Infinity) - holding;
    const amount = nativeFree < RAIL_WIDTH - 1 ? Math.ceil(RAIL_WIDTH - nativeFree) + 1 : 0;
    if (!amount) return { plan, amount };
    const input = scroller.closest('chat-window')?.querySelector('input-container');
    for (const element of [scroller, ...(input instanceof HTMLElement ? [input] : [])]) {
        for (const property of ['padding-inline-start', 'padding-inline-end']) {
            const own = reads.applied(element, property) === null ? 0 : holding;
            const native = (parseFloat(reads.computed(element, property)) || 0) - own;
            put(plan, element, property, important(`${native + amount}px`));
        }
    }
    return { plan, amount };
}

export function createGeminiWidth(context: () => WidthContext | null, observe: (elements: readonly Element[]) => void) {
    let state: WidthState = { siteActive: false, widthActive: false, railShown: false };
    let held: Gutter | null = null;

    const first: Round<WidthPlan> = {
        read(_batch, reads) {
            const settings = context();
            const empty = new Map<HTMLElement, Map<string, Declaration>>();
            if (!settings || !settings.siteActive) {
                return { siteActive: false, widthActive: false, railShown: false, gutterHeld: null, fullWidth: false,
                    codeWrap: false, styles: empty, gutter: empty, observe: [] };
            }
            const supported = document.querySelector(WIDTH_LAYOUT_SELECTOR) !== null;
            const widthActive = settings.widthEnabled && supported;
            const scroller = visibleScroller(reads);
            const railShown = Boolean(scroller && settings.navigationEnabled && turnCount(scroller) >= MIN_TURNS);
            const styles: MutablePlan = new Map();
            let gutter: MutablePlan = empty;
            let gutterHeld: Gutter | null = null;
            if (widthActive) {
                const deepResearch = document.querySelector(DEEP_RESEARCH) !== null;
                const { setting } = settings;
                let fit = deepResearch ? `${DEEP_RESEARCH_PX}px` : getWidthCssValue(setting);
                const requested = deepResearch ? DEEP_RESEARCH_PX
                    : setting.unit === 'percent' ? reads.viewportWidth() * setting.value / 100 : setting.value;
                if (railShown && scroller) {
                    const client = reads.clientWidth(scroller);
                    if ((client - Math.min(requested, client)) / 2 < RAIL_WIDTH) fit = `min(${fit}, ${client - (RAIL_WIDTH + 1) * 2}px)`;
                }
                put(styles, document.documentElement, VARIABLES.fit, { value: fit, priority: '' });
                for (const [selector, declarations] of TABLE) {
                    for (const element of document.querySelectorAll(selector)) {
                        if (!(element instanceof HTMLElement)) continue;
                        for (const [property, value] of declarations) put(styles, element, property, important(value));
                    }
                }
                dropZones(reads, styles);
            } else {
                if (railShown && scroller) {
                    const next = gutterPlan(reads, scroller, held);
                    gutter = next.plan;
                    gutterHeld = next.amount ? { scroller, amount: next.amount } : null;
                }
            }
            return { siteActive: true, widthActive, railShown, gutterHeld, fullWidth: settings.userFullWidth,
                codeWrap: settings.codeWrap, styles, gutter, observe: scroller ? [scroller] : [] };
        },
        write(plan, writes) {
            const root = document.documentElement;
            if (plan.widthActive) writes.styles('width', plan.styles, 'keep');
            else writes.release('width');
            writes.styles('gutter', plan.gutter);
            writes.toggleClass(root, CLASSES.siteActive, plan.siteActive);
            writes.toggleClass(root, CLASSES.widthActive, plan.widthActive);
            writes.attribute(root, ATTRIBUTES.full, plan.widthActive && plan.fullWidth ? '' : null);
            writes.attribute(root, ATTRIBUTES.codeWrap, plan.siteActive && plan.codeWrap ? '' : null);
            state = { siteActive: plan.siteActive, widthActive: plan.widthActive, railShown: plan.railShown };
            held = plan.gutterHeld;
            observe(plan.observe);
        }
    };

    const second: Round<StylePlan> = {
        read(_batch, reads) {
            const plan: MutablePlan = new Map();
            if (!state.widthActive) return plan;
            for (const host of document.querySelectorAll('single-image')) {
                const image = host.querySelector('.image-button img');
                const row = host.querySelector('.hero-caption-row');
                if (!image || !(row instanceof HTMLElement)) continue;
                const delta = reads.rect(image).left - reads.rect(row).left;
                if (delta > 1) put(plan, row, 'padding-left', important(`${Math.round(delta)}px`));
            }
            return plan;
        },
        write(plan, writes) {
            writes.styles('captions', plan);
        }
    };

    return { first, second, state: () => state };
}
