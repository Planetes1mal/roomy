import { getWidthCssValue } from '../../shared/settings.ts';
import { chat, defineAdapter, defineEffect, home, NATIVE, NOT_APPLICABLE, owners, UNKNOWN, widthOwners,
    type SiteContext } from '../runtime/adapter.ts';
import type { Declaration } from '../runtime/ledger.ts';
import { findVisible, type Reads } from '../runtime/reads.ts';

export const selectors = {
    grid: '[role="main"][data-artifact-opened]',
    turn: '[data-scope-id][data-mlbl]',
    answer: '.pWvJNd .mZJni',
    composer: '.t0ITR:has(textarea)',
    editor: 'textarea',
    dock: '.y4VEUd',
    sources: '.oRipZb',
    shell: '.e9EfHf',
    tabs: '.DZ13He.YNk70c > .P3mIxe',
    question: '.ilZyRc[data-rfsp]',
    sidebar: '[role="navigation"][data-xid="BVEPif"], .qEn1od'
};

const STATE = 'data-wg-aim-motion';
const GRID = 'data-wg-aim-grid';
const READY = 'data-wg-aim-ready';
const GROUP = 'motion';
const TRACKS = 22;

type Motion = {
    readonly reset: boolean;
    readonly clear: boolean;
    readonly host: HTMLElement | null;
    readonly grid: HTMLElement | null;
    readonly variables: ReadonlyMap<string, Declaration>;
    readonly attributes: ReadonlyMap<string, string>;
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

const plain = (value: string): Declaration => ({ value, priority: '' });

function outerTracks(reads: Reads, element: Element) {
    const outer = element.parentElement?.closest('.YNk70c');
    return outer ? reads.computed(outer, 'grid-template-columns').split(' ') : [];
}

function nativeBias(tracks: string[], variables: Map<string, Declaration>) {
    if (tracks.length !== TRACKS && tracks.length !== 5) return;
    const shift = (parseFloat(tracks[0]!) - parseFloat(tracks.at(-1)!)) / 2;
    if (Number.isFinite(shift)) variables.set('--wg-aim-native-bias', plain(`${shift}px`));
}

function sidebar(reads: Reads, element: HTMLElement, variables: Map<string, Declaration>): boolean {
    const bounds = reads.rect(element);
    const rtl = reads.computed(element, 'direction') === 'rtl';
    let inset = 0;
    let moving = false;
    for (const panel of element.querySelectorAll(selectors.sidebar)) {
        if (reads.computed(panel, 'visibility') === 'visible' &&
            (Number(reads.computed(panel, 'opacity')) > 0 || reads.computed(panel, 'pointer-events') !== 'none')) {
            const box = reads.rect(panel);
            inset = Math.max(inset, rtl ? bounds.right - box.left : box.right - bounds.left);
        }
        if (reads.animations(panel).some(animation => (animation as CSSTransition).transitionProperty === 'transform' &&
            animation.playState === 'running')) moving = true;
    }
    variables.set('--wg-aim-available', plain(`${reads.clientWidth(element)}px`));
    variables.set('--wg-aim-sidebar-inset', plain(`${inset}px`));
    return moving;
}

function readMotion(ctx: SiteContext, reads: Reads): Motion {
    const next = widthOwners(ctx.surface)[0]?.element ?? null;
    const shell = next ? next.closest(selectors.shell) ?? next : null;
    const reset = next !== grid || shell !== host;
    if (reset) {
        ++version;
        ++paintToken;
        returning = -1;
        entering = false;
        readyWanted = false;
        wasPainted = false;
        grid = next instanceof HTMLElement ? next : null;
        host = shell instanceof HTMLElement ? shell : null;
    }
    const variables = new Map<string, Declaration>();
    const attributes = new Map<string, string>();
    const motion = { reset, clear: false, host, grid, variables, attributes, markGrid: false, enter: false, afterPaint: false, moving: false };
    if (!host || !grid) return motion;
    const state = reset ? null : host.getAttribute(STATE);
    if (readyWanted) {
        readyWanted = false;
        attributes.set(READY, '');
    }
    const active = ctx.widthActive;
    const moving = active || state ? sidebar(reads, grid, variables) : false;
    if (!active) {
        if (!state) return { ...motion, moving };
        if (!wasPainted) return { ...motion, clear: true };
        nativeBias(outerTracks(reads, grid), variables);
        if (state === 'wide') {
            attributes.set(STATE, 'returning');
            returning = ++version;
        }
        return { ...motion, moving };
    }
    const tracks = outerTracks(reads, grid);
    const five = tracks.length === 5 && reads.computed(grid, 'column-gap') === '0px';
    const answer = five ? tracks[1]! : reads.computed(grid, '--center-width').trim() || '652px';
    const gap = five ? tracks[2]! : reads.computed(grid, '--rhs-margin').trim();
    const sources = five ? tracks[3]! : reads.computed(grid, '--rhs-width').trim();
    variables.set('--wg-aim-native', plain(answer));
    variables.set('--wg-aim-source-space', plain(`calc(${sources} + ${gap})`));
    variables.set('--wg-aim-tracks', plain(five ? 'var(--wg-aim-five)' : 'var(--wg-aim-twenty-two)'));
    if (five) variables.set('--wg-aim-source-tracks', plain(`${gap} ${sources}`));
    variables.set('--wg-aim-requested', plain(getWidthCssValue(ctx.settings.chatWidthSetting)));
    if (state === 'wide') return { ...motion, moving };
    ++version;
    let markGrid = false;
    let enter = false;
    if (!state) {
        nativeBias(five ? tracks : reads.computed(grid, 'grid-template-columns').split(' '), variables);
        markGrid = true;
        if (wasPainted) {
            attributes.set(STATE, 'returning');
            enter = true;
        }
    }
    if (!enter) attributes.set(STATE, 'wide');
    return { ...motion, markGrid, enter, afterPaint: !wasPainted, moving };
}

const motion = defineEffect<Motion, 'enter' | 'clear' | null>({
    group: GROUP,
    read: readMotion,
    write(plan, writes, ctx) {
        if (plan.reset || plan.clear) writes.release(GROUP);
        if (plan.clear || !plan.host || !plan.grid) return;
        if (plan.variables.size) writes.styles(GROUP, new Map([[plan.host, plan.variables]]), 'keep');
        if (plan.markGrid) writes.attributes(GROUP, new Map([[plan.grid, new Map([[GRID, '']])]]), 'keep');
        if (plan.attributes.size) writes.attributes(GROUP, new Map([[plan.host, plan.attributes]]), 'keep');
        entering = plan.enter;
        if (plan.afterPaint) {
            const token = paintToken;
            ctx.afterPaint(() => {
                if (token !== paintToken || ctx.retired) return;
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
                    if (!ctx.retired) ctx.request('effect');
                });
            }
            return null;
        },
        write(step, writes) {
            if (!host || !step) return;
            if (step === 'clear') {
                returning = -1;
                writes.release(GROUP);
                return;
            }
            writes.attributes(GROUP, new Map([[host, new Map([[READY, ''], [STATE, 'wide']])]]), 'keep');
        }
    },
    retire(writes) {
        ++version;
        ++paintToken;
        writes.release(GROUP);
        host = grid = null;
        wasPainted = false;
    }
});

