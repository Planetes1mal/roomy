import type { SiteSettings } from '../../shared/codecs.ts';
import type { Writes } from './ledger.ts';
import type { Reads } from './reads.ts';
import type { FrameReason } from './scheduler.ts';

export type WidthStrategy = 'maxWidth' | 'width' | 'variable' | 'googleGrid';
export type WidthOwner = { readonly element: Element; readonly strategy: WidthStrategy };
export type WidthSupport =
    | { readonly mode: 'owners'; readonly owners: readonly [WidthOwner, ...WidthOwner[]] }
    | { readonly mode: 'native' }
    | { readonly mode: 'none' };

type Placement = {
    readonly scroll: Element | null;
    readonly footer: Element | null;
    readonly pane: Element | null;
    readonly host: Element | null;
    readonly fullGutter: boolean;
    readonly width: WidthSupport;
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
        fullGutter: input.fullGutter ?? false, width: input.width };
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

export type ReadingProfile = {
    readonly assistantRoot: string | null;
    readonly userBubble: string | null;
    readonly fullWidthBoundary?: string;
    readonly exclude?: string;
    readonly fontTarget?: string;
    readonly fixedLine?: string;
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

export type Watch = {
    readonly markers: string;
    readonly attributes?: readonly string[];
    readonly timing: 'frame' | 'beforePaint';
};

export type SiteAdapter = {
    readonly id: string;
    readonly selectors: Readonly<Record<string, string>>;
    discover(reads: Reads, ctx: SiteContext): Surface;
    readonly reading?: ReadingProfile;
    readonly rail?: RailInsets;
    turns?(surface: ChatSurface): Turn[];
    turnKey?(element: Element): string | null;
    readonly turnText?: string;
    readonly attachment?: string;
    readonly watch: Watch;
    readonly effects?: readonly Effect<unknown, unknown>[];
};

export function defineEffect<A, B = null>(effect: Effect<A, B>): Effect<unknown, unknown> {
    return effect as Effect<unknown, unknown>;
}

export function defineAdapter(adapter: SiteAdapter): SiteAdapter {
    return adapter;
}
