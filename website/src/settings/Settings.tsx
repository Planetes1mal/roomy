import { useEffect, useId, useReducer, useRef, useState } from 'react';
import { DEFAULTS, PERCENT_RANGE, PX_RANGE, getDefaultPresetsForUnit, getRangeForUnit, type Preset, type Range, type WidthFields, type WidthSetting } from '../../../src/shared/settings.ts';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RoomyIcon } from '@/components/RoomyIcon';
import { Icon } from '@/components/Icon';
import { ChromeDialog, NumberField, SiteToggles, SwitchRow, fits, type Control, type ControlProps } from '@/popup/controls';
import {
    SITES, UI_LANGUAGES, UI_THEMES, VERSION, formatWidth, missingAccess, settingsReport, siteInfo, spacingStepOf,
    type Action, type PopupState, type SiteId, type Unit, type UiTheme
} from '@/popup/model';
import type { Theme } from '@/lib/route';
import { STRINGS, fill, helpUrl, localeOf, names, type Lang, type Strings } from '@/popup/strings';
import '@/styles/settings.css';

export interface SettingsProps {
    lang: Lang;
    state: PopupState;
    dispatch: (action: Action) => void;
    section: string;
    anchor?: string | undefined;
    onSection: (section: string) => void;
    onTheme: (theme: Theme) => void;
}

const ISSUE_URL = 'https://github.com/Planetes1mal/roomy/issues/new/choose';
const isSite = (section: string): section is SiteId => SITES.some(site => site.id === section);
const SITE_TOGGLES: Control[] = ['timeline', 'dotsTimeline', 'userFullWidth', 'codeWrap'];

