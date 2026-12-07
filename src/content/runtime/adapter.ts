import type { SiteSettings } from '../../shared/codecs.ts';
import type { Priority, StylePlan, Writes } from './ledger.ts';
import type { ReadingInput, ReadingPlan } from './reading.ts';
import type { Reads } from './reads.ts';
import type { FrameReason } from './scheduler.ts';

export type WidthStrategy = 'maxWidth' | 'width' | 'variable' | 'googleGrid';
export type WidthOwner = { readonly element: Element; readonly strategy: WidthStrategy; readonly available?: number | null };
export type WidthSupport =
    | { readonly mode: 'owners'; readonly owners: readonly [WidthOwner, ...WidthOwner[]] }
    | { readonly mode: 'inline'; readonly styles: StylePlan; readonly forced: number | null }
    | { readonly mode: 'native' }
    | { readonly mode: 'none' };
export type PaddingGutter = { readonly targets: readonly Element[]; readonly sides: 'both' | 'end'; readonly priority: Priority };

type Placement = {
    readonly scroll: Element | null;
    readonly footer: Element | null;
    readonly pane: Element | null;
    readonly host: Element | null;
    readonly fullGutter: boolean;
    readonly width: WidthSupport;
    readonly label: string | null;
    readonly sealed: boolean;
    readonly insets: RailInsets | null;
    readonly container: Element | null;
    readonly turn: string | null;
    readonly padding: PaddingGutter | null;
    readonly timeline: boolean;
    readonly lead: Element | null;
    readonly historyPage: number | null;
};
export type ChatSurface = Placement & { readonly kind: 'chat'; readonly root: Element; readonly column: Element };
export type HomeSurface = Placement & { readonly kind: 'home'; readonly root: Element | null; readonly column: Element | null };
export type Surface = ChatSurface | HomeSurface | { readonly kind: 'unknown' } | { readonly kind: 'notApplicable' };
export type PlacedSurface = ChatSurface | HomeSurface;

type PlacementInput = Partial<Omit<Placement, 'width'>> & { readonly width: WidthSupport };

export const UNKNOWN: Surface = { kind: 'unknown' };
export const NOT_APPLICABLE: Surface = { kind: 'notApplicable' };
export const NATIVE: WidthSupport = { mode: 'native' };

export function owners(...list: readonly WidthOwner[]): WidthSupport {
    const [first, ...rest] = list;
    return first ? { mode: 'owners', owners: [first, ...rest] } : { mode: 'none' };
}

function placement(input: PlacementInput): Placement {
    return { scroll: input.scroll ?? null, footer: input.footer ?? null, pane: input.pane ?? null, host: input.host ?? null,
        fullGutter: input.fullGutter ?? false, width: input.width, label: input.label ?? null, sealed: input.sealed ?? false,
        insets: input.insets ?? null, container: input.container ?? null, turn: input.turn ?? null, padding: input.padding ?? null,
        timeline: input.timeline ?? true, lead: input.lead ?? null, historyPage: input.historyPage ?? null };
}

export function chat(input: PlacementInput & { readonly root: Element; readonly column?: Element }): ChatSurface {
    return { kind: 'chat', root: input.root, column: input.column ?? input.root, ...placement(input) };
}

export function home(input: PlacementInput & { readonly root?: Element | null; readonly column?: Element | null }): HomeSurface {
    const root = input.root ?? null;
    return { kind: 'home', root, column: input.column ?? root, ...placement(input) };
}

export function isPlaced(surface: Surface): surface is PlacedSurface {
    return surface.kind === 'chat' || surface.kind === 'home';
}

export function widthOwners(surface: Surface): readonly WidthOwner[] {
    return isPlaced(surface) && surface.width.mode === 'owners' ? surface.width.owners : [];
}

export function widthSupported(surface: Surface): boolean {
    return isPlaced(surface) && (surface.width.mode === 'owners' || surface.width.mode === 'inline');
}

export type ReadingProfile = {
    readonly assistantRoot: string | null;
    readonly userBubble: string | null;
    readonly fullWidthBoundary?: string;
    readonly exclude?: string;
    readonly fontTarget?: string;
    readonly fixedLine?: string;
    readonly fullWidthActions?: string;
};

export type ReadingEngine = {
    hasMessages(): boolean;
    intake(records: readonly MutationRecord[]): boolean;
    read(input: ReadingInput, reads: Reads): ReadingPlan;
    write(plan: ReadingPlan, writes: Writes): void;
};

export type RailInsets = { readonly topInset: number; readonly bottomInset: number; readonly scrollInset: number };
export type Turn = { readonly element: Element; readonly key: string | null; readonly text: string; readonly attachments: readonly string[] };

export type SiteContext = {
    readonly settings: SiteSettings;
    readonly surface: Surface;
    readonly siteActive: boolean;
    readonly widthActive: boolean;
    readonly retired: boolean;
    request(reason: FrameReason): void;
    flush(reason: FrameReason): void;
    afterPaint(callback: () => void): void;
};

export type Effect<A, B = null> = {
    readonly group: string;
    read(ctx: SiteContext, reads: Reads): A;
    write(data: A, writes: Writes, ctx: SiteContext): void;
    settle?: {
        read(ctx: SiteContext, reads: Reads): B;
        write(data: B, writes: Writes, ctx: SiteContext): void;
    };
    retire?(writes: Writes): void;
};

export type WatchEvent = { readonly type: string; readonly reason: FrameReason; readonly delay?: number; readonly target?: string };

export type Watch = {
    readonly markers: string;
    readonly attributes?: readonly string[];
    readonly classes?: readonly string[];
    readonly events?: readonly WatchEvent[];
    readonly timing: 'frame' | 'beforePaint';
};

export type SiteAdapter = {
    readonly id: string;
    readonly selectors: Readonly<Record<string, string>>;
    discover(reads: Reads, ctx: SiteContext): Surface;
    readonly reading?: ReadingProfile;
    readonly rail?: RailInsets;
    readonly jump?: ScrollBehavior;
    turns?(surface: ChatSurface): Turn[];
    turnKey?(element: Element): string | null;
    readonly turnText?: string;
    readonly attachment?: string;
    readonly watch: Watch;
    readonly effects?: readonly Effect<unknown, unknown>[];
    readonly engine?: () => ReadingEngine;
    isExcluded?(node: Element, hit: Element, surface: Surface): boolean | Element;
    status?(full: LayoutStatus, ctx: SiteContext): unknown;
};

export type LayoutStatus = {
    readonly site: string;
    readonly protocolVersion: number;
    readonly siteEnabled: boolean;
    readonly widthEnabled: boolean;
    readonly enabled: boolean;
    readonly supported: boolean;
    readonly status: string;
    readonly pauseReason: 'site' | 'width' | null;
    readonly surface: { readonly kind: string };
    readonly width: { readonly active: boolean };
    readonly reading: { readonly active: boolean; readonly status: string };
    readonly capabilities: { readonly width: string; readonly reading: string; readonly fullWidth: string; readonly navigation: string };
    readonly navigation: { readonly turns: number; readonly visible: boolean };
};

export function defineEffect<A, B = null>(effect: Effect<A, B>): Effect<unknown, unknown> {
    return effect as Effect<unknown, unknown>;
}

export function defineAdapter(adapter: SiteAdapter): SiteAdapter {
    return adapter;
}
