import type { SiteSettings } from '../shared/codecs.ts';
import { FONT_SIZE_RANGE, getRangeForUnit, switchWidthUnit, type Stored, type Unit } from '../shared/settings.ts';
import { FONT_STEPS, SPACING_STEPS, spacingStep, widthChoice, type SpacingStep, type WidthChoice } from '../ui/model.ts';
import { choiceGroup, h, icon, uid } from '../ui/dom.ts';
import { fill, t } from '../ui/i18n.ts';

export type Edit = (edit: Stored) => void;
export interface Control { el: HTMLElement; update(settings: SiteSettings): void }

const unitText = (unit: Unit) => unit === 'px' ? 'px' : '%';
const widthText = (value: number, unit: Unit) => unit === 'px' ? `${value} px` : `${value}%`;

function setRange(input: HTMLInputElement, min: number, max: number, step: number, value: number, text: string) {
    Object.assign(input, { min: String(min), max: String(max), step: String(step) });
    input.value = String(value);
    input.setAttribute('aria-valuetext', text);
    input.style.setProperty('--fill', `${((value - min) / (max - min || 1)) * 100}%`);
}

function slider(label: string, onInput: (value: number) => void): HTMLInputElement {
    const input = h('input', { type: 'range', class: 'slider', 'aria-label': label });
    input.addEventListener('input', () => onInput(input.valueAsNumber));
    return input;
}

export function widthCard(edit: Edit, onEditShortcuts: () => void): Control {
    const heading = uid('width');
    const errorId = uid('width-error');
    let settings: SiteSettings | null = null;
    let pressing = false;
    const figure = h('input', {
        class: 'figure__input num', inputMode: 'numeric', autocomplete: 'off', 'aria-describedby': errorId, 'aria-label': t('typeWidth'),
        onkeydown: (event: KeyboardEvent) => {
            if (event.key === 'Enter') submit();
            if (event.key === 'Escape') reset();
        },
        onblur: () => submit(),
        oninput: () => {
            figure.value = figure.value.replace(/[^\d]/g, '');
            error.hidden = true;
            figure.removeAttribute('aria-invalid');
        }
    });
    const unitLabel = h('span', { class: 'figure__unit', 'aria-hidden': 'true' });
    const original = h('p', { class: 'figure figure__off' }, t('nativeWidth'));
    const units = choiceGroup<Unit>('units', 'units__item', { 'aria-label': t('unit') }, unit => edit({ widthEnabled: true, ...switchWidthUnit(settings!, unit) }));
    units.update(null, [{ value: 'px', label: 'px' }, { value: 'percent', label: '%' }]);
    const error = h('p', { class: 'fielderror', id: errorId, role: 'alert', hidden: true });
    const range = slider(t('widthLabel'), value => {
        // The slider moves before the field loses the focus. The field must not submit its old text after that.
        figure.value = String(value);
        edit({ chatWidthSetting: { value, unit: settings!.chatWidthSetting.unit } });
    });
    const low = h('span', { class: 'range__end num', 'aria-hidden': 'true' });
    const high = h('span', { class: 'range__end num', 'aria-hidden': 'true' });
    const rangeBox = h('div', { class: 'range' }, low, range, high);
    const hint = h('p', { class: 'hint' }, t('originalHint'));
    const chips = choiceGroup<WidthChoice>('chips', 'chip num', { 'aria-label': t('widthShortcuts') }, choice => {
        if (choice === 'original') edit({ widthEnabled: false });
        else if (typeof choice === 'number') {
            const { unit } = settings!.chatWidthSetting;
            edit({ widthEnabled: true, chatWidthSetting: { unit, value: settings!.presetsByUnit[unit][choice]!.value } });
        }
    });
    const figureBox = h('label', { class: 'figure' }, figure, unitLabel);

    function reset() {
        figure.value = String(settings!.chatWidthSetting.value);
        error.hidden = true;
        figure.removeAttribute('aria-invalid');
    }
    function submit() {
        const current = settings!;
        const { unit, value } = current.chatWidthSetting;
        if (figure.value === String(value)) return reset();
        const typed = Number(figure.value);
        const limits = getRangeForUnit(current, unit);
        let message = '';
        if (!figure.value || typed < limits.min || typed > limits.max) message = fill(t('outside'), { min: limits.min, max: limits.max });
        else if (typed % limits.step) message = fill(t('rangeInvalid'), { step: limits.step, min: limits.min, max: limits.max });
        if (message) {
            // The message pushes the shortcuts down, so a press on one of them finishes first.
            if (pressing) return;
            error.textContent = message;
            error.hidden = false;
            figure.setAttribute('aria-invalid', 'true');
            return;
        }
        edit({ widthEnabled: true, chatWidthSetting: { unit, value: typed } });
    }
    figure.addEventListener('focus', () => {
        const until = new AbortController();
        const options = { capture: true, signal: until.signal };
        const release = () => requestAnimationFrame(() => {
            pressing = false;
            if (document.activeElement === figure) return;
            until.abort();
            if (figure.isConnected && !figureBox.hidden) submit();
        });
        document.addEventListener('pointerdown', () => { pressing = true; }, options);
        document.addEventListener('pointerup', release, options);
        document.addEventListener('pointercancel', release, options);
        // On macOS the native menu keeps the pointerup.
        document.addEventListener('contextmenu', release, options);
        figure.addEventListener('blur', () => { if (!pressing) until.abort(); }, options);
    });

    const el = h('section', { class: 'card', 'aria-labelledby': heading, 'data-control': 'width', 'data-morph': 'card' },
        h('div', { class: 'card__head' }, h('h2', { id: heading }, t('widthLabel')),
            h('button', { type: 'button', class: 'textbtn', 'data-action': 'editShortcuts', onclick: onEditShortcuts }, t('editWidths'), icon('chevron', 14))),
        h('div', { class: 'readout' }, figureBox, original, units.el),
        error, rangeBox, hint, chips.el);

    return {
        el,
        update(next) {
            settings = next;
            const { unit, value } = next.chatWidthSetting;
            const on = next.widthEnabled;
            const limits = getRangeForUnit(next, unit);
            if (document.activeElement !== figure) reset();
            unitLabel.textContent = unitText(unit);
            figureBox.hidden = !on;
            original.hidden = on;
            rangeBox.hidden = !on;
            hint.hidden = on;
            units.update(on ? unit : null);
            setRange(range, limits.min, limits.max, limits.step, value, widthText(value, unit));
            low.textContent = String(limits.min);
            high.textContent = String(limits.max);
            chips.update(widthChoice(next), [
                { value: 'original', label: t('original') },
                ...next.presetsByUnit[unit].map((preset, index) => ({
                    value: index, label: String(preset.value), name: widthText(preset.value, unit), title: preset.name || t(preset.nameKey)
                }))
            ]);
        }
    };
}