export function Settings({ lang, state, dispatch, section, anchor, onSection, onTheme }: SettingsProps) {
    const t = STRINGS[lang];
    const missing = missingAccess(state);
    const [granted, setGranted] = useState(false);
    const editor = useWidthEditor();
    const answer = (allow: boolean) => { dispatch({ type: 'answer', allow }); setGranted(allow); };
    const current: string = isSite(section) || section === 'general' || section === 'diagnostics' ? section : 'chatgpt';
    const status = (id: SiteId) => !state.sites[id].granted ? 'access' : state.sites[id].paused ? 'off' : 'on';
    const statusText = { on: t.statusOn, off: t.statusOff, access: t.statusNeedsAccess };
    const bannerText = useId();
    return (
        <div className="settings" lang={lang}>
            <header className="settings__bar">
                <span className="settings__brand"><RoomyIcon size={28} padded />{t.settingsTitle}</span>
                <span className="settings__meta">
                    <span className="num">{fill(t.version, { v: VERSION })}</span>
                    <a href={helpUrl(lang)} target="_blank" rel="noreferrer">{t.helpLink}<Icon name="external" size={13} /><span className="visually-hidden"> {t.newTab}</span></a>
                </span>
            </header>
            {missing.length > 0 ? (
                <div className="settings__banner" data-control="access" role="region" aria-labelledby={bannerText}>
                    <p id={bannerText}>{fill(missing.length === 1 ? t.bannerOne : t.banner, { names: names(missing.map(site => site.name), lang) })}</p>
                    {state.denied && <p className="fielderror" role="status">{t.denied}</p>}
                    <button type="button" className="btn" data-walk="grant" onClick={() => dispatch({ type: 'ask' })}>{t.grantAll}</button>
                </div>
            ) : granted && <p className="settings__banner settings__banner--done" role="status">{t.allOn}</p>}
            <div className="settings__main">
                <nav className="settings__nav" aria-label={t.sections}>
                    <h2 className="settings__group">{t.sitesNav}</h2>
                    <ul>
                        {SITES.map(site => (
                            <li key={site.id}>
                                <button type="button" className="navitem" aria-current={current === site.id ? 'page' : undefined} data-section={site.id} onClick={() => onSection(site.id)}>
                                    <span>{site.name}</span>
                                    <span className="navitem__status" data-status={status(site.id)}>{statusText[status(site.id)]}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                    <ul className="settings__nav-end">
                        <li><button type="button" className="navitem" aria-current={current === 'general' ? 'page' : undefined} data-section="general" onClick={() => onSection('general')}>{t.general}</button></li>
                        <li><button type="button" className="navitem" aria-current={current === 'diagnostics' ? 'page' : undefined} data-section="diagnostics" onClick={() => onSection('diagnostics')}>{t.diagnostics}</button></li>
                    </ul>
                </nav>
                <main className="settings__panel" key={current}>
                    {isSite(current) && <SitePanel state={state} id={current} t={t} dispatch={dispatch} focus={anchor === 'widths'} editor={editor} />}
                    {current === 'general' && <General state={state} t={t} dispatch={dispatch} onTheme={onTheme} />}
                    {current === 'diagnostics' && <Diagnostics state={state} t={t} />}
                </main>
            </div>
            {state.asking && <ChromeDialog t={t} hosts={state.asking.map(site => siteInfo(site).host)} onAnswer={answer} />}
        </div>
    );
}

type SitePanelProps = ControlProps & { focus: boolean; editor: ReturnType<typeof useWidthEditor> };

function SitePanel(props: SitePanelProps) {
    const { state, id, t, dispatch } = props;
    const info = siteInfo(id);
    const s = state.sites[id];
    const popupValues = [
        `${t.width} ${formatWidth(s, t.original)}`,
        fits(id, 'textSize') && `${t.textSize} ${s.fontSize}%`,
        fits(id, 'spacing') && `${t.spacing} ${t.spacingSteps[spacingStepOf(s) ?? 'custom']}`
    ].filter(Boolean);
    return (
        <>
            <div className="panel__head">
                <h1>{info.name}</h1>
                <a className="panel__link" href={info.url} target="_blank" rel="noreferrer">{fill(t.openSite, { host: info.host })}<Icon name="external" size={13} /><span className="visually-hidden"> {t.newTab}</span></a>
            </div>
            <p className="panel__popup"><span>{t.inPopup}</span>{popupValues.map(value => <span key={String(value)} className="tag num">{value}</span>)}</p>
            {!s.granted && <p className="notice" data-kind="info"><span>{fill(t.needsAccessSite, { site: info.name })}</span></p>}
            <div className="panel__groups">
                <section className="group">
                    <SwitchRow control="siteEnabled" label={fill(t.siteOn, { site: info.name })} hint={t.siteSwitchHint} checked={!s.paused}
                        onChange={on => dispatch({ type: 'site', id, patch: { paused: !on } })} />
                    <SiteToggles state={state} id={id} t={t} dispatch={dispatch} controls={SITE_TOGGLES} />
                </section>
                <Widths {...props} />
            </div>
        </>
    );
}

type WidthSnapshot = { range: Range; presets: Preset[]; width: WidthSetting };

function useWidthEditor() {
    const [unit, setUnit] = useState<Unit>();
    const [undo, setUndo] = useState<Partial<Record<`${SiteId}:${Unit}`, WidthSnapshot>>>({});
    return { unit, setUnit, undo, setUndo };
}

function Widths({ state, id, t, dispatch, focus, editor }: SitePanelProps) {
    const s = state.sites[id];
    const unit = editor.unit ?? s.width.unit;
    const key = `${id}:${unit}` as const;
    const saved = editor.undo[key];
    const [status, setStatus] = useState<'' | 'saved' | 'restored'>('');
    const [revision, resetFields] = useReducer(n => n + 1, 0);
    const range = getRangeForUnit(s, unit);
    const hard = unit === 'px' ? PX_RANGE : PERCENT_RANGE;
    const [from, to] = unit === 'px' ? ['widthMin', 'widthMax'] as const : ['widthPercentMin', 'widthPercentMax'] as const;
    const presets = s.presetsByUnit[unit];
    const heading = useId();
    const box = useRef<HTMLElement>(null);
    useEffect(() => {
        if (!focus) return;
        box.current?.scrollIntoView({ block: 'start' });
        box.current?.querySelector<HTMLElement>('[role="tab"][data-state="active"]')?.focus();
    }, [focus]);
    const apply = (patch: Partial<WidthFields>) => dispatch({ type: 'widthSettings', id, patch });
    const save = (patch: Partial<WidthFields>) => {
        apply(patch);
        setStatus('saved');
        editor.setUndo({ ...editor.undo, [key]: undefined });
    };
    const restore = () => {
        const defaults = getRangeForUnit(DEFAULTS, unit);
        editor.setUndo({ ...editor.undo, [key]: { range, presets, width: s.width } });
        apply({ [from]: defaults.min, [to]: defaults.max, presetsByUnit: { ...s.presetsByUnit, [unit]: getDefaultPresetsForUnit(unit) } });
        resetFields();
        setStatus('restored');
    };
    const back = () => {
        if (!saved) return;
        resetFields();
        save({
            [from]: saved.range.min, [to]: saved.range.max,
            presetsByUnit: { ...s.presetsByUnit, [unit]: saved.presets },
            ...(saved.width.unit === unit && { chatWidthSetting: saved.width })
        });
        box.current?.querySelector<HTMLButtonElement>('[data-walk="restore"]')?.focus();
    };
    const shortcut = (index: number, value: number) => {
        const next = presets.map((preset, i) => i === index ? { ...preset, value } : preset);
        save({ presetsByUnit: { ...s.presetsByUnit, [unit]: next } });
    };
    return (
        <section ref={box} className="group" data-control="ranges" aria-labelledby={heading} id="widths">
            <div className="group__head">
                <h2 id={heading}>{t.widths}</h2>
                <button type="button" className="textbtn" data-walk="restore" onClick={restore}>{t.restoreDefaults}</button>
            </div>
            <Tabs value={unit} onValueChange={next => { if (next === 'px' || next === 'percent') editor.setUnit(next); setStatus(''); }}>
                <TabsList className="tabs" aria-label={t.widths}>
                    <TabsTrigger value="px" className="tabs__tab">{t.pixels}</TabsTrigger>
                    <TabsTrigger value="percent" className="tabs__tab">{t.percent}</TabsTrigger>
                </TabsList>
                <TabsContent key={`${unit}-${revision}`} value={unit} className="widths">
                    <fieldset className="widths__set">
                        <legend>{t.widthShortcuts}</legend>
                        <div className="fields fields--five">
                            {presets.map((preset, index) => (
                                <NumberField key={preset.id} index={index} label={fill(t.shortcutN, { n: index + 1 })} value={preset.value} limits={range} t={t}
                                    onCommit={value => shortcut(index, value)} />
                            ))}
                        </div>
                        <p className="hint">{t.rangeHint}</p>
                    </fieldset>
                    <fieldset className="widths__set">
                        <legend>{t.sliderRange}</legend>
                        <div className="fields">
                            <NumberField label={t.from} value={range.min} limits={{ ...hard, max: range.max - range.step }} t={t} onCommit={value => save({ [from]: value })} />
                            <NumberField label={t.to} value={range.max} limits={{ ...hard, min: range.min + range.step }} t={t} onCommit={value => save({ [to]: value })} />
                        </div>
                    </fieldset>
                </TabsContent>
            </Tabs>
            <p className="inline-status" role="status" data-walk="saved">
                {status === 'restored' ? t.restored : status === 'saved' ? t.saved : ''}
                {saved && <button type="button" className="textbtn" data-walk="undo" onClick={back}>{t.undo}</button>}
            </p>
        </section>
    );
}

interface GeneralProps { state: PopupState; t: Strings; dispatch: (action: Action) => void; onTheme: (theme: Theme) => void }

function General({ state, t, dispatch, onTheme }: GeneralProps) {
    const pickTheme = (value: UiTheme) => {
        dispatch({ type: 'theme', value });
        onTheme(value === 'auto' ? matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light' : value);
    };
    return (
        <>
            <div className="panel__head"><h1>{t.general}</h1></div>
            <div className="panel__groups">
                <fieldset className="group radios" data-control="language">
                    <legend>{t.language}</legend>
                    {UI_LANGUAGES.map(language => (
                        <label key={language.id} className="radio">
                            <input type="radio" name="uiLanguage" value={language.id} data-value={language.id === 'auto' ? 'auto' : localeOf(language.id)}
                                checked={state.uiLanguage === language.id} onChange={() => dispatch({ type: 'language', value: language.id })} />
                            <span lang={language.id === 'auto' ? undefined : localeOf(language.id)}>{language.name || t.languageAuto}</span>
                        </label>
                    ))}
                    <p className="hint">{t.languageNote}</p>
                </fieldset>
                <fieldset className="group radios" data-control="theme">
                    <legend>{t.appearance}</legend>
                    {UI_THEMES.map(theme => (
                        <label key={theme} className="radio">
                            <input type="radio" name="uiTheme" value={theme} checked={state.uiTheme === theme} onChange={() => pickTheme(theme)} />
                            <span>{t.themes[theme]}</span>
                        </label>
                    ))}
                </fieldset>
            </div>
        </>
    );
}

function Diagnostics({ state, t }: { state: PopupState; t: Strings }) {
    return (
        <>
            <div className="panel__head"><h1>{t.diagnostics}</h1></div>
            <ReportCard state={state} t={t} />
        </>
    );
}

export function ReportCard({ state, t }: { state: PopupState; t: Strings }) {
    const [report, setReport] = useState<string | null>(null);
    const [message, setMessage] = useState('');
    const area = useRef<HTMLTextAreaElement>(null);
    const label = useId();
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(report ?? '');
            setMessage(t.copied);
        } catch {
            setMessage(t.copyFallback);
            area.current?.focus();
            area.current?.select();
        }
    };
    return (
        <section className="group" data-control="diagnostics" aria-labelledby={label}>
            <h2 id={label}>{t.reportTitle}</h2>
            <p className="panel__text">{t.reportBody}</p>
            <div className="report__actions">
                <button type="button" className="btn" onClick={() => { setReport(settingsReport(state)); setMessage(t.reportReady); }}>{t.createReport}</button>
                {report && <button type="button" className="btn btn--quiet" onClick={copy}>{t.copyReport}</button>}
                {report && <a className="textbtn" href={ISSUE_URL} target="_blank" rel="noreferrer">{t.newIssue}<Icon name="external" size={13} /><span className="visually-hidden"> {t.newTab}</span></a>}
            </div>
            <p className="inline-status" role="status">{message}</p>
            {report && <label className="report"><span className="visually-hidden">{t.reportLabel}</span><textarea ref={area} readOnly value={report} rows={14} /></label>}
        </section>
    );
}
