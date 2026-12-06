import { useMemo } from 'react';
import { DemoChat, demoStateOf } from '@/components/DemoChat';
import { Ripples } from '@/components/Ripples';
import { RoomyIcon } from '@/components/RoomyIcon';
import { Popup } from '@/popup/Popup';
import { density, initialState } from '@/popup/model';
import type { ThreadId } from '@/demo/script';
import type { StoreLang } from '@/lib/route';
import { STORE_COPY } from './copy';
import { Card, Feature, Readme } from './StorePromo';

const SHOTS: { thread: ThreadId; width: { unit: 'px' | 'percent'; value: number }; fontSize: number; compactness: number }[] = [
    { thread: 'colour', width: { unit: 'px', value: 1100 }, fontSize: 110, compactness: 0 },
    { thread: 'colour', width: { unit: 'px', value: 1350 }, fontSize: 100, compactness: 0 },
    { thread: 'type', width: { unit: 'percent', value: 80 }, fontSize: 125, compactness: 0 },
    { thread: 'type', width: { unit: 'px', value: 1000 }, fontSize: 110, compactness: 50 },
    { thread: 'light', width: { unit: 'px', value: 1200 }, fontSize: 100, compactness: 100 }
];
const HERO_LABELS: Record<StoreLang, { before: string; after: string }> = {
    en: { before: 'Before', after: 'After' },
    'zh-CN': { before: '调整前', after: '调整后' },
    'zh-TW': { before: '調整前', after: '調整後' },
    ja: { before: '調整前', after: '調整後' },
    ko: { before: '조정 전', after: '조정 후' },
    es: { before: 'Antes', after: 'Después' }
};

function useShotState(n: number) {
    return useMemo(() => {
        const shot = SHOTS[n - 1] ?? SHOTS[0];
        const state = initialState('chatgpt');
        state.sites.chatgpt = { ...state.sites.chatgpt, width: { on: true, ...shot.width }, fontSize: shot.fontSize, compactness: shot.compactness, ...density(shot.compactness) };
        return state;
    }, [n]);
}

export function Store({ kind, lang, variant }: { kind: string; lang: StoreLang; variant?: string }) {
    const c = STORE_COPY[lang];
    const n = Number(variant) || 1;
    const state = useShotState(n);
    const demo = useMemo(() => demoStateOf(state), [state]);
    if (kind === 'feature') return <Feature lang={lang} n={Math.min(5, Math.max(1, n))} />;
    if (kind === 'readme') return <Readme lang={lang} />;
    if (kind === 'card') return <Card lang={lang} kind={variant ?? 'social'} />;
    if (kind === 'hero') {
        const h = HERO_LABELS[lang];
        return (
            <div className="store store--hero">
                <figure><figcaption>{h.before}</figcaption><div className="store__scaled"><DemoChat className="store__chat" lang={lang} state={{ ...demo, enabled: false }} title={c.chat} /></div></figure>
                <figure><figcaption data-after>{h.after}</figcaption><div className="store__scaled"><DemoChat className="store__chat" lang={lang} state={{ ...demo, fontSize: 100, compactness: 0 }} title={c.chat} /></div></figure>
            </div>
        );
    }
    if (kind === 'small') {
        return (
            <div className="store store--small">
                <Ripples />
                <RoomyIcon size={88} />
                <div className="store__words"><span className="store__name">Roomy</span><span className="store__tagline">{c.tagline}</span></div>
            </div>
        );
    }
    if (kind === 'marquee' || kind === 'social') {
        return (
            <div className={`store store--marquee store--${kind}`}>
                <div className="store__text">
                    <span className="wordmark"><RoomyIcon size={40} />Roomy</span>
                    <h1>{c.title}</h1>
                    <p className="lead">{c.lead}</p>
                </div>
                <div className="store__scene">
                    <Ripples />
                    <DemoChat className="store__chat" lang={lang} state={demo} title={c.chat} />
                    <div className="store__popup" data-theme="light"><Popup lang={lang} initial={state} /></div>
                </div>
            </div>
        );
    }
    return (
        <div className="store store--shot">
            <DemoChat className="store__chat" lang={lang} state={demo} thread={SHOTS[n - 1]?.thread} title={c.chat} />
            <div className="store__popup" data-theme="light"><Popup lang={lang} initial={state} /></div>
        </div>
    );
}
