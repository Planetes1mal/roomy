import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Slider as SliderPrimitive } from 'radix-ui';
import { getRangeForUnit, type Range as WidthRange } from '../../../src/shared/settings.ts';
import { motion } from 'motion/react';
import { M, transition } from '@/motion';
import { Switch } from '@/components/ui/switch';
import { Icon } from '@/components/Icon';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
    FONT_RANGE, FONT_STEPS, LINE_HEIGHT_RANGE, PARAGRAPH_RANGE, clamp, has, spacingStepOf,
    type Action, type PopupState, type SiteId, type SpacingStep
} from './model';
import { fill, type Strings } from './strings';

export type Control = 'siteEnabled' | 'textSize' | 'spacing' | 'timeline' | 'dotsTimeline' | 'userFullWidth' | 'codeWrap';
export interface ControlProps { state: PopupState; id: SiteId; t: Strings; dispatch: (action: Action) => void }

export function fits(id: SiteId, control: Control): boolean {
    switch (control) {
        case 'textSize': case 'spacing': case 'userFullWidth': return has(id, 'reading');
        case 'timeline': return has(id, 'navigation');
        case 'dotsTimeline': return has(id, 'dotsTimeline');
        case 'codeWrap': return has(id, 'codeWrap');
        default: return true;
    }
}

interface RangeProps { label: string; value: number; min: number; max: number; step: number; text: string; onChange: (value: number) => void; thumbRef?: React.Ref<HTMLSpanElement> }

export function Range({ label, value, min, max, step, text, onChange, thumbRef }: RangeProps) {
    return (
        <SliderPrimitive.Root data-slot="slider" className="range__slider relative flex w-full touch-none items-center select-none" min={min} max={max} step={step}
            value={[clamp(value, [min, max])]} onValueChange={([next]) => onChange(next)}>
            <SliderPrimitive.Track data-slot="slider-track" className="relative grow overflow-hidden">
                <SliderPrimitive.Range data-slot="slider-range" className="absolute h-full" />
            </SliderPrimitive.Track>
            <SliderPrimitive.Thumb ref={thumbRef} data-slot="slider-thumb" className="block" aria-label={label} aria-valuetext={text} />
        </SliderPrimitive.Root>
    );
}

export function CardSurface({ id }: { id: string | undefined }) {
    if (!id) return null;
    return <motion.span layoutId={id} className="card__surface" aria-hidden transition={transition(M.morph)} />;
}

export function WidthCard({ state, id, t, dispatch, onEdit, focusOnMount, morph }: ControlProps & { onEdit?: (() => void) | undefined; focusOnMount?: boolean; morph?: string | undefined }) {
    const s = state.sites[id];
    const { unit, value } = s.width;
    const range = getRangeForUnit(s, unit);
    const [draft, setDraft] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const thumb = useRef<HTMLSpanElement>(null);
    const chips = useRef<HTMLDivElement>(null);
    const heading = useId();
    useEffect(() => {
        if (!focusOnMount) return;
        const frame = requestAnimationFrame(() => (thumb.current ?? chips.current?.querySelector<HTMLElement>('[data-state="on"]'))?.focus());
        return () => cancelAnimationFrame(frame);
    }, [focusOnMount]);
    const reset = () => { setDraft(null); setError(null); };
    const choose = (next: number | 'original') => {
        reset();
        dispatch({ type: 'width', id, value: next });
    };
    const commit = () => {
        if (draft === null) return;
        const message = invalid(draft, range, t);
        if (message) { setError(message); return; }
        choose(Number(draft));
    };
    const shortcuts = s.presetsByUnit[unit];
    const selected = s.width.on ? shortcuts.find(preset => preset.value === value)?.id ?? '' : 'original';
    const unitText = unit === 'px' ? 'px' : '%';
    return (
        <div role="group" className="card" data-control="width" aria-labelledby={heading}>
            <CardSurface id={morph} />
            <div className="card__head">
                <h2 id={heading}>{t.width}</h2>
                {onEdit && <button type="button" className="textbtn" data-walk="editWidths" onClick={onEdit}>{t.editWidths}<Icon name="chevron" size={14} /></button>}
            </div>
            <div className="readout">
                {s.width.on ? (
                    <label className="figure">
                        <span className="visually-hidden">{t.typeWidth}</span>
                        <input className="figure__input num" inputMode="numeric" value={draft ?? String(value)} aria-invalid={!!error}
                            size={Math.max(2, String(draft ?? value).length)}
                            onChange={event => { setDraft(event.target.value.replace(/[^\d]/g, '')); setError(null); }}
                            onBlur={event => { if (!chips.current?.contains(event.relatedTarget)) commit(); }}
                            onKeyDown={event => { if (event.key === 'Enter') commit(); if (event.key === 'Escape') reset(); }} />
                        <span className="figure__unit" aria-hidden>{unitText}</span>
                    </label>
                ) : <p className="figure figure__off">{t.originalWidth}</p>}
                <ToggleGroup type="single" className="units" value={s.width.on ? unit : ''} aria-label={t.unit}
                    onValueChange={next => {
                        reset();
                        if (next === 'px' || next === 'percent') dispatch({ type: 'unit', id, unit: next });
                    }}>
                    <ToggleGroupItem value="px" className="units__item" data-value="px">px</ToggleGroupItem>
                    <ToggleGroupItem value="percent" className="units__item" data-value="percent">%</ToggleGroupItem>
                </ToggleGroup>
            </div>
            {error && <p className="fielderror" role="alert">{error}</p>}
            {s.width.on ? (
                <div className="range">
                    <span className="range__end num" aria-hidden>{range.min}</span>
                    <Range label={t.width} value={value} min={range.min} max={range.max} step={range.step} text={unit === 'px' ? `${value} px` : `${value}%`} thumbRef={thumb}
                        onChange={choose} />
                    <span className="range__end num" aria-hidden>{range.max}</span>
                </div>
            ) : <p className="hint">{t.originalHint}</p>}
            <ToggleGroup ref={chips} type="single" className="chips" value={selected} aria-label={t.widthShortcuts}
                onValueChange={next => {
                    if (next === 'original') return choose('original');
                    const preset = shortcuts.find(item => item.id === next);
                    if (preset) choose(preset.value);
                    else reset();
                }}>
                <ToggleGroupItem value="original" className="chip" data-value="original">{t.original}</ToggleGroupItem>
                {shortcuts.map(preset => (
                    <ToggleGroupItem key={preset.id} value={preset.id} className="chip num" data-value={preset.value} aria-label={unit === 'px' ? `${preset.value} px` : `${preset.value}%`}>{preset.value}</ToggleGroupItem>
                ))}
            </ToggleGroup>
        </div>
    );
}

