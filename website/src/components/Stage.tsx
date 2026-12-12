import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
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

function Ruler({ size, c, atEdge, dragging }: { size: ColumnSize | null; c: SiteCopy; atEdge: boolean; dragging: boolean }) {
    const share = size && size.page > 0 ? Math.min(1, size.column / size.page) : 0;
    const move = dragging ? { duration: 0 } : transition(M.ruler);
    const x = `${50 * (1 + share)}%`;
    return (
        <div className="ruler" aria-live="polite">
            {size ? (
                <motion.span className="ruler__anchor" initial={false} animate={{ x }} transition={move}>
                    <span className="ruler__value num">
                        {c.column} {size.column} px
                        {atEdge && <span className="ruler__edge"><span> · </span>{c.widest}</span>}
                    </span>
                </motion.span>
            ) : <span className="ruler__value" data-waiting="">…</span>}
            <span className="ruler__track" aria-hidden>
                {size && <motion.span className="ruler__span" initial={false} animate={{ scaleX: share }} transition={move} />}
            </span>
        </div>
    );
}

export function HeroStage({ lang, c, text }: { lang: SiteLang; c: SiteCopy; text: ReactNode }) {
    const [popup, setPopup] = useState<PopupState | null>(null);
    const [size, setSize] = useState<ColumnSize | null>(null);
    const [dragging, setDragging] = useState(false);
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
                <div className="hero__popup pool" data-theme="light" data-ui="" role="group" aria-label={c.popupLabel}
                    onGotPointerCapture={() => setDragging(true)} onLostPointerCapture={() => setDragging(false)}>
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
                    <Ruler size={size} c={c} atEdge={capped(size, demo.width)} dragging={dragging} />
                    {chat}
                </div>
            </section>
        </div>
    );
}
