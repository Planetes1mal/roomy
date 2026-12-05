export interface Reads {
    rect(element: Element): DOMRectReadOnly;
    computed(element: Element, property: string): string;
    clientWidth(element: Element): number;
    clientHeight(element: Element): number;
    clientLeft(element: Element): number;
    clientTop(element: Element): number;
    scrollTop(element: Element): number;
    scrollHeight(element: Element): number;
    viewportWidth(): number;
    animations(element: Element): Animation[];
    isVisible(element: Element | null): element is Element;
    applied(element: Element, property: string): string | null;
    native<T>(sample: () => T, scroller: Element | null, layer: NativeLayer): T;
}

export type NativeLayer = 'width' | 'reading';
export type NativeWindow = <T>(sample: () => T, layer: NativeLayer) => T;

export type ReadPhase = {
    readonly reads: Reads;
    readonly isOpen: boolean;
    open(): void;
    close(): void;
};

export function createReads(applied: (element: Element, property: string) => string | null, native: NativeWindow): ReadPhase {
    let open = false;
    let rects = new Map<Element, DOMRectReadOnly>();
    let styles = new Map<Element, CSSStyleDeclaration>();
    const guard = () => {
        if (!open) throw new Error('Roomy: layout read outside the read phase');
    };
    const invalidate = () => {
        rects = new Map();
        styles = new Map();
    };
    const style = (element: Element) => {
        guard();
        let value = styles.get(element);
        if (!value) {
            value = getComputedStyle(element);
            styles.set(element, value);
        }
        return value;
    };
    const rect = (element: Element) => {
        guard();
        let value = rects.get(element);
        if (!value) {
            value = element.getBoundingClientRect();
            rects.set(element, value);
        }
        return value;
    };
    const reads: Reads = {
        rect,
        computed: (element, property) => style(element).getPropertyValue(property),
        clientWidth(element) {
            guard();
            return element.clientWidth;
        },
        clientHeight(element) {
            guard();
            return element.clientHeight;
        },
        clientLeft(element) {
            guard();
            return element.clientLeft;
        },
        clientTop(element) {
            guard();
            return element.clientTop;
        },
        scrollTop(element) {
            guard();
            return element.scrollTop;
        },
        scrollHeight(element) {
            guard();
            return element.scrollHeight;
        },
        viewportWidth() {
            guard();
            return innerWidth;
        },
        animations(element) {
            guard();
            return element.getAnimations();
        },
        isVisible(element): element is Element {
            if (!element || element.closest('[inert], [hidden]')) return false;
            const { width, height } = rect(element);
            return width > 0 && height > 0 && style(element).visibility !== 'hidden';
        },
        applied,
        native(sample, scroller, layer) {
            guard();
            const top = scroller ? scroller.scrollTop : 0;
            invalidate();
            try {
                return native(sample, layer);
            } finally {
                invalidate();
                if (scroller && Math.abs(scroller.scrollTop - top) > 0.5) scroller.scrollTo({ top, behavior: 'instant' });
            }
        }
    };
    return {
        reads,
        get isOpen() {
            return open;
        },
        open() {
            invalidate();
            open = true;
        },
        close() {
            open = false;
        }
    };
}

export function findVisible(reads: Reads, selector: string, scope: ParentNode = document,
    accept: (element: Element) => boolean = () => true): Element | null {
    for (const element of scope.querySelectorAll(selector)) {
        if (accept(element) && reads.isVisible(element)) return element;
    }
    return null;
}

export function scrollOwner(reads: Reads, node: Element, limit: Element | null): Element | null {
    for (let element = node.parentElement; element && element !== (limit ? limit.parentElement : null); element = element.parentElement) {
        const overflow = reads.computed(element, 'overflow-y');
        if ((overflow === 'auto' || overflow === 'scroll') && reads.scrollHeight(element) > reads.clientHeight(element)) return element;
    }
    return null;
}

export function contentWidth(reads: Reads, element: Element): number {
    return reads.clientWidth(element) - (parseFloat(reads.computed(element, 'padding-left')) || 0) -
        (parseFloat(reads.computed(element, 'padding-right')) || 0);
}
