import { useEffect, useReducer, useRef, type ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Ripples, RipplesToggle } from '@/components/Ripples';
import { Icon } from '@/components/Icon';
import { SiteFooter, SiteNav } from '@/components/SiteChrome';
import { SiteToggles, Spacing, SwitchRow, TextSize, WidthCard } from '@/popup/controls';
import { pageStateOf, reduce, seed, type StateId } from '@/popup/model';
import { Notices, Popup } from '@/popup/Popup';
import { STRINGS } from '@/popup/strings';
import { ReportCard } from '@/settings/Settings';
import type { SiteLang } from '@/lib/route';
import { glideTo } from '@/motion';
import { ISSUE_URL, SITE_COPY } from './copy';
import { HELP, type FigureId, type HelpCopy, type Part } from './help-copy';

function Rich({ text }: { text: string }) {
    return <>{text.split('**').map((piece, index) => index % 2 ? <strong key={index}>{piece}</strong> : piece)}</>;
}

function Body({ part }: { part: Part }) {
    if (typeof part === 'string') return <p><Rich text={part} /></p>;
    const items = part.list.map(item => <li key={item}><Rich text={item} /></li>);
    return part.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
}

function useDemo(from: StateId) {
    return useReducer(reduce, from, seed);
}

function PopupPart({ children }: { children: ReactNode }) {
    return <div className="popup"><div className="popup__body">{children}</div></div>;
}

function SettingsPart({ children }: { children: ReactNode }) {
    return <div className="settings">{children}</div>;
}

function Width({ lang }: { lang: SiteLang }) {
    const [state, dispatch] = useDemo('ready');
    return <PopupPart><WidthCard state={state} id="chatgpt" t={STRINGS[lang]} dispatch={dispatch} onEdit={() => { location.hash = '#/help/settings'; }} /></PopupPart>;
}

function Text({ lang }: { lang: SiteLang }) {
    const [state, dispatch] = useDemo('ready');
    const t = STRINGS[lang];
    return (
        <PopupPart>
            <div className="card">
                <TextSize state={state} id="chatgpt" t={t} dispatch={dispatch} />
                <Spacing state={state} id="chatgpt" t={t} dispatch={dispatch} />
            </div>
        </PopupPart>
    );
}

function Timeline({ lang }: { lang: SiteLang }) {
    const [state, dispatch] = useDemo('ready');
    const t = STRINGS[lang];
    const sample = HELP[lang].timeline;
    return (
        <div className="timeline-figure">
            <div className="tlmock" role="img" aria-label={sample.label} data-on={state.sites.chatgpt.navigation || undefined}>
                <ol className="tlmock__list" aria-hidden="true">
                    {sample.questions.map((question, index) => (
                        <li key={question} className="tlmock__row" data-current={index === 2 || undefined}>
                            {index === 0 && <span className="tlmock__file"><Icon name="clip" size={12} /></span>}
                            <span className="tlmock__line">{question}</span>
                            <span className="tlmock__mark" />
                        </li>
                    ))}
                </ol>
            </div>
            <SettingsPart>
                <section className="group">
                    <SwitchRow control="timeline" label={t.timeline} hint={t.timelineHint} checked={state.sites.chatgpt.navigation}
                        onChange={on => dispatch({ type: 'site', id: 'chatgpt', patch: { navigation: on } })} />
                </section>
            </SettingsPart>
        </div>
    );
}

function SiteRows({ lang }: { lang: SiteLang }) {
    const [state, dispatch] = useDemo('gemini');
    return (
        <SettingsPart>
            <section className="group">
                <SiteToggles state={state} id="gemini" t={STRINGS[lang]} dispatch={dispatch} controls={['userFullWidth', 'codeWrap']} />
            </section>
        </SettingsPart>
    );
}

function Reload({ lang }: { lang: SiteLang }) {
    const [state, dispatch] = useDemo('pageOutdated');
    return <PopupPart><Notices state={state} id="chatgpt" t={STRINGS[lang]} dispatch={dispatch} view={pageStateOf(state)} lang={lang} /></PopupPart>;
}

