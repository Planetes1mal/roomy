import { useEffect, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { RoomyIcon } from '@/components/RoomyIcon';
import { Popup } from '@/popup/Popup';
import { STATES, pageStateOf, siteInfo, type StateId } from '@/popup/model';
import { openedFrom, useShared } from '@/popup/store';
import { STRINGS, type Lang } from '@/popup/strings';
import { Settings } from '@/settings/Settings';
import { useRoute, type SiteLang, type Theme } from '@/lib/route';
import { COPY, STATE_NAMES } from './flows';

const settingsHash = (section: string, anchor?: string) => `#/popup/settings/${section}${anchor ? `/${anchor}` : ''}`;
const isState = (value: string | undefined): value is StateId => STATES.some(state => state === value);

interface StripProps { lang: SiteLang; onLang: (lang: SiteLang) => void; theme: Theme; onTheme: (theme: Theme) => void }

export function Gallery(props: StripProps) {
    const { lang, onLang } = props;
    const route = useRoute();
    const c = COPY[lang];
    const title = route[1] === 'settings' ? c.settingsPage : isState(route[1]) ? STATE_NAMES[route[1]][lang] : c.title;
    useEffect(() => { document.title = `Roomy: ${title}`; }, [title]);
    if (route[1] === 'settings') {
        return (
            <div className="ia-page">
                <Strip {...props} title={title} />
                <div className="ia-frame"><SettingsRoute lang={lang} onLang={onLang} section={route[2] ?? 'chatgpt'} anchor={route[3]} /></div>
            </div>
        );
    }
    if (isState(route[1])) {
        const closed = new URLSearchParams(location.search).get('closed') === '1';
        return (
            <div className="ia-page">
                <Strip {...props} title={title} />
                <main id="main" tabIndex={-1} className="ia-solo"><Device key={route[1]} stateId={route[1]} lang={lang} closed={closed} /></main>
            </div>
        );
    }
    return <Overview {...props} />;
}

function Switches({ lang, onLang, theme, onTheme }: StripProps) {
    const c = COPY[lang];
    return (
        <div className="ia-switches">
            <ToggleGroup type="single" className="units" value={theme} aria-label={c.theme} onValueChange={next => { if (next) onTheme(next as Theme); }}>
                <ToggleGroupItem value="light" className="units__item">{c.light}</ToggleGroupItem>
                <ToggleGroupItem value="dark" className="units__item">{c.dark}</ToggleGroupItem>
            </ToggleGroup>
            <ToggleGroup type="single" className="units" value={lang} aria-label={c.language} onValueChange={next => { if (next) onLang(next as SiteLang); }}>
                <ToggleGroupItem value="en" className="units__item">EN</ToggleGroupItem>
                <ToggleGroupItem value="zh-CN" className="units__item">中文</ToggleGroupItem>
            </ToggleGroup>
        </div>
    );
}

function Strip(props: StripProps & { title: string }) {
    return (
        <nav className="ia-strip" aria-label={COPY[props.lang].strip}>
            <a className="ia-strip__back" href="#/popup"><ChevronLeft aria-hidden size={16} />{COPY[props.lang].allStates}</a>
            <span className="ia-strip__title">{props.title}</span>
            <Switches {...props} />
        </nav>
    );
}

function Device({ stateId, lang, closed }: { stateId: StateId; lang: Lang; closed?: boolean }) {
    const [state, dispatch] = useShared(stateId);
    const [open, setOpen] = useState(!closed);
    const t = STRINGS[lang];
    const off = pageStateOf(state) === 'off';
    const address = state.current ? siteInfo(state.current).host : 'news.example.com';
    return (
        <div className="ia-device">
            <div className="ia-toolbar">
                <span className="ia-toolbar__address">{address}</span>
                <button type="button" className="ia-toolbar__icon" data-off={off || undefined} data-walk="icon" aria-label={t.toolbarIcon} aria-expanded={open} onClick={() => setOpen(value => !value)}>
                    <RoomyIcon size={18} small />
                </button>
            </div>
            <p className="ia-device__note">{off ? t.iconOff : t.iconOn}</p>
            {open && (
                <div className="ia-device__popup">
                    <Popup lang={lang} state={state} dispatch={dispatch}
                        onSettings={(section, anchor) => { openedFrom(stateId); location.hash = settingsHash(section, anchor); }} />
                </div>
            )}
        </div>
    );
}

function SettingsRoute({ lang, onLang, section, anchor }: { lang: Lang; onLang: (lang: Lang) => void; section: string; anchor?: string | undefined }) {
    const [state, dispatch] = useShared(null);
    return (
        <Settings lang={lang} state={state} dispatch={dispatch} section={section} anchor={anchor} onLang={onLang}
            onSection={next => { location.hash = settingsHash(next); }} />
    );
}

function Overview(props: StripProps) {
    const { lang } = props;
    const c = COPY[lang];
    return (
        <main id="main" tabIndex={-1} className="ia-overview container">
            <header className="ia-overview__head">
                <a className="wordmark" href="#/"><RoomyIcon size={28} />Roomy</a>
                <Switches {...props} />
            </header>
            <div className="ia-intro">
                <h1>{c.title}</h1>
                <p className="lead">{c.lead}</p>
                <p className="ia-col__links"><a href={settingsHash('chatgpt')}>{c.settingsPage}</a></p>
            </div>
            <div className="ia-cols">
                {STATES.map(stateId => (
                    <article key={stateId} className="ia-col" aria-labelledby={`state-${stateId}`}>
                        <h2 id={`state-${stateId}`}>{STATE_NAMES[stateId][lang]}</h2>
                        <p className="ia-col__links"><a href={`#/popup/${stateId}`}>{c.openAlone}</a></p>
                        <Device stateId={stateId} lang={lang} />
                    </article>
                ))}
            </div>
        </main>
    );
}
