import { GRID } from '../../shared/markers.ts';
import { getWidthCssValue } from '../../shared/settings.ts';
import { chat, home, NATIVE, NOT_APPLICABLE, owners, UNKNOWN, widthOwners,
    type Effect, type SiteAdapter, type SiteContext } from '../runtime/adapter.ts';
import { plain, type Declaration } from '../runtime/ledger.ts';
import { findVisible, type Reads } from '../runtime/reads.ts';

export const selectors = {
    grid: '[role="main"][data-artifact-opened]',
    lines: '.YNk70c',
    turn: '[data-scope-id="turn"]',
    answer: '.pWvJNd .mZJni',
    composer: '.t0ITR:has(textarea)',
    editor: 'textarea',
    dock: '.y4VEUd',
    sources: '.oRipZb',
    sourceColumn: '.ofHStc',
    shell: '.e9EfHf',
    tabs: '.DZ13He.YNk70c > .P3mIxe, .X5IHHb .P3mIxe',
    question: '.ilZyRc[data-rfsp]',
    sidebar: '[role="navigation"][data-xid="BVEPif"], .qEn1od, .Lrx7Fc'
};

const STATE = 'data-wg-aim-motion';
const READY = 'data-wg-aim-ready';
const FORM = 'data-wg-aim-form';
const GROUP = 'motion';
const FORM_GROUP = 'form';
const TRACKS = 22;
const LINE_GAP = 20;
const MARGIN = 48;
const TEMPLATES: Record<number, string> = { 12: 'twenty-two', 13: 'thirteen', 20: 'single' };

type Layout = {
    readonly five: boolean;
    readonly compact: boolean;
    readonly span: number;
    readonly start: number;
    readonly answer: number;
    readonly gap: number;
    readonly sources: number;
};
type Native = { readonly tracks: readonly number[]; readonly answer: number; readonly shown: number };

type Motion = {
    readonly reset: boolean;
    readonly clear: boolean;
    readonly host: HTMLElement | null;
    readonly grid: HTMLElement | null;
    readonly variables: ReadonlyMap<string, Declaration>;
    readonly attributes: ReadonlyMap<string, string>;
    readonly form: string | null;
    readonly markGrid: boolean;
    readonly enter: boolean;
    readonly afterPaint: boolean;
    readonly moving: boolean;
};

let host: HTMLElement | null = null;
let grid: HTMLElement | null = null;
let wasPainted = false;
let readyWanted = false;
let version = 0;
let paintToken = 0;
let returning = -1;
let waiting = false;
let entering = false;
let space = 0;
let form: string | null = null;
let layout: Layout | null = null;
let measured: (Native & { readonly element: Element; readonly width: number; readonly row: Element | null }) | null = null;

function native(reads: Reads, element: Element): Native {
    const width = reads.clientWidth(element);
    const row = [...element.querySelectorAll(`${selectors.turn} ${selectors.answer}`)].at(-1) ?? element.querySelector(selectors.question);
    if (measured?.element !== element || measured.width !== width || measured.row !== row) {
        measured = { element, width, row, ...reads.native(() => ({
            tracks: reads.computed(element, 'grid-template-columns').split(' ').map(parseFloat),
            answer: row ? parseFloat(reads.computed(row, 'max-width')) : NaN,
            shown: row ? reads.rect(row).width : 0
        }), null, 'grid') };
    }
    return measured;
}

function readLayout(reads: Reads, element: Element, composer: Element | null): Layout | null {
    const outer = element.parentElement?.closest(selectors.lines);
    const tracks = outer ? reads.computed(outer, 'grid-template-columns').split(' ').map(parseFloat) : native(reads, element).tracks;
    const gap = reads.computed(element, 'column-gap');
    const first = composer && reads.computed(composer, 'grid-column-start');
    const last = composer && reads.computed(composer, 'grid-column-end');
    const compact = (first === '1' || first === '2') && last === '-2';
    if (tracks.length === 5 && gap === '0px' && (compact || (first === '2' && last === '3'))) {
        const [start, track, space, sources] = tracks as [number, number, number, number];
        const answer = compact ? Math.min(Math.max(track, native(reads, element).shown), track + sources) : track;
        return { five: true, compact, span: 0, start, answer, gap: space, sources: sources - (answer - track) };
    }
    if (tracks.length !== TRACKS || gap !== `${LINE_GAP}px`) return null;
    const column = tracks[1]! + LINE_GAP;
    const start = tracks[0]! + LINE_GAP;
    const widest = column * 13 - LINE_GAP;
    if (compact) return { five: false, compact, span: 20, start, answer: native(reads, element).answer || widest, gap: 0, sources: 0 };
    const span = last === 'span 13' || (!composer && native(reads, element).answer === widest) ? 13 : 12;
    if (composer && (first !== '2' || last !== `span ${span}`)) return null;
    return { five: false, compact, span, start, answer: column * span - LINE_GAP, gap: 0, sources: column * (20 - span) };
}

