import { ATTRIBUTES, GRID, type LegacyMarkers } from '../../shared/markers.ts';

export type Priority = '' | 'important';
export type Declaration = { readonly value: string; readonly priority: Priority };
export type MutablePlan = Map<HTMLElement, Map<string, Declaration>>;
export type StylePlan = ReadonlyMap<HTMLElement, ReadonlyMap<string, Declaration>>;
export type AttributePlan = ReadonlyMap<Element, ReadonlyMap<string, string>>;
export type Retain = 'replace' | 'keep';
export type NativeLayer = 'width' | 'reading' | 'grid';

export interface Writes {
    styles(group: string, plan: StylePlan, retain?: Retain): void;
    attributes(group: string, plan: AttributePlan, retain?: Retain): void;
    release(group: string): void;
    toggleClass(element: Element, name: string, on: boolean): void;
    attribute(element: Element, name: string, value: string | null): void;
    sweep(markers: LegacyMarkers): void;
    refresh(group: string): void;
}

export type Ledger = {
    readonly writes: Writes;
    open(): void;
    close(): void;
    applied(element: Element, property: string): string | null;
    native<T>(sample: () => T, layer: NativeLayer): T;
    discard(): void;
    disconnect(): void;
};

type StyleEntry = {
    readonly group: string;
    readonly original: string;
    readonly originalPriority: string;
    planned: Declaration;
    applied: string;
    appliedPriority: string;
};

type AttributeEntry = { readonly group: string; readonly original: string | null; applied: string };

type Owned = { styles: Map<string, StyleEntry>; attributes: Map<string, AttributeEntry> };

export const plain = (value: string): Declaration => ({ value, priority: '' });

export function put(plan: MutablePlan, element: Element, property: string, declaration: Declaration) {
    if (!(element instanceof HTMLElement)) return;
    let declarations = plan.get(element);
    if (!declarations) {
        declarations = new Map();
        plan.set(element, declarations);
    }
    declarations.set(property, declaration);
}

