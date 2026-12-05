import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { readLang, readTheme, saveLang, useRoute, writeParam, type SiteLang, type Theme } from '@/lib/route';
import { Site } from '@/pages/Site';

const Gallery = lazy(() => import('@/pages/Gallery').then(module => ({ default: module.Gallery })));
const Help = lazy(() => import('@/pages/Help').then(module => ({ default: module.Help })));
const Store = lazy(() => import('@/pages/Store').then(module => ({ default: module.Store })));
const Docs = lazy(() => import('@/pages/Docs').then(module => ({ default: module.Docs })));
const DOCS = ['changelog', 'privacy', 'licenses'] as const;
const docOf = (page: string) => DOCS.find(kind => kind === page);

const LANG_FONTS: Partial<Record<SiteLang, () => Promise<unknown>>> = {
    'zh-CN': () => Promise.all([import('@fontsource-variable/noto-sans-sc/wght.css'), import('@/styles/wenkai.css')]),
    'zh-TW': () => Promise.all([import('@fontsource-variable/noto-sans-tc/wght.css'), import('@/styles/wenkai-tc.css')])
};

export function App() {
    const route = useRoute();
    const [lang, setLang] = useState<SiteLang>(readLang());
    const [theme, setTheme] = useState<Theme>(readTheme());
    useEffect(() => {
        document.documentElement.lang = lang;
        LANG_FONTS[lang]?.();
    }, [lang]);
    const page = route[0] ?? '';
    const doc = docOf(page);
    const themed = page === 'popup' || page === 'store';
    useEffect(() => { document.documentElement.dataset.theme = themed ? theme : 'light'; }, [theme, themed]);
    const onLang = (next: SiteLang) => { setLang(next); saveLang(next); };
    const onTheme = (next: Theme) => { setTheme(next); writeParam('theme', next); };
    return (
        <Suspense fallback={null}>
            {page === 'popup' ? <Gallery lang={lang} onLang={onLang} theme={theme} onTheme={onTheme} />
                : page === 'store' ? <Store kind={route[1] ?? 'shot'} lang={lang} />
                    : page === 'help' ? <Help lang={lang} onLang={onLang} section={route[1]} />
                        : doc ? <Docs kind={doc} lang={lang} onLang={onLang} />
                            : <Site lang={lang} onLang={onLang} />}
            <FocusMain page={page} />
        </Suspense>
    );
}

function FocusMain({ page }: { page: string }) {
    const shown = useRef(page);
    useEffect(() => {
        if (shown.current !== page) document.getElementById('main')?.focus({ preventScroll: true });
        shown.current = page;
    }, [page]);
    return null;
}
