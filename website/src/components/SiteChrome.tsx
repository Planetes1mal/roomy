import { useEffect, useState, useSyncExternalStore } from 'react';
import { LangSwitch } from '@/components/LangSwitch';
import githubMark from '@/assets/marks/github-invertocat-black.svg';
import { RoomyIcon } from '@/components/RoomyIcon';
import { VERSION } from '@/popup/model';
import type { SiteLang } from '@/lib/route';
import { GITHUB_URL, ISSUE_URL, SITE_COPY, STORE_URL, type SiteCopy } from '@/pages/copy';

export function SkipLink({ label }: { label: string }) {
    return <a className="skip" href="#main" onClick={event => { event.preventDefault(); document.getElementById('main')?.focus(); }}>{label}</a>;
}

const TOUCH_ONLY = '(hover: none) and (pointer: coarse)';
const subscribeTouch = (notify: () => void) => {
    const query = matchMedia(TOUCH_ONLY);
    query.addEventListener('change', notify);
    return () => query.removeEventListener('change', notify);
};
const useTouchOnly = () => useSyncExternalStore(subscribeTouch, () => matchMedia(TOUCH_ONLY).matches);

export function InstallButton({ c, large, note }: { c: SiteCopy; large?: boolean; note?: boolean }) {
    const touchOnly = useTouchOnly();
    const [copied, setCopied] = useState(false);
    const size = large ? 'btn btn--large' : 'btn';
    if (touchOnly) {
        const send = async () => {
            const url = location.href;
            if (navigator.share) {
                try {
                    await navigator.share({ title: document.title, url });
                    return;
                } catch (error) {
                    if (error instanceof DOMException && error.name === 'AbortError') return;
                }
            }
            try {
                await navigator.clipboard.writeText(url);
                setCopied(true);
            } catch {
                prompt(c.openOnComputer, url);
            }
        };
        return (
            <>
                <button type="button" className={size} onClick={send} aria-live="polite">{copied ? c.linkCopied : c.openOnComputer}</button>
                {note && <p className="actions__note">{c.phoneNote}</p>}
            </>
        );
    }
    return <a className={size} href={STORE_URL}>{c.add}</a>;
}

export function SourceButton({ c }: { c: SiteCopy }) {
    return <a className="btn btn--large btn--quiet" href={GITHUB_URL}><img className="brandmark" src={githubMark} alt="" width={20} height={20 * 96 / 98} />{c.source}</a>;
}

function useScrolled() {
    const [scrolled, setScrolled] = useState(false);
    useEffect(() => {
        const update = () => setScrolled(scrollY > 4);
        update();
        addEventListener('scroll', update, { passive: true });
        return () => removeEventListener('scroll', update);
    }, []);
    return scrolled;
}

export function SiteNav({ lang, onLang, current }: { lang: SiteLang; onLang: (lang: SiteLang) => void; current?: 'home' | 'help' }) {
    const c = SITE_COPY[lang];
    const scrolled = useScrolled();
    return (
        <header className="navbar" data-scrolled={scrolled || undefined}>
            <div className="nav container">
                <SkipLink label={c.skip} />
                <a className="wordmark" href="#" aria-current={current === 'home' ? 'page' : undefined}><RoomyIcon size={28} />Roomy</a>
                <div className="nav__end">
                    <a className="nav__link" href="#/help" aria-current={current === 'help' ? 'page' : undefined}>{c.help}</a>
                    <LangSwitch lang={lang} onLang={onLang} label={c.language} />
                    <InstallButton c={c} />
                </div>
            </div>
        </header>
    );
}

export function SiteFooter({ lang }: { lang: SiteLang }) {
    const c = SITE_COPY[lang];
    return (
        <footer className="footer container">
            <a className="wordmark wordmark--small" href="#"><RoomyIcon size={20} />Roomy</a>
            <nav className="footer__links" aria-label="Roomy">
                <a href="#/help">{c.help}</a>
                <a href={ISSUE_URL}>{c.report}</a>
                <a href="#/privacy">{c.privacyPolicy}</a>
                <a href="#/changelog">{c.changelog}</a>
                <a href="#/licenses">{c.licenses}</a>
                <a href={GITHUB_URL}>GitHub</a>
                <a href="#/popup">{c.prototype}</a>
            </nav>
            <p className="footer__line"><span>{c.licence}</span><span className="num">v{VERSION}</span></p>
            <p className="footer__note">{c.trademarks}</p>
        </footer>
    );
}
