import { useEffect, useId, useRef, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RoomyIcon } from '@/components/RoomyIcon';
import { Icon } from '@/components/Icon';
import { ChromeDialog, NumberField, SiteToggles, SwitchRow, fits, type Control } from '@/popup/controls';
import {
    HARD_RANGES, SITES, UI_LANGUAGES, UI_THEMES, UNIT_STEP, VERSION, formatWidth, missingAccess, settingsReport, siteInfo, spacingStepOf,
    type Action, type PopupState, type SiteId, type Unit, type UiLanguage, type UiTheme
} from '@/popup/model';
import type { SiteLang, Theme } from '@/lib/route';
import { STRINGS, fill, helpUrl, names, type Lang, type Strings } from '@/popup/strings';
import '@/styles/settings.css';

export interface SettingsProps {
    lang: Lang;
    state: PopupState;
    dispatch: (action: Action) => void;
    section: string;
    anchor?: string | undefined;
    onSection: (section: string) => void;
    onLang: (lang: SiteLang) => void;
    onTheme: (theme: Theme) => void;
}

const ISSUE_URL = 'https://github.com/Planetes1mal/roomy/issues/new/choose';
const isSite = (section: string): section is SiteId => SITES.some(site => site.id === section);
const SITE_TOGGLES: Control[] = ['timeline', 'dotsTimeline', 'userFullWidth', 'codeWrap'];

export function Settings({ lang, state, dispatch, section, anchor, onSection, onLang, onTheme }: SettingsProps) {
    const t = STRINGS[lang];
    const missing = missingAccess(state);
    const [granted, setGranted] = useState(false);
    const answer = (allow: boolean) => { dispatch({ type: 'answer', allow }); setGranted(allow); };
    const current: string = isSite(section) || section === 'general' || section === 'diagnostics' ? section : 'chatgpt';
    const status = (id: SiteId) => !state.sites[id].granted ? 'access' : state.sites[id].paused ? 'off' : 'on';
    const statusText = { on: t.statusOn, off: t.statusOff, access: t.statusNeedsAccess };
    const bannerText = useId();
    return (
        <div className="settings">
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
                    {isSite(current) && <SitePanel state={state} id={current} t={t} dispatch={dispatch} anchor={anchor} />}
                    {current === 'general' && <General state={state} t={t} dispatch={dispatch} onLang={onLang} onTheme={onTheme} />}
                    {current === 'diagnostics' && <Diagnostics state={state} t={t} />}
                </main>
            </div>
            {state.asking && <ChromeDialog t={t} hosts={state.asking.map(site => siteInfo(site).host)} onAnswer={answer} />}
        </div>
    );
}

function SitePanel({ state, id, t, dispatch, anchor }: { state: PopupState; id: SiteId; t: Strings; dispatch: (action: Action) => void; anchor?: string | undefined }) {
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
                <Widths state={state} id={id} t={t} dispatch={dispatch} focus={anchor === 'widths'} />
            </div>
        </>
    );
}

function Widths({ state, id, t, dispatch, focus }: { state: PopupState; id: SiteId; t: Strings; dispatch: (action: Action) => void; focus: boolean }) {
    const s = state.sites[id];
    const [unit, setUnit] = useState<Unit>(s.width.unit);
    const [status, setStatus] = useState<'' | 'saved' | 'restored'>('');
    const [undo, setUndo] = useState<{ unit: Unit; range: [number, number]; shortcuts: number[] } | null>(null);
    const heading = useId();
    const box = useRef<HTMLElement>(null);
    useEffect(() => {
        if (!focus) return;
        box.current?.scrollIntoView({ block: 'start' });
        box.current?.querySelector<HTMLElement>('[role="tab"][data-state="active"]')?.focus();
    }, [focus]);
    const save = (action: Action) => { dispatch(action); setStatus('saved'); setUndo(null); };
    const restore = () => {
        setUndo({ unit, range: s.ranges[unit], shortcuts: s.shortcuts[unit] });
        dispatch({ type: 'resetWidths', id, unit });
        setStatus('restored');
    };
    const back = () => {
        if (!undo) return;
        dispatch({ type: 'restoreWidths', id, ...undo });
        setUndo(null);
        setStatus('saved');
    };
    return (
        <section ref={box} className="group" data-control="ranges" aria-labelledby={heading} id="widths">
            <div className="group__head">
                <h2 id={heading}>{t.widths}</h2>
                <button type="button" className="textbtn" data-walk="restore" onClick={restore}>{t.restoreDefaults}</button>
            </div>
            <Tabs value={unit} onValueChange={next => { setUnit(next as Unit); setStatus(''); }}>
                <TabsList className="tabs" aria-label={t.widths}>
                    <TabsTrigger value="px" className="tabs__tab">{t.pixels}</TabsTrigger>
                    <TabsTrigger value="percent" className="tabs__tab">{t.percent}</TabsTrigger>
                </TabsList>
                {(['px', 'percent'] as Unit[]).map(tab => {
                    const range = s.ranges[tab];
                    const hard = HARD_RANGES[tab];
                    const step = UNIT_STEP[tab];
                    return (
                        <TabsContent key={tab} value={tab} forceMount hidden={tab !== unit} className="widths">
                            <fieldset className="widths__set">
                                <legend>{t.widthShortcuts}</legend>
                                <div className="fields fields--five">
                                    {s.shortcuts[tab].map((value, index) => (
                                        <NumberField key={`${tab}-${index}`} index={index} label={fill(t.shortcutN, { n: index + 1 })} value={value} limits={range} step={step} t={t}
                                            onCommit={v => save({ type: 'shortcut', id, unit: tab, index, value: v })} />
                                    ))}
                                </div>
                                <p className="hint">{t.rangeHint}</p>
                            </fieldset>
                            <fieldset className="widths__set">
                                <legend>{t.sliderRange}</legend>
                                <div className="fields">
                                    <NumberField label={t.from} value={range[0]} limits={[hard[0], range[1] - step]} step={step} t={t} onCommit={v => save({ type: 'range', id, unit: tab, index: 0, value: v })} />
                                    <NumberField label={t.to} value={range[1]} limits={[range[0] + step, hard[1]]} step={step} t={t} onCommit={v => save({ type: 'range', id, unit: tab, index: 1, value: v })} />
                                </div>
                            </fieldset>
                        </TabsContent>
                    );
                })}
            </Tabs>
            <p className="inline-status" role="status" data-walk="saved">
                {status === 'restored' ? t.restored : status === 'saved' ? t.saved : ''}
                {undo?.unit === unit && <button type="button" className="textbtn" data-walk="undo" onClick={back}>{t.undo}</button>}
            </p>
        </section>
    );
}

const SITE_LANG_OF: Partial<Record<UiLanguage, SiteLang>> = { en: 'en', zh_CN: 'zh-CN', zh_TW: 'zh-TW' };

interface GeneralProps { state: PopupState; t: Strings; dispatch: (action: Action) => void; onLang: (lang: SiteLang) => void; onTheme: (theme: Theme) => void }

function General({ state, t, dispatch, onLang, onTheme }: GeneralProps) {
    const pick = (value: UiLanguage) => {
        dispatch({ type: 'language', value });
        const lang = SITE_LANG_OF[value];
        if (lang) onLang(lang);
    };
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
                            <input type="radio" name="uiLanguage" value={language.id} data-value={SITE_LANG_OF[language.id] ?? language.id}
                                checked={state.uiLanguage === language.id} onChange={() => pick(language.id)} />
                            <span lang={language.id === 'auto' ? undefined : language.id.replace('_', '-')}>{language.name || t.languageAuto}</span>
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
