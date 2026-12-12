import { useEffect, useId, useReducer, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { M, transition } from '@/motion';
import { Fold } from '@/motion/Fold';
import { Switch } from '@/components/ui/switch';
import { RoomyIcon } from '@/components/RoomyIcon';
import { Icon } from '@/components/Icon';
import { CardSurface, ChromeDialog, Spacing, TextSize, WidthCard, fits } from './controls';
import { SITES, freshSites, initialState, missingAccess, pageStateOf, reduce, siteInfo, type Action, type PageState, type PopupState, type SiteId } from './model';
import { STRINGS, fill, helpUrl, names, type Lang, type Strings } from './strings';

export type OpenSettings = (section: string, anchor?: string) => void;

export interface PopupProps {
    lang: Lang;
    initial?: PopupState;
    state?: PopupState;
    dispatch?: (action: Action) => void;
    onState?: (state: PopupState) => void;
    onSettings?: OpenSettings;
    widthOnly?: boolean;
}

export function Popup({ lang, initial, state: shared, dispatch: sharedDispatch, onState, onSettings, widthOnly }: PopupProps) {
    const [own, ownDispatch] = useReducer(reduce, initial ?? initialState());
    const state = shared ?? own;
    const dispatch = sharedDispatch ?? ownDispatch;
    const [focusWidth, setFocusWidth] = useState(false);
    useEffect(() => { onState?.(state); }, [state, onState]);
    const t = STRINGS[lang];
    const view = pageStateOf(state);
    const id = state.current ?? state.site;
    const body = useRef<HTMLDivElement>(null);
    const answer = (allow: boolean) => {
        dispatch({ type: 'answer', allow });
        if (allow) setFocusWidth(true);
        else body.current?.querySelector<HTMLButtonElement>('[data-walk="grant"]')?.focus();
    };
    const morph = useId();
    const props: Body = { state, id, t, dispatch, view, lang, onSettings, focusWidth, morph };
    const group = view === 'pageOutdated' || view === 'layoutUnknown' ? 'ready' : view;

    if (widthOnly) {
        return (
            <div className="popup" data-width-only>
                <Header state={state} id={id} t={t} view={view} showSwitch={false} dispatch={dispatch} />
                <div className="popup__body"><WidthCard state={state} id={id} t={t} dispatch={dispatch} /></div>
            </div>
        );
    }

    return (
        <div className="popup" data-view={view} data-asking={state.asking ? true : undefined}>
            <Header state={state} id={id} t={t} view={view} showSwitch={view !== 'needsAccess' && view !== 'unsupportedPage'} dispatch={dispatch} />
            <div className="popup__body" ref={body}>
                <Fold group={group}>
                    {group === 'needsAccess' && <Grant {...props} only={id} title={fill(t.accessTitle, { site: siteInfo(id).name })} />}
                    {group === 'unsupportedPage' && <Unsupported {...props} />}
                    {group === 'off' && <p className="offline" role="status">{fill(t.offCollapsed, { site: siteInfo(id).name })}</p>}
                    {group === 'ready' && <Controls {...props} />}
                </Fold>
            </div>
            <footer className="popup__foot">
                <button type="button" className="footlink" data-walk="settings" onClick={() => onSettings?.(view === 'unsupportedPage' ? 'general' : id)}>
                    <Icon name="gear" size={15} />{t.settings}
                </button>
                <a className="footlink" href={helpUrl(lang)} target="_blank" rel="noreferrer">
                    {t.help}<Icon name="external" size={13} /><span className="visually-hidden"> {t.newTab}</span>
                </a>
            </footer>
            <AnimatePresence>
                {state.asking && (
                    <motion.div key="dialog" className="mockdialog__layer"
                        initial={{ opacity: 0 }} animate={{ opacity: 1, transition: transition(M.dialog.in) }} exit={{ opacity: 0, transition: transition(M.dialog.out) }}>
                        <ChromeDialog t={t} hosts={state.asking.map(site => siteInfo(site).host)} onAnswer={answer} />
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

interface Body {
    state: PopupState; id: SiteId; t: Strings; dispatch: (action: Action) => void; view: PageState; lang: Lang;
    onSettings?: OpenSettings | undefined; focusWidth: boolean; morph?: string;
}

function Header({ state, id, t, view, showSwitch, dispatch }: { state: PopupState; id: SiteId; t: Strings; view: PageState; showSwitch: boolean; dispatch: (action: Action) => void }) {
    const info = siteInfo(id);
    const s = state.sites[id];
    const input = useId();
    if (view === 'unsupportedPage') {
        return <header className="popup__bar"><span className="brand"><RoomyIcon size={24} padded />Roomy</span></header>;
    }
    return (
        <header className="popup__bar">
            <RoomyIcon size={24} padded />
            {showSwitch ? (
                <div className="siteswitch" data-control="siteEnabled">
                    <label htmlFor={input} className="sitename">
                        <span className="sitename__name">{fill(t.siteOn, { site: info.name })}</span>
                        <span className="sitename__host">{info.host}</span>
                    </label>
                    <Switch id={input} checked={!s.paused} onCheckedChange={on => dispatch({ type: 'site', id, patch: { paused: !on } })} />
                </div>
            ) : (
                <div className="sitename">
                    <span className="sitename__name">{info.name}</span>
                    <span className="sitename__host">{info.host}</span>
                </div>
            )}
        </header>
    );
}

function Grant({ state, t, dispatch, title, compact, morph, only }: Body & { title: string; compact?: boolean; only?: SiteId }) {
    const heading = useId();
    return (
        <div role="group" className={compact ? 'card grant grant--compact' : 'card grant'} data-control="access" aria-labelledby={heading}>
            {!compact && <CardSurface id={morph} />}
            <h2 id={heading}>{title}</h2>
            {!compact && <p>{t.accessBody}</p>}
            {state.denied && <p className="fielderror" role="status">{t.denied}</p>}
            {only ? (
                <div className="grant__actions">
                    <button type="button" className="btn" data-walk="grant" onClick={() => dispatch({ type: 'ask' })}>{t.grantAll}</button>
                    <button type="button" className="textbtn" data-walk="grantSite" onClick={() => dispatch({ type: 'ask', only })}>{t.grantSite}</button>
                </div>
            ) : <button type="button" className={compact ? 'btn btn--small' : 'btn'} data-walk="grant" onClick={() => dispatch({ type: 'ask' })}>{t.grantAll}</button>}
        </div>
    );
}

function Unsupported(props: Body) {
    const { state, t } = props;
    const missing = missingAccess(state);
    const heading = useId();
    const status = (id: SiteId) => !state.sites[id].granted ? t.statusNeedsAccess : state.sites[id].paused ? t.statusOff : t.statusOn;
    return (
        <>
            <div role="group" className="intro" aria-labelledby={heading}>
                <h2 id={heading}>{t.unsupportedTitle}</h2>
                <p>{t.unsupportedBody}</p>
            </div>
            <ul className="sitelist">
                {SITES.map(site => (
                    <li key={site.id}>
                        <a className="sitelink" href={site.url} target="_blank" rel="noreferrer">
                            <span className="sitelink__name">{site.name}<small>{site.host}</small></span>
                            <span className="sitelink__status" data-status={!state.sites[site.id].granted ? 'access' : state.sites[site.id].paused ? 'off' : 'on'}>{status(site.id)}</span>
                            <Icon name="external" size={14} />
                            <span className="visually-hidden"> {t.newTab}</span>
                        </a>
                    </li>
                ))}
            </ul>
            {missing.length > 0 && <Grant {...props} compact title={missing.length === 1 ? t.needOne : fill(t.needCount, { count: missing.length })} />}
        </>
    );
}

export function Notices({ state, id, t, dispatch, view, lang }: Pick<Body, 'state' | 'id' | 't' | 'dispatch' | 'view' | 'lang'>) {
    const fresh = view === 'ready' ? freshSites(state) : [];
    return (
        <>
            {view === 'pageOutdated' && (
                <div className="notice" data-kind="problem" role="status">
                    <span>{t.outdated} <button type="button" className="textbtn" data-walk="reload" onClick={() => dispatch({ type: 'reload' })}>{t.reload}</button></span>
                </div>
            )}
            {fresh.length > 0 && (
                <div className="notice" data-kind="info" data-control="access">
                    <span>{fill(t.siteIntroLine, { sites: names(fresh.map(site => site.name), lang) })} {state.denied && `${t.denied} `}<button type="button" className="textbtn" data-walk="grant" onClick={() => dispatch({ type: 'ask' })}>{t.grantAll}</button></span>
                </div>
            )}
            {view === 'ready' && state.reloaded && <div className="notice" data-kind="done" role="status"><span>{t.reloaded}</span></div>}
            {view === 'layoutUnknown' && (
                <div className="notice" data-kind="info" role="status">
                    <span>{fill(t.layoutUnknown, { site: siteInfo(id).name })} <a className="textbtn" href={helpUrl(lang, 'report')} target="_blank" rel="noreferrer">{t.reportProblem}<span className="visually-hidden"> {t.newTab}</span></a></span>
                </div>
            )}
        </>
    );
}

function Controls(props: Body) {
    const { state, id, t, dispatch, onSettings, focusWidth, morph } = props;
    return (
        <>
            <Notices {...props} />
            <WidthCard state={state} id={id} t={t} dispatch={dispatch} focusOnMount={focusWidth} morph={morph} onEdit={onSettings && (() => onSettings(id, 'widths'))} />
            {fits(id, 'textSize') && (
                <div className="card">
                    <TextSize state={state} id={id} t={t} dispatch={dispatch} />
                    <Spacing state={state} id={id} t={t} dispatch={dispatch} />
                </div>
            )}
        </>
    );
}
