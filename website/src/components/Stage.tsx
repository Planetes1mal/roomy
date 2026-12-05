import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { DemoChat, demoStateOf, type ColumnSize } from '@/components/DemoChat';
import { Ripples } from '@/components/Ripples';
import { Popup } from '@/popup/Popup';
import { initialState, type PopupState } from '@/popup/model';
import type { Lang } from '@/popup/strings';
import type { SiteLang } from '@/lib/route';
import type { SiteCopy } from '@/pages/copy';
import { M, transition, useEntrance } from '@/motion';

function Ruler({ size, c }: { size: ColumnSize | null; c: SiteCopy }) {
    const share = size && size.page > 0 ? Math.min(1, size.column / size.page) : 0;
    const track = useRef<HTMLSpanElement>(null);
    const [room, setRoom] = useState(0);
    useLayoutEffect(() => {
        const measure = () => setRoom(track.current?.clientWidth ?? 0);
        const observer = new ResizeObserver(measure);
        measure();
        if (track.current) observer.observe(track.current);
        return () => observer.disconnect();
    }, []);
    const ready = size !== null && room > 0;
    const [wasReady, setWasReady] = useState(ready);
    if (wasReady !== ready) setWasReady(ready);
    const move = wasReady && ready ? transition(M.ruler) : { duration: 0 };
    const x = (room * (1 + share)) / 2;
    return (
        <div className="ruler" aria-live="polite">
            <motion.span className="ruler__anchor" initial={false} animate={{ x }} transition={move}><span className="ruler__value num" data-waiting={size ? undefined : ""}>{c.column} {size ? `${size.column} px` : '…'}</span></motion.span>
            <span ref={track} className="ruler__track" aria-hidden><motion.span className="ruler__span" initial={false} animate={{ scaleX: share }} transition={move} /></span>
        </div>
    );
}

export function HeroStage({ lang, c, text }: { lang: SiteLang; c: SiteCopy; text: ReactNode }) {
    const [popup, setPopup] = useState<PopupState | null>(null);
    const [size, setSize] = useState<ColumnSize | null>(null);
    const initial = useMemo(() => initialState('chatgpt'), []);
    const demo = useMemo(() => demoStateOf(popup ?? initial), [popup, initial]);
    const onState = useCallback((state: PopupState) => setPopup(state), []);
    const chat = <DemoChat className="stage__chat" lang={lang} state={demo} title={c.chatTitle} onColumn={setSize} />;
    const control = <Popup lang={lang as Lang} initial={initial} onState={onState} widthOnly />;

    const hero = useRef<HTMLElement>(null);
    useEntrance(hero);
    return (
        <div className="lede container">
            <section className="hero" ref={hero}>
                {text}
                <div className="hero__popup pool" data-theme="light" data-ui="" role="group" aria-label={c.popupLabel}>
                    <Ripples />
                    {control}
                </div>
            </section>
            <section className="demo" aria-label={c.chatTitle}>
                <div className="stage pool">
                    <Ripples />
                    <Ruler size={size} c={c} />
                    {chat}
                </div>
                <p className="stage__note">{c.stageNote}</p>
            </section>
        </div>
    );
}