export function textCard(edit: Edit): Control {
    const sizeHeading = uid('size');
    const spacingHeading = uid('spacing');
    let settings: SiteSettings | null = null;
    const step = (delta: number) => edit({ messageFontSize: settings!.messageFontSize + delta });
    const smaller = h('button', { type: 'button', class: 'iconbtn', 'aria-label': t('smaller'), onclick: () => step(-FONT_SIZE_RANGE.step) }, icon('minus', 14));
    const larger = h('button', { type: 'button', class: 'iconbtn', 'aria-label': t('larger'), onclick: () => step(FONT_SIZE_RANGE.step) }, icon('plus', 14));
    const value = h('output', { class: 'stepper__value num', 'aria-live': 'polite' });
    const sizes = choiceGroup<number>('chips chips--even', 'chip num', { 'aria-labelledby': sizeHeading }, size => edit({ messageFontSize: size }));
    sizes.update(null, FONT_STEPS.map(size => ({ value: size, label: `${size}%` })));
    const labels: Record<SpacingStep | 'custom', string> = {
        original: t('spacingOriginal'), compact: t('spacingCompact'), tighter: t('spacingTighter'), custom: t('spacingCustom')
    };
    const steps = choiceGroup<SpacingStep | 'custom'>('segment', 'segment__item', { 'aria-labelledby': spacingHeading }, choice => {
        if (choice === 'custom') edit({ messageSpacingCustom: true });
        else edit({ messageSpacingCustom: false, messageCompactness: SPACING_STEPS[choice] });
    });
    steps.update(null, (['original', 'compact', 'tighter', 'custom'] as const).map(choice => ({ value: choice, label: labels[choice] })));
    const lineValue = h('output', { class: 'custom__value num' });
    const line = slider(t('lineHeightLabel'), next => edit({ messageLineHeight: next }));
    const paragraphValue = h('output', { class: 'custom__value num' });
    const paragraph = slider(t('paragraphSpacingLabel'), next => edit({ messageParagraphSpacing: next }));
    const custom = h('div', { class: 'custom' },
        h('div', { class: 'custom__row' }, h('span', { class: 'custom__label' }, t('lineHeightLabel')), line, lineValue),
        h('div', { class: 'custom__row' }, h('span', { class: 'custom__label' }, t('paragraphSpacingLabel')), paragraph, paragraphValue));

    const el = h('section', { class: 'card', 'data-control': 'text' },
        h('div', { class: 'control', role: 'group', 'aria-labelledby': sizeHeading, 'data-control': 'textSize' },
            h('div', { class: 'control__head' }, h('h2', { id: sizeHeading }, t('textSize')),
                h('span', { class: 'stepper' }, smaller, value, larger)),
            sizes.el),
        h('div', { class: 'control', role: 'group', 'aria-labelledby': spacingHeading, 'data-control': 'spacing' },
            h('h2', { id: spacingHeading }, t('spacing')),
            steps.el, custom));

    return {
        el,
        update(next) {
            settings = next;
            const size = next.messageFontSize;
            value.textContent = `${size}%`;
            smaller.disabled = size <= FONT_SIZE_RANGE.min;
            larger.disabled = size >= FONT_SIZE_RANGE.max;
            sizes.update(size);
            const current = spacingStep(next);
            steps.update(current);
            custom.hidden = current !== 'custom';
            lineValue.textContent = next.messageLineHeight.toFixed(2);
            setRange(line, 1.15, 1.8, 0.01, next.messageLineHeight, next.messageLineHeight.toFixed(2));
            paragraphValue.textContent = `${next.messageParagraphSpacing} px`;
            setRange(paragraph, 0, 24, 1, next.messageParagraphSpacing, `${next.messageParagraphSpacing} px`);
        }
    };
}
