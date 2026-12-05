import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { RoomyIcon } from '@/components/RoomyIcon';
import type { SiteLang } from '@/lib/route';
import { GITHUB_URL, ISSUE_URL, SITE_COPY, STORE_URL } from '@/pages/copy';

const VERSION = '3.4.2';

function LangSwitch({ lang, onLang, label }: { lang: SiteLang; onLang: (lang: SiteLang) => void; label: string }) {
    return (
        <ToggleGroup type="single" className="units" value={lang} aria-label={label} onValueChange={next => { if (next) onLang(next as SiteLang); }}>
            <ToggleGroupItem value="en" className="units__item">EN</ToggleGroupItem>
            <ToggleGroupItem value="zh-CN" className="units__item">中文</ToggleGroupItem>
        </ToggleGroup>
    );
}

export function SkipLink({ label }: { label: string }) {
    return <a className="skip" href="#main" onClick={event => { event.preventDefault(); document.getElementById('main')?.focus(); }}>{label}</a>;
}

export function SiteNav({ lang, onLang, current }: { lang: SiteLang; onLang: (lang: SiteLang) => void; current: 'home' | 'help' }) {
    const c = SITE_COPY[lang];
    return (
        <header className="nav container">
            <SkipLink label={c.skip} />
            <a className="wordmark" href="#/" aria-current={current === 'home' ? 'page' : undefined}><RoomyIcon size={28} />Roomy</a>
            <div className="nav__end">
                <a className="nav__link" href="#/help" aria-current={current === 'help' ? 'page' : undefined}>{c.help}</a>
                <LangSwitch lang={lang} onLang={onLang} label={c.language} />
                <a className="btn" href={STORE_URL}>{c.add}</a>
            </div>
        </header>
    );
}

export function SiteFooter({ lang }: { lang: SiteLang }) {
    const c = SITE_COPY[lang];
    return (
        <footer className="footer container">
            <a className="wordmark wordmark--small" href="#/"><RoomyIcon size={20} />Roomy</a>
            <nav className="footer__links" aria-label="Roomy">
                <a href="#/help">{c.help}</a>
                <a href={ISSUE_URL}>{c.report}</a>
                <a href={`${GITHUB_URL}/blob/main/docs/PRIVACY.md`}>{c.privacyPolicy}</a>
                <a href={`${GITHUB_URL}/blob/main/CHANGELOG.md`}>{c.changelog}</a>
                <a href={GITHUB_URL}>GitHub</a>
                <a href="#/popup">{c.prototype}</a>
            </nav>
            <p className="footer__line"><span>{c.licence}</span><span className="num">v{VERSION}</span></p>
        </footer>
    );
}