function sidebar(reads: Reads, element: HTMLElement, variables: Map<string, Declaration>) {
    const bounds = reads.rect(element);
    const rtl = reads.computed(element, 'direction') === 'rtl';
    let inset = 0;
    let moving = false;
    for (const panel of document.querySelectorAll(selectors.sidebar)) {
        if (reads.rect(panel).width > 0 && reads.computed(panel, 'visibility') === 'visible' &&
            (Number(reads.computed(panel, 'opacity')) > 0 || reads.computed(panel, 'pointer-events') !== 'none')) {
            const box = reads.rect(panel);
            inset = Math.max(inset, rtl ? bounds.right - box.left : box.right - bounds.left);
        }
        if (reads.animations(panel).some(animation => (animation as CSSTransition).transitionProperty === 'transform' &&
            animation.playState === 'running')) moving = true;
    }
    variables.set('--wg-aim-available', plain(`${reads.clientWidth(element)}px`));
    variables.set('--wg-aim-sidebar-inset', plain(`${inset}px`));
    return { inset, moving };
}

function readMotion(ctx: SiteContext, reads: Reads): Motion {
    const next = widthOwners(ctx.surface)[0]?.element ?? null;
    const shell = next ? next.closest(selectors.shell) ?? next : null;
    const reset = next !== grid || shell !== host;
    if (reset) {
        ++version;
        ++paintToken;
        readyWanted = false;
        wasPainted = false;
        grid = next instanceof HTMLElement ? next : null;
        host = shell instanceof HTMLElement ? shell : null;
    }
    const variables = new Map<string, Declaration>();
    const attributes = new Map<string, string>();
    const motion = { reset, clear: false, host, grid, variables, attributes, form: null, markGrid: false, enter: false, afterPaint: false, moving: false };
    if (!host || !grid) return motion;
    const state = reset ? null : host.getAttribute(STATE);
    if (readyWanted) {
        readyWanted = false;
        attributes.set(READY, '');
    }
    const active = ctx.widthActive && layout !== null;
    const { inset, moving } = active || state ? sidebar(reads, grid, variables) : { inset: 0, moving: false };
    const available = reads.clientWidth(grid);
    const centre = ({ start, answer }: Layout) =>
        variables.set('--wg-aim-native-bias', plain(`${start - (available - answer - space) / 2}px`));
    if (!active) {
        if (!state) return { ...motion, moving };
        if (!wasPainted) {
            ++paintToken;
            return { ...motion, clear: true };
        }
        if (layout) centre(layout);
        if (state === 'wide') {
            attributes.set(STATE, 'returning');
            returning = ++version;
        }
        return { ...motion, form, moving };
    }
    const { five, compact, span, answer, gap, sources } = layout!;
    form = !compact ? null : five ? 'beside' : 'below';
    space = gap + sources;
    variables.set('--wg-aim-native', plain(`${Math.min(answer, available - inset - space - (five ? 0 : MARGIN))}px`));
    variables.set('--wg-aim-source-space', plain(`${space}px`));
    variables.set('--wg-aim-tracks', plain(`var(--wg-aim-${five ? 'five' : TEMPLATES[span]})`));
    if (five) variables.set('--wg-aim-source-tracks', plain(`${gap}px ${sources}px`));
    const requested = getWidthCssValue(ctx.settings.chatWidthSetting);
    variables.set('--wg-aim-requested', plain(span === 13 ? `max(${requested}, ${answer}px)` : requested));
    if (state === 'wide') return { ...motion, form, moving };
    ++version;
    let markGrid = false;
    let enter = false;
    if (!state) {
        centre(layout!);
        markGrid = true;
        if (wasPainted) {
            attributes.set(STATE, 'returning');
            enter = true;
        }
    }
    if (!enter) attributes.set(STATE, 'wide');
    return { ...motion, form, markGrid, enter, afterPaint: !wasPainted, moving };
}