export default defineAdapter({
    id: 'googleaimode',
    selectors,
    discover(reads) {
        const composer = findVisible(reads, `${selectors.grid} > ${selectors.dock} ${selectors.composer}`);
        const dock = composer?.closest(selectors.dock) ?? null;
        const content = `${selectors.question} .xEFZqe, ${selectors.turn} ${selectors.answer}`;
        const found = dock?.parentElement ?? findVisible(reads, selectors.grid, document, node => node.querySelector(content) !== null);
        if (!found) return NOT_APPLICABLE;
        const turn = found.querySelector(selectors.turn);
        if (turn ? !found.querySelector(content) : found.querySelector(selectors.answer)) return UNKNOWN;
        if (!composer && findVisible(reads, selectors.editor, found)) return UNKNOWN;
        const gap = reads.computed(found, 'column-gap');
        const end = composer && reads.computed(composer, 'grid-column-end');
        const legacy = gap === '20px' && (!composer || end === 'span 12') &&
            reads.computed(found, '--rhs-width').trim() && reads.computed(found, '--rhs-margin').trim() &&
            reads.computed(found, 'grid-template-columns').split(' ').length === TRACKS;
        const five = gap === '0px' && composer && end === '3' && reads.computed(composer, 'grid-column-start') === '2' &&
            outerTracks(reads, found).length === 5;
        const native = found.getAttribute('data-artifact-opened') !== 'false' || !(legacy || five);
        const surface = { root: found, pane: found, footer: dock, width: native ? NATIVE : owners({ element: found, strategy: 'googleGrid' }) };
        return turn ? chat(surface) : home(surface);
    },
    watch: {
        timing: 'beforePaint',
        markers: [selectors.grid, selectors.turn, '.mZJni', '.t0ITR', selectors.dock,
            selectors.editor, selectors.question, '.xEFZqe', selectors.tabs, selectors.sidebar].join(', '),
        attributes: ['data-artifact-opened', 'data-mlbl', 'aria-hidden']
    },
    effects: [motion]
});