export function TextSize({ state, id, t, dispatch }: ControlProps) {
    const s = state.sites[id];
    const label = useId();
    const step = (delta: number) => dispatch({ type: 'site', id, patch: { fontSize: clamp(s.fontSize + delta, [FONT_RANGE.min, FONT_RANGE.max]) } });
    return (
        <div className="control" data-control="textSize" role="group" aria-labelledby={label}>
            <div className="control__head">
                <h3 id={label}>{t.textSize}</h3>
                <span className="stepper">
                    <button type="button" className="iconbtn" aria-label={t.smaller} onClick={() => step(-FONT_RANGE.step)} disabled={s.fontSize <= FONT_RANGE.min}><Icon name="minus" size={14} /></button>
                    <output className="stepper__value num" aria-live="polite">{s.fontSize}%</output>
                    <button type="button" className="iconbtn" aria-label={t.larger} onClick={() => step(FONT_RANGE.step)} disabled={s.fontSize >= FONT_RANGE.max}><Icon name="plus" size={14} /></button>
                </span>
            </div>
            <ToggleGroup type="single" className="chips chips--even" aria-labelledby={label}
                value={FONT_STEPS.includes(s.fontSize) ? String(s.fontSize) : ''}
                onValueChange={next => { if (next) dispatch({ type: 'site', id, patch: { fontSize: Number(next) } }); }}>
                {FONT_STEPS.map(size => <ToggleGroupItem key={size} value={String(size)} className="chip num" data-value={String(size)}>{size}%</ToggleGroupItem>)}
            </ToggleGroup>
        </div>
    );
}

export function Spacing({ state, id, t, dispatch }: ControlProps) {
    const s = state.sites[id];
    const label = useId();
    const current = spacingStepOf(s);
    const steps: (SpacingStep | 'custom')[] = ['original', 'compact', 'tighter', 'custom'];
    return (
        <div className="control" data-control="spacing" role="group" aria-labelledby={label}>
            <h3 id={label}>{t.spacing}</h3>
            <ToggleGroup type="single" className="segment" value={current ?? ''} aria-labelledby={label}
                onValueChange={next => { if (next) dispatch({ type: 'spacing', id, step: next as SpacingStep | 'custom' }); }}>
                {steps.map(step => <ToggleGroupItem key={step} value={step} className="segment__item" data-value={step}>{t.spacingSteps[step]}</ToggleGroupItem>)}
            </ToggleGroup>
            {s.spacingCustom && (
                <div className="custom">
                    <div className="custom__row">
                        <span className="custom__label">{t.lineHeight}</span>
                        <Range label={t.lineHeight} value={s.lineHeight} min={LINE_HEIGHT_RANGE.min} max={LINE_HEIGHT_RANGE.max} step={LINE_HEIGHT_RANGE.step} text={s.lineHeight.toFixed(2)}
                            onChange={v => dispatch({ type: 'site', id, patch: { lineHeight: Number(v.toFixed(2)) } })} />
                        <output className="custom__value num">{s.lineHeight.toFixed(2)}</output>
                    </div>
                    <div className="custom__row">
                        <span className="custom__label">{t.paragraphSpacing}</span>
                        <Range label={t.paragraphSpacing} value={s.paragraphSpacing} min={PARAGRAPH_RANGE.min} max={PARAGRAPH_RANGE.max} step={PARAGRAPH_RANGE.step} text={`${s.paragraphSpacing} px`}
                            onChange={v => dispatch({ type: 'site', id, patch: { paragraphSpacing: v } })} />
                        <output className="custom__value num">{s.paragraphSpacing} px</output>
                    </div>
                </div>
            )}
        </div>
    );
}