function Report({ lang }: { lang: SiteLang }) {
    const [state] = useDemo('ready');
    return <SettingsPart><ReportCard state={state} t={STRINGS[lang]} /></SettingsPart>;
}

const FIGURES: Record<FigureId, { surface: 'popup' | 'settingsPage'; render: (lang: SiteLang) => ReactNode }> = {
    start: { surface: 'popup', render: lang => <Popup lang={lang} initial={seed('needsAccess')} /> },
    width: { surface: 'popup', render: lang => <Width lang={lang} /> },
    text: { surface: 'popup', render: lang => <Text lang={lang} /> },
    timeline: { surface: 'settingsPage', render: lang => <Timeline lang={lang} /> },
    settings: { surface: 'settingsPage', render: lang => <SiteRows lang={lang} /> },
    off: { surface: 'popup', render: lang => <Popup lang={lang} initial={seed('off')} /> },
    trouble: { surface: 'popup', render: lang => <Reload lang={lang} /> },
    report: { surface: 'settingsPage', render: lang => <Report lang={lang} /> }
};

function Figure({ id, lang, h }: { id: FigureId; lang: SiteLang; h: HelpCopy }) {
    const figure = FIGURES[id];
    return (
        <figure className="help__figure pool">
            <Ripples />
            <div className="help__figure-ui" data-ui="">{figure.render(lang)}</div>
            <figcaption className="help__figure-caption">{h[figure.surface]}</figcaption>
        </figure>
    );
}

export function Help({ lang, onLang, section }: { lang: SiteLang; onLang: (lang: SiteLang) => void; section?: string | undefined }) {
    const h = HELP[lang];
    useEffect(() => { document.title = h.title; }, [h.title]);
    const arrived = useRef(false);
    useEffect(() => {
        const target = section ? document.getElementById(section) : null;
        const first = !arrived.current;
        arrived.current = true;
        if (!target) {
            scrollTo(0, 0);
            return;
        }
        if (first) {
            glideTo(target, true);
            document.fonts.ready.then(() => glideTo(target, true));
            return;
        }
        const glide = glideTo(target);
        return () => glide?.stop();
    }, [section]);
    return (
        <>
            <SiteNav lang={lang} onLang={onLang} current="help" />
            <main id="main" tabIndex={-1} className="help container">
                <header className="help__head">
                    <h1>{h.title}</h1>
                    <RipplesToggle pause={SITE_COPY[lang].pauseMotion} play={SITE_COPY[lang].playMotion} />
                </header>
                <nav className="help__toc" aria-label={h.contents}>
                    <p className="help__toc-title">{h.contents}</p>
                    <ol>{h.sections.map(item => <li key={item.id}><a href={`#/help/${item.id}`} aria-current={item.id === section ? 'location' : undefined}
                        onClick={event => { const target = document.getElementById(item.id); if (item.id === section && target) { event.preventDefault(); glideTo(target); } }}>{item.title}</a></li>)}</ol>
                </nav>
                <div className="help__body">
                    {h.sections.map(item => (
                        <section key={item.id} id={item.id} className="help__section" aria-labelledby={`${item.id}-title`}>
                            <div className="help__text">
                                <h2 id={`${item.id}-title`} tabIndex={-1}>{item.title}</h2>
                                {item.body.map((part, index) => <Body key={index} part={part} />)}
                                {item.id === 'report' && <p><a className="btn btn--large" href={ISSUE_URL}>{h.report}<ArrowUpRight aria-hidden size={18} /></a></p>}
                                {item.id === 'privacy' && <p><a className="help__link" href="#/privacy">{h.privacyLink}</a></p>}
                            </div>
                            {item.figure && <Figure id={item.figure} lang={lang} h={h} />}
                        </section>
                    ))}
                </div>
            </main>
            <SiteFooter lang={lang} />
        </>
    );
}
