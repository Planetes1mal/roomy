import { useEffect, useRef, useState } from 'react';
import { has, type PopupState } from '@/popup/model';
import type { StoreLang } from '@/lib/route';
import { loadChatContent, type ChatContent, type ThreadId } from '@/demo/script';
import { demoMotion } from '@/motion';

export interface DemoState {
    enabled: boolean;
    navigation: boolean;
    width: { on: boolean; value: number; unit: 'px' | 'percent' };
    fontSize: number;
    compactness: number;
    userFullWidth: boolean;
}

export function demoStateOf(popup: PopupState): DemoState {
    const id = popup.site;
    const s = popup.sites[id];
    const reading = has(id, 'reading');
    return {
        enabled: s.granted && !s.paused,
        navigation: has(id, 'navigation') && s.navigation,
        width: { ...s.width },
        fontSize: reading ? s.fontSize : 100,
        compactness: reading ? s.compactness : 0,
        userFullWidth: reading && s.userFullWidth
    };
}

export interface ColumnSize { column: number; page: number }

interface DemoChatProps {
    lang: StoreLang;
    state: DemoState;
    title: string;
    thread?: ThreadId;
    mode?: 'live' | 'full';
    className?: string;
    onColumn?: (size: ColumnSize) => void;
}

export function DemoChat({ lang, state, title, thread = 'colour', mode = 'live', className, onColumn }: DemoChatProps) {
    const frame = useRef<HTMLIFrameElement>(null);
    const [loads, setLoads] = useState(0);
    const [content, setContent] = useState<{ lang: StoreLang; value: ChatContent } | null>(null);
    useEffect(() => {
        let live = true;
        loadChatContent(lang).then(value => { if (live) setContent({ lang, value }); });
        return () => { live = false; };
    }, [lang]);
    useEffect(() => {
        if (loads > 0) frame.current?.contentWindow?.postMessage({ roomy: state }, '*');
    }, [loads, state]);
    useEffect(() => {
        if (loads > 0 && content?.lang === lang) frame.current?.contentWindow?.postMessage({ chat: { content: content.value, thread, mode, motion: demoMotion() } }, '*');
    }, [loads, content, lang, thread, mode]);
    return (
        <iframe
            ref={frame} className={className} title={title} src={`demo/chat.html?lang=${lang}`} loading="eager"
            onLoad={() => {
                setLoads(n => n + 1);
                const doc = frame.current?.contentDocument;
                const view = doc?.defaultView as (Window & typeof globalThis) | null | undefined;
                view?.addEventListener('focus', () => frame.current?.toggleAttribute('data-focused', true));
                view?.addEventListener('blur', () => frame.current?.toggleAttribute('data-focused', false));
                const column = doc?.querySelector('.column');
                if (!doc || !view || !column || !onColumn) return;
                const report = () => {
                    const style = view.getComputedStyle(column);
                    const inner = column.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
                    onColumn({ column: Math.round(inner), page: doc.documentElement.clientWidth });
                };
                new view.ResizeObserver(report).observe(column);
            }}
        />
    );
}