export function SwitchRow({ control, label, hint, checked, onChange }: { control: Control; label: ReactNode; hint?: string; checked: boolean; onChange: (value: boolean) => void }) {
    const input = useId();
    const help = useId();
    return (
        <div className="switchrow" data-control={control}>
            <label className="switchrow__label" htmlFor={input}>{label}{hint && <small id={help}>{hint}</small>}</label>
            <Switch id={input} checked={checked} onCheckedChange={onChange} aria-describedby={hint ? help : undefined} />
        </div>
    );
}

export function SiteToggles({ state, id, t, dispatch, controls }: ControlProps & { controls: Control[] }) {
    const s = state.sites[id];
    const rows: { control: Control; label: string; hint: string; checked: boolean; patch: (v: boolean) => object }[] = [
        { control: 'timeline', label: t.timeline, hint: t.timelineHint, checked: s.navigation, patch: v => ({ navigation: v }) },
        { control: 'dotsTimeline', label: t.dotsTimeline, hint: t.dotsTimelineHint, checked: s.dotsTimeline, patch: v => ({ dotsTimeline: v }) },
        { control: 'userFullWidth', label: t.userFullWidth, hint: t.userFullWidthHint, checked: s.userFullWidth, patch: v => ({ userFullWidth: v }) },
        { control: 'codeWrap', label: t.codeWrap, hint: t.codeWrapHint, checked: s.codeWrap, patch: v => ({ codeWrap: v }) }
    ];
    const shown = rows.filter(row => controls.includes(row.control) && fits(id, row.control));
    if (shown.length === 0) return null;
    return (
        <>
            {shown.map(row => (
                <SwitchRow key={row.control} control={row.control} label={row.label} hint={row.hint} checked={row.checked}
                    onChange={v => dispatch({ type: 'site', id, patch: row.patch(v) })} />
            ))}
        </>
    );
}

export function ChromeDialog({ t, hosts, onAnswer }: { t: Strings; hosts: string[]; onAnswer: (allow: boolean) => void }) {
    const title = useId();
    const allow = useRef<HTMLButtonElement>(null);
    useEffect(() => { allow.current?.focus(); }, []);
    return (
        <div className="mockdialog" onKeyDown={event => { if (event.key === 'Escape') onAnswer(false); }}>
            <div className="mockdialog__box" role="dialog" aria-modal="true" aria-labelledby={title} data-walk="chromeDialog">
                <span className="mockdialog__tag">{t.mockTag}</span>
                <p id={title} className="mockdialog__title">{t.dialogTitle}</p>
                <ul className="mockdialog__hosts">{hosts.map(host => <li key={host}>{host}</li>)}</ul>
                <div className="mockdialog__actions">
                    <button type="button" className="mockdialog__btn" onClick={() => onAnswer(false)}>{t.dontAllow}</button>
                    <button ref={allow} type="button" className="mockdialog__btn mockdialog__btn--main" data-walk="allow" onClick={() => onAnswer(true)}>{t.allow}</button>
                </div>
            </div>
        </div>
    );
}

function invalid(draft: string, { min, max, step }: WidthRange, t: Strings): string | null {
    const n = Number(draft);
    if (!draft || n < min || n > max) return fill(t.outside, { min, max });
    if (n % step) return fill(t.rangeInvalid, { step, min, max });
    return null;
}

export function NumberField({ label, value, limits, t, onCommit, index }: { label: string; value: number; limits: WidthRange; t: Strings; onCommit: (v: number) => void; index?: number }) {
    const [draft, setDraft] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const errorId = useId();
    const commit = () => {
        if (draft === null) return;
        const message = invalid(draft, limits, t);
        if (message) { setError(message); return; }
        setError(null); setDraft(null);
        if (Number(draft) !== value) onCommit(Number(draft));
    };
    return (
        <label className="field">
            <span>{label}</span>
            <input className="num" inputMode="numeric" value={draft ?? String(value)} aria-invalid={!!error} aria-describedby={error ? errorId : undefined} data-index={index}
                onChange={event => { setDraft(event.target.value.replace(/[^\d]/g, '')); setError(null); }}
                onBlur={commit} onKeyDown={event => { if (event.key === 'Enter') commit(); }} />
            {error && <small id={errorId} className="fielderror" role="alert">{error}</small>}
        </label>
    );
}