const motion: Effect<Motion, 'enter' | 'clear' | null> = {
    read: readMotion,
    write(plan, writes, ctx) {
        if (plan.reset || plan.clear) {
            writes.release(GROUP);
            writes.release(FORM_GROUP);
        }
        if (plan.clear || !plan.host || !plan.grid) return;
        if (plan.variables.size) writes.styles(GROUP, new Map([[plan.host, plan.variables]]), 'keep');
        if (plan.markGrid) writes.attributes(GROUP, new Map([[plan.grid, new Map([[GRID, '']])]]), 'keep');
        if (plan.attributes.size) writes.attributes(GROUP, new Map([[plan.host, plan.attributes]]), 'keep');
        writes.attributes(FORM_GROUP, plan.form ? new Map([[plan.host, new Map([[FORM, plan.form]])]]) : new Map());
        entering = plan.enter;
        if (plan.afterPaint) {
            const token = paintToken;
            ctx.afterPaint(() => {
                if (token !== paintToken) return;
                wasPainted = true;
                readyWanted = true;
                ctx.flush('effect');
            });
        }
        if (plan.moving) ctx.request('effect');
    },
    settle: {
        read(ctx, reads) {
            if (!host) return null;
            if (entering) {
                entering = false;
                reads.computed(host, '--wg-aim-answer');
                return 'enter';
            }
            if (returning !== version) return null;
            const transitions = reads.animations(host).filter(animation => animation.playState !== 'finished' &&
                ['--wg-aim-answer', '--wg-aim-bias'].includes((animation as CSSTransition).transitionProperty));
            if (!transitions.length) return 'clear';
            if (!waiting) {
                waiting = true;
                void Promise.allSettled(transitions.map(animation => animation.finished)).then(() => {
                    waiting = false;
                    ctx.request('effect');
                });
            }
            return null;
        },
        write(step, writes) {
            if (!host || !step) return;
            if (step === 'clear') {
                returning = -1;
                writes.release(GROUP);
                writes.release(FORM_GROUP);
                return;
            }
            writes.attributes(GROUP, new Map([[host, new Map([[READY, ''], [STATE, 'wide']])]]), 'keep');
        }
    }
};

export default {
    id: 'googleaimode',
    selectors,
    discover(reads) {
        layout = null;
        const composer = findVisible(reads, `${selectors.grid} ${selectors.dock} ${selectors.composer}`);
        if (composer && reads.computed(composer, 'grid-column-start') === 'auto') return NOT_APPLICABLE;
        const dock = composer?.closest(selectors.dock) ?? null;
        const content = `${selectors.question} .xEFZqe, ${selectors.turn} ${selectors.answer}`;
        const main = composer?.closest(selectors.grid) ??
            findVisible(reads, selectors.grid, document, node => node.querySelector(content) !== null);
        const found = main && reads.computed(main, 'display') === 'contents' ? main.closest(selectors.lines) : main;
        if (!main || !found) return NOT_APPLICABLE;
        const turn = found.querySelector(selectors.turn);
        if (turn ? !found.querySelector(content) : found.querySelector(selectors.answer)) return UNKNOWN;
        if (!composer && findVisible(reads, selectors.editor, found)) return UNKNOWN;
        if (main.getAttribute('data-artifact-opened') === 'false') layout = readLayout(reads, found, composer);
        const surface = { root: found, pane: found, host: found, footer: dock,
            width: layout ? owners({ element: found, strategy: 'googleGrid' }) : NATIVE };
        return turn ? chat(surface) : home(surface);
    },
    watch: {
        timing: 'beforePaint',
        markers: [selectors.grid, selectors.turn, '.mZJni', '.t0ITR', selectors.dock,
            selectors.editor, selectors.question, '.xEFZqe', selectors.tabs, selectors.sidebar].join(', '),
        attributes: ['data-artifact-opened', 'data-mlbl', 'aria-hidden']
    },
    effects: [motion]
} satisfies SiteAdapter;