export function createLedger(onDrift: () => void): Ledger {
    let open = false;
    let adopting = false;
    const owned = new Map<Element, Owned>();
    const groups = new Map<string, Set<Element>>();
    const ownedBy = (element: Element) => {
        let entry = owned.get(element);
        if (!entry) {
            entry = { styles: new Map(), attributes: new Map() };
            owned.set(element, entry);
        }
        return entry;
    };
    const membersOf = (group: string) => {
        let members = groups.get(group);
        if (!members) {
            members = new Set();
            groups.set(group, members);
        }
        return members;
    };
    const holds = (element: HTMLElement, entry: StyleEntry) => (property: string) =>
        element.style.getPropertyValue(property) === entry.applied && element.style.getPropertyPriority(property) === entry.appliedPriority;
    const drifted = (element: Element) => {
        const entries = owned.get(element)?.styles;
        if (!entries || !(element instanceof HTMLElement)) return false;
        for (const [property, entry] of entries) if (!holds(element, entry)(property)) return true;
        return false;
    };
    const drift = new MutationObserver(records => {
        if (records.some(record => drifted(record.target as Element))) onDrift();
    });
    drift.observe(document, { attributes: true, attributeFilter: ['style'], subtree: true });
    const guard = () => {
        if (!open) throw new Error('Roomy: DOM write outside the write phase');
    };
    const claim = (current: { readonly group: string } | undefined, group: string, element: Element, name: string) => {
        if (current && current.group !== group) {
            throw new Error(`Roomy: ${name} on <${element.localName}> belongs to ${current.group}, not ${group}`);
        }
    };
    const releaseStyle = (element: HTMLElement, property: string, entry: StyleEntry) => {
        if (!holds(element, entry)(property)) return;
        if (entry.original) element.style.setProperty(property, entry.original, entry.originalPriority);
        else element.style.removeProperty(property);
    };
    const releaseAttribute = (element: Element, name: string, entry: AttributeEntry) => {
        if (element.getAttribute(name) !== entry.applied) return;
        if (entry.original === null) element.removeAttribute(name);
        else element.setAttribute(name, entry.original);
    };
    const assignStyle = (group: string, element: HTMLElement, property: string, declaration: Declaration) => {
        const entries = ownedBy(element).styles;
        let entry = entries.get(property);
        claim(entry, group, element, property);
        const current = entry !== undefined && holds(element, entry)(property);
        if (current && entry!.planned.value === declaration.value && entry!.planned.priority === declaration.priority) return;
        const { style } = element;
        if (!current || !entry) {
            const originalPriority = style.getPropertyPriority(property);
            const leftover = adopting && originalPriority === 'important' && declaration.priority === 'important';
            entry = { group, original: leftover ? '' : style.getPropertyValue(property), originalPriority: leftover ? '' : originalPriority,
                planned: declaration, applied: '', appliedPriority: '' };
            entries.set(property, entry);
        }
        style.setProperty(property, declaration.value, declaration.priority);
        entry.planned = declaration;
        entry.applied = style.getPropertyValue(property);
        entry.appliedPriority = style.getPropertyPriority(property);
    };
    const assignAttribute = (group: string, element: Element, name: string, value: string) => {
        const entries = ownedBy(element).attributes;
        let entry = entries.get(name);
        claim(entry, group, element, name);
        const now = element.getAttribute(name);
        if (entry && now === entry.applied && entry.applied === value) return;
        if (!entry || now !== entry.applied) {
            entry = { group, original: now, applied: value };
            entries.set(name, entry);
        }
        if (now !== value) element.setAttribute(name, value);
        entry.applied = value;
    };
    const releaseStyles = (group: string, element: Element, keep: ReadonlyMap<string, unknown> | null) => {
        const entry = owned.get(element);
        if (!entry) return;
        for (const [property, style] of entry.styles) {
            if (style.group !== group || keep?.has(property)) continue;
            releaseStyle(element as HTMLElement, property, style);
            entry.styles.delete(property);
        }
        if (!entry.styles.size && !entry.attributes.size) owned.delete(element);
    };
    const releaseAttributes = (group: string, element: Element, keep: ReadonlyMap<string, unknown> | null) => {
        const entry = owned.get(element);
        if (!entry) return;
        for (const [name, attribute] of entry.attributes) {
            if (attribute.group !== group || keep?.has(name)) continue;
            releaseAttribute(element, name, attribute);
            entry.attributes.delete(name);
        }
        if (!entry.styles.size && !entry.attributes.size) owned.delete(element);
    };
    const holdsGroup = (group: string, element: Element) => {
        const entry = owned.get(element);
        if (!entry) return false;
        for (const style of entry.styles.values()) if (style.group === group) return true;
        for (const attribute of entry.attributes.values()) if (attribute.group === group) return true;
        return false;
    };
    const update = <E extends Element, V>(group: string, plan: ReadonlyMap<E, ReadonlyMap<string, V>>, retain: Retain,
        release: typeof releaseStyles, assign: (group: string, element: E, name: string, value: V) => void) => {
        guard();
        const members = membersOf(group);
        if (retain === 'replace') {
            for (const element of members) {
                release(group, element, plan.get(element as E) ?? null);
                if (!holdsGroup(group, element)) members.delete(element);
            }
        }
        for (const [element, values] of plan) {
            for (const [name, value] of values) assign(group, element, name, value);
            members.add(element);
        }
    };
    const writes: Writes = {
        styles: (group, plan, retain = 'replace') => update(group, plan, retain, releaseStyles, assignStyle),
        attributes: (group, plan, retain = 'replace') => update(group, plan, retain, releaseAttributes, assignAttribute),
        release(group) {
            guard();
            const members = groups.get(group);
            if (!members) return;
            for (const element of members) {
                releaseStyles(group, element, null);
                releaseAttributes(group, element, null);
            }
            groups.delete(group);
        },
        toggleClass(element, name, on) {
            guard();
            if (element.classList.contains(name) !== on) element.classList.toggle(name, on);
        },
        attribute(element, name, value) {
            guard();
            if (element.getAttribute(name) === value) return;
            if (value === null) element.removeAttribute(name);
            else element.setAttribute(name, value);
        },
        sweep(markers) {
            guard();
            adopting = true;
            const root = document.documentElement;
            for (const name of markers.rootClasses) root.classList.remove(name);
            for (const name of markers.bodyClasses) document.body?.classList.remove(name);
            for (const name of markers.rootProperties) root.style.removeProperty(name);
            for (const name of markers.attributes) {
                for (const element of document.querySelectorAll(`[${name}]`)) element.removeAttribute(name);
            }
            for (const element of document.querySelectorAll<HTMLElement>('[style*="--w"]')) {
                for (const name of markers.nodeProperties) element.style.removeProperty(name);
            }
        },
        refresh(group) {
            guard();
            for (const element of groups.get(group) ?? []) {
                for (const [property, entry] of [...owned.get(element)?.styles ?? []]) {
                    if (entry.group === group) assignStyle(group, element as HTMLElement, property, entry.planned);
                }
            }
        }
    };
    return {
        writes,
        open() {
            open = true;
        },
        close() {
            open = false;
        },
        applied(element, property) {
            const entry = owned.get(element)?.styles.get(property);
            if (!entry || !(element instanceof HTMLElement) || !holds(element, entry)(property)) return null;
            return entry.planned.value;
        },
        native(sample, layer) {
            const root = document.documentElement;
            const reading = layer === 'reading' ? root.getAttribute(ATTRIBUTES.reading) : null;
            const full = layer === 'reading' ? root.getAttribute(ATTRIBUTES.full) : null;
            const mark = layer === 'width' ? ATTRIBUTES.width : layer === 'grid' ? GRID : null;
            const owners = mark ? [...document.querySelectorAll(`[${mark}]`)].map(element => [element, element.getAttribute(mark)!] as const) : [];
            if (reading !== null) root.removeAttribute(ATTRIBUTES.reading);
            if (full !== null) root.removeAttribute(ATTRIBUTES.full);
            for (const [element] of owners) element.removeAttribute(mark!);
            try {
                return sample();
            } finally {
                if (reading !== null) root.setAttribute(ATTRIBUTES.reading, reading);
                if (full !== null) root.setAttribute(ATTRIBUTES.full, full);
                for (const [element, value] of owners) element.setAttribute(mark!, value);
            }
        },
        discard() {
            adopting = false;
            drift.takeRecords();
            for (const [group, members] of groups) {
                const measuredOnce = group === 'reading';
                for (const element of members) {
                    if (element.isConnected) continue;
                    members.delete(element);
                    if (!measuredOnce) {
                        releaseStyles(group, element, null);
                        releaseAttributes(group, element, null);
                        continue;
                    }
                    const entry = owned.get(element);
                    if (!entry) continue;
                    for (const [property, style] of entry.styles) if (style.group === group) entry.styles.delete(property);
                    for (const [name, attribute] of entry.attributes) if (attribute.group === group) entry.attributes.delete(name);
                    if (!entry.styles.size && !entry.attributes.size) owned.delete(element);
                }
            }
        },
        disconnect() {
            drift.disconnect();
        }
    };
}
