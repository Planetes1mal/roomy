import { MOTION, flip } from './motion.ts';

type Child = Node | string | null | undefined | false;
type Value = string | number | boolean | null | undefined | ((event: never) => unknown);

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, Value> = {}, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (value === undefined || value === null || value === false) continue;
        if (typeof value === 'function') element.addEventListener(key.slice(2), value as EventListener);
        else if (key === 'class') element.className = String(value);
        else if (key in element && !key.includes('-') && key !== 'list') (element as unknown as Record<string, unknown>)[key] = value;
        else element.setAttribute(key, value === true ? '' : String(value));
    }
    element.append(...children.flat().filter((child): child is Node | string => child !== null && child !== undefined && child !== false));
    return element;
}

let serial = 0;
export function uid(prefix: string): string {
    return `${prefix}-${++serial}`;
}

const SVG = 'http://www.w3.org/2000/svg';
const ICONS = {
    gear: 'M10.53 5.16L10.74 2.58L13.26 2.58L13.47 5.16L15.8 6.12L17.76 4.45L19.55 6.24L17.88 8.2L18.84 10.53L21.42 10.74L21.42 13.26L18.84 13.47L17.88 15.8L19.55 17.76L17.76 19.55L15.8 17.88L13.47 18.84L13.26 21.42L10.74 21.42L10.53 18.84L8.2 17.88L6.24 19.55L4.45 17.76L6.12 15.8L5.16 13.47L2.58 13.26L2.58 10.74L5.16 10.53L6.12 8.2L4.45 6.24L6.24 4.45L8.2 6.12ZM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6Z',
    external: 'M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4',
    chevron: 'm10 7 5 5-5 5',
    minus: 'M6 12h12',
    plus: 'M6 12h12M12 6v12'
} as const;

export function icon(name: keyof typeof ICONS, size = 16): SVGSVGElement {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'icon');
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.append(path);
    return svg;
}

export function toggle(label: string, checked: boolean, onChange: (checked: boolean) => void): HTMLInputElement {
    const input = h('input', { type: 'checkbox', role: 'switch', class: 'switch', id: uid('switch'), 'aria-label': label });
    input.checked = checked;
    input.addEventListener('change', () => onChange(input.checked));
    return input;
}

export interface Choice<T> { value: T; label: string; name?: string; title?: string }
export interface ChoiceGroup<T> { el: HTMLElement; update(selected: T | null, choices?: Choice<T>[]): void }

export function choiceGroup<T>(className: string, itemClass: string, label: Record<string, string>, onPick: (value: T) => void): ChoiceGroup<T> {
    const el = h('div', { role: 'radiogroup', class: className, ...label });
    const mark = h('span', { class: 'choice__mark', 'aria-hidden': 'true' });
    let values: T[] = [];
    let built = '';
    let shown: T | null = null;
    const buttons = () => [...el.children] as HTMLButtonElement[];
    const pick = (index: number) => {
        const value = values[index];
        if (value === undefined) return;
        onPick(value);
        buttons()[index]?.focus();
    };
    el.addEventListener('keydown', event => {
        const index = buttons().indexOf(document.activeElement as HTMLButtonElement);
        if (index === -1) return;
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        pick((index + step + values.length) % values.length);
    });
    return {
        el,
        update(selected, choices) {
            const from = selected !== shown && mark.isConnected ? mark.getBoundingClientRect() : null;
            const next = choices ? JSON.stringify(choices) : built;
            if (choices && next !== built) {
                built = next;
                values = choices.map(choice => choice.value);
                el.replaceChildren(...choices.map((choice, index) => h('button', {
                    type: 'button', role: 'radio', class: itemClass, 'aria-label': choice.name, title: choice.title,
                    'data-value': String(choice.value), onclick: () => pick(index)
                }, h('span', { class: 'choice__label' }, choice.label))));
            }
            const current = values.findIndex(value => value === selected);
            buttons().forEach((button, index) => {
                button.setAttribute('aria-checked', String(index === current));
                button.tabIndex = index === (current === -1 ? 0 : current) ? 0 : -1;
            });
            const chosen = buttons()[current];
            if (!chosen) {
                shown = null;
                mark.remove();
                return;
            }
            if (mark.parentElement !== chosen) chosen.prepend(mark);
            if (selected !== shown) flip(mark, from, MOTION.indicator);
            shown = selected;
        }
    };
}

export function announce(text: string) {
    const region = document.getElementById('announce')!;
    region.textContent = '';
    setTimeout(() => { region.textContent = text; }, 50);
}

const FAMILIES: Record<string, string[]> = {
    'zh-CN': ['Funnel Sans', 'Funnel Display', 'Roomy Noto Sans SC'],
    'zh-TW': ['Funnel Sans', 'Funnel Display', 'Roomy Noto Sans TC']
};

export async function loadFonts(): Promise<void> {
    const families = FAMILIES[document.documentElement.lang] ?? ['Funnel Sans', 'Funnel Display'];
    await Promise.allSettled([...document.fonts].filter(face => families.includes(face.family.replace(/"/g, ''))).map(face => face.load()));
}
