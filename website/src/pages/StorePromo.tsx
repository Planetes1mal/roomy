import { useMemo, useReducer, useState } from 'react';
import { DemoChat, demoStateOf, type ColumnSize } from '@/components/DemoChat';
import { Ripples } from '@/components/Ripples';
import { RoomyIcon } from '@/components/RoomyIcon';
import { Popup } from '@/popup/Popup';
import { SITES, density, initialState, reduce, seed, type PopupState } from '@/popup/model';
import { STRINGS } from '@/popup/strings';
import { Settings } from '@/settings/Settings';
import type { StoreLang } from '@/lib/route';
import { HEADLINES, STORE_COPY } from './copy';

const README: Record<StoreLang, { before: string; after: string }> = {
    en: { before: 'Without Roomy', after: 'With Roomy' },
    'zh-CN': { before: '没有 Roomy', after: '使用 Roomy' },
    'zh-TW': { before: '沒有 Roomy', after: '使用 Roomy' },
    ja: { before: 'Roomy なし', after: 'Roomy あり' },
    ko: { before: 'Roomy 없이', after: 'Roomy 사용' },
    es: { before: 'Sin Roomy', after: 'Con Roomy' }
};

function chatgpt(patch: Partial<PopupState['sites']['chatgpt']>, base = initialState('chatgpt')): PopupState {
    base.sites.chatgpt = { ...base.sites.chatgpt, ...patch };
    return base;
}

function Head({ lang, n }: { lang: StoreLang; n: number }) {
    return (
        <header className="promo__head">
            <RoomyIcon size={44} />
            <h1>{HEADLINES[lang][n - 1]}</h1>
        </header>
    );
}

export function Feature({ lang, n }: { lang: StoreLang; n: number }) {
    const title = STORE_COPY[lang].chat;
    const state = useMemo(() => {
        if (n === 1) return chatgpt({ width: { on: true, unit: 'px', value: 1200 }, fontSize: 100 });
        if (n === 2) return chatgpt({ fontSize: 125, compactness: 50, ...density(50) });
        if (n === 3) return chatgpt({ width: { on: true, unit: 'px', value: 900 }, fontSize: 100, navigation: true });
        if (n === 4) return { ...chatgpt({}), uiTheme: 'dark' as const };
        return seed('needsAccess');
    }, [n]);
    const demo = useMemo(() => demoStateOf(state), [state]);
    if (n === 1) {
        return (
            <div className="promo promo--shot">
                <Head lang={lang} n={n} />
                <div className="promo__scene">
                    <Ripples />
                    <div className="promo__zoom promo__zoom--width"><DemoChat className="store__chat" lang={lang} state={demo} title={title} /></div>
                    <div className="promo__popup promo__popup--width" data-theme="light"><Popup lang={lang} initial={state} widthOnly /></div>
                </div>
            </div>
        );
    }
    if (n === 2) {
        return (
            <div className="promo promo--shot">
                <Head lang={lang} n={n} />
                <div className="promo__scene promo__scene--split">
                    <Ripples />
                    <DemoChat className="store__chat" lang={lang} state={demo} thread="type" title={title} />
                    <div className="promo__popup promo__popup--crop" data-theme="light"><Popup lang={lang} initial={state} /></div>
                </div>
            </div>
        );
    }
    if (n === 3) {
        return (
            <div className="promo promo--shot">
                <Head lang={lang} n={n} />
                <div className="promo__scene">
                    <Ripples />
                    <DemoChat className="store__chat promo__timeline" lang={lang} state={demo} thread="type" mode="full" title={title} />
                </div>
            </div>
        );
    }
    if (n === 4) return <DarkFeature lang={lang} state={state} />;
    return <SitesFeature lang={lang} state={state} />;
}

function DarkFeature({ lang, state }: { lang: StoreLang; state: PopupState }) {
    const [settings, dispatch] = useReducer(reduce, state);
    return (
        <div className="promo promo--shot" data-theme="dark">
            <Head lang={lang} n={4} />
            <div className="promo__scene">
                <Ripples />
                <div className="promo__settings"><Settings lang={lang} state={settings} dispatch={dispatch} section="general" onSection={() => {}} onTheme={() => {}} /></div>
                <div className="promo__popup promo__popup--dark"><Popup lang={lang} initial={state} /></div>
            </div>
        </div>
    );
}

function SitesFeature({ lang, state }: { lang: StoreLang; state: PopupState }) {
    const t = STRINGS[lang];
    return (
        <div className="promo promo--shot">
            <Head lang={lang} n={5} />
            <div className="promo__scene promo__scene--sites">
                <Ripples />
                <div className="promo__popup" data-theme="light"><Popup lang={lang} initial={state} /></div>
                <span className="promo__arrow" aria-hidden>→</span>
                <ul className="promo__sites" data-theme="light">
                    {SITES.map(site => (
                        <li key={site.id}><span><b>{site.name}</b><small>{site.host}</small></span><span className="navitem__status" data-status="on">{t.statusOn}</span></li>
                    ))}
                </ul>
            </div>
        </div>
    );
}

export function Readme({ lang }: { lang: StoreLang }) {
    const r = README[lang];
    const title = STORE_COPY[lang].chat;
    const state = useMemo(() => chatgpt({ width: { on: true, unit: 'px', value: 1150 }, fontSize: 100 }), []);
    const demo = useMemo(() => demoStateOf(state), [state]);
    const [sizes, setSizes] = useState<Record<string, ColumnSize>>({});
    const rows = [
        { key: 'before', label: r.before, state: { ...demo, enabled: false } },
        { key: 'after', label: r.after, state: demo }
    ];
    return (
        <div className="promo promo--readme">
            <Ripples />
            {rows.map(row => {
                const size = sizes[row.key];
                return (
                    <figure key={row.key} data-row={row.key}>
                        <figcaption><span>{row.label}</span>{size && <span className="promo__px num">{size.column} px</span>}</figcaption>
                        <div className="promo__ruler" style={size ? { inlineSize: `${size.column * 0.68}px` } : undefined} />
                        <div className="promo__window">
                            <DemoChat className="store__chat" lang={lang} state={row.state} title={title}
                                onColumn={value => setSizes(old => old[row.key]?.column === value.column ? old : { ...old, [row.key]: value })} />
                        </div>
                    </figure>
                );
            })}
        </div>
    );
}

export function Card({ lang, kind }: { lang: StoreLang; kind: string }) {
    const state = useMemo(() => chatgpt({ width: { on: true, unit: 'px', value: 1200 } }), []);
    if (kind === 'small') {
        return (
            <div className="promo promo--small">
                <Ripples />
                <RoomyIcon size={96} />
                <div className="store__words"><span className="store__name">Roomy</span><span className="store__tagline">{STORE_COPY[lang].tagline}</span></div>
            </div>
        );
    }
    return (
        <div className={`promo promo--card promo--${kind}`}>
            <div className="promo__text">
                <span className="wordmark"><RoomyIcon size={36} />Roomy</span>
                <h1>{STORE_COPY[lang].title}</h1>
            </div>
            <div className="promo__scene">
                <Ripples />
                <div className="promo__popup" data-theme="light"><Popup lang={lang} initial={state} widthOnly /></div>
            </div>
        </div>
    );
}
