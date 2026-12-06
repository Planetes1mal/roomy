import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { DemoChat, demoStateOf, type ColumnSize, type DemoState } from '@/components/DemoChat';
import { Ripples, RipplesToggle } from '@/components/Ripples';
import { Popup } from '@/popup/Popup';
import { initialState, type PopupState } from '@/popup/model';
import type { SiteLang } from '@/lib/route';
import type { SiteCopy } from '@/pages/copy';
import { M, transition, useEntrance } from '@/motion';

function capped(size: ColumnSize | null, width: DemoState['width']): boolean {
    if (!size || !width.on) return false;
    const wanted = width.unit === 'px' ? width.value : (size.page * width.value) / 100;
    return size.column < wanted - 1;
}

function Ruler({ size, c, atEdge }: { size: ColumnSize | null; c: SiteCopy; atEdge: boolean }) {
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
            <motion.span className="ruler__anchor" initial={false} animate={{ x }} transition={move}><span className="ruler__value num" data-waiting={size ? undefined : ""}>{c.column} {size ? `${size.column} px` : '…'}{atEdge && <span className="ruler__edge"> · {c.widest}</span>}</span></motion.span>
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
    const control = <Popup lang={lang} initial={initial} onState={onState} widthOnly />;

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
                <div className="stage__head">
                    <p className="stage__note">{c.stageNote}</p>
                    <RipplesToggle pause={c.pauseMotion} play={c.playMotion} />
                </div>
                <div className="stage pool">
                    <Ripples />
                    <Ruler size={size} c={c} atEdge={capped(size, demo.width)} />
                    {chat}
                </div>
            </section>
        </div>
    );
}
