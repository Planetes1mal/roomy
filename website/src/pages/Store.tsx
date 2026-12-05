import { useMemo } from 'react';
import { DemoChat, demoStateOf } from '@/components/DemoChat';
import { Ripples } from '@/components/Ripples';
import { RoomyIcon } from '@/components/RoomyIcon';
import { Popup } from '@/popup/Popup';
import { initialState } from '@/popup/model';
import type { Lang } from '@/popup/strings';
import type { SiteLang } from '@/lib/route';
import { STORE_COPY } from './copy';

function useShotState() {
    return useMemo(() => {
        const state = initialState('chatgpt');
        state.sites.chatgpt = { ...state.sites.chatgpt, width: { on: true, unit: 'px', value: 1100 }, fontSize: 110 };
        return state;
    }, []);
}

export function Store({ kind, lang }: { kind: string; lang: SiteLang }) {
    const c = STORE_COPY[lang];
    const state = useShotState();
    const demo = useMemo(() => demoStateOf(state), [state]);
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
                    <div className="store__popup" data-theme="light"><Popup lang={lang as Lang} initial={state} /></div>
                </div>
            </div>
        );
    }
    return (
        <div className="store store--shot">
            <DemoChat className="store__chat" lang={lang} state={demo} title={c.chat} />
            <div className="store__popup" data-theme="light"><Popup lang={lang as Lang} initial={state} /></div>
        </div>
    );
}
