import { useEffect, useMemo, useState } from 'react';
import { Check, Minus } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { DemoChat, type DemoState } from '@/components/DemoChat';
import { RoomyIcon } from '@/components/RoomyIcon';
import { InstallButton, SiteFooter, SiteNav, SourceButton } from '@/components/SiteChrome';
import { HeroStage } from '@/components/Stage';
import { SITES } from '@/popup/model';
import { STRINGS } from '@/popup/strings';
import type { SiteLang } from '@/lib/route';
import { SITE_COPY, type SiteCopy } from './copy';
import { FONT_STEPS } from '../../../src/ui/model.ts';

const TABLE_SITES = [...SITES.filter(site => site.id !== 'googleaimode'), ...SITES.filter(site => site.id === 'googleaimode')];

function SitesTable({ lang, c }: { lang: SiteLang; c: SiteCopy }) {
    const mark = (on: boolean) => on
        ? <><Check aria-hidden size={18} className="mark mark--on" /><span className="visually-hidden">{c.yes}</span></>
        : <><Minus aria-hidden size={18} className="mark" /><span className="visually-hidden">{c.no}</span></>;
    return (
        <div className="table-wrap" role="region" aria-label={c.sitesTitle} tabIndex={0}>
            <table className="sites-table">
                <thead>
                    <tr>
                        <th scope="col">{c.site}</th><th scope="col">{c.capWidth}</th><th scope="col">{c.capReading}</th>
                        <th scope="col">{c.navigation}</th><th scope="col">{c.capCode}</th><th scope="col">{c.access}</th>
                    </tr>
                </thead>
                <tbody>
                    {TABLE_SITES.map(site => (
                        <tr key={site.id}>
                            <th scope="row" className="sites-table__name">{site.name}</th>
                            <td>{mark(site.capabilities.includes('width'))}</td>
                            <td>{mark(site.capabilities.includes('reading'))}</td>
                            <td>{mark(site.capabilities.includes('navigation'))}</td>
                            <td>{mark(site.capabilities.includes('codeWrap'))}</td>
                            <td className="sites-table__access">{site.required ? c.builtIn : STRINGS[lang].grantAll}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

const WINDOW = 1440;
function WidthBars({ c }: { c: SiteCopy }) {
    const rows = [
        { label: c.original, px: 768 },
        { label: c.fixed, px: 1000 },
        { label: c.share, px: Math.round(WINDOW * 0.9) }
    ];
    return (
        <figure className="bars">
            <figcaption className="bars__caption num">{c.window}</figcaption>
            <ul>
                {rows.map(row => (
                    <li key={row.label} className="bar">
                        <span className="bar__label">{row.label}</span>
                        <span className="bar__value num">{row.px} px</span>
                        <span className="bar__track" aria-hidden><span className="bar__fill" style={{ inlineSize: `${(row.px / WINDOW) * 100}%` }} /></span>
                    </li>
                ))}
            </ul>
        </figure>
    );
}

function ReadingDemo({ lang, c }: { lang: SiteLang; c: SiteCopy }) {
    const [fontSize, setFontSize] = useState(110);
    const [navigation, setNavigation] = useState(true);
    const state: DemoState = useMemo(() => ({
        enabled: true, navigation, width: { on: true, value: 760, unit: 'px' }, fontSize, compactness: 0, userFullWidth: false
    }), [fontSize, navigation]);
    return (
        <div className="reading-demo">
            <div className="reading-demo__controls">
                <div className="demo-control">
                    <span className="demo-control__label">{c.textSize}</span>
                    <ToggleGroup type="single" className="chips chips--quad" value={String(fontSize)} aria-label={c.textSize}
                        onValueChange={next => { if (next) setFontSize(Number(next)); }}>
                        {FONT_STEPS.map(size => <ToggleGroupItem key={size} value={String(size)} className="chip num">{size}%</ToggleGroupItem>)}
                    </ToggleGroup>
                </div>
                <label className="demo-control demo-control--row">
                    <span className="demo-control__label">{c.navigation}</span>
                    <Switch checked={navigation} onCheckedChange={setNavigation} aria-label={c.navigation} />
                </label>
            </div>
            <DemoChat className="reading-demo__chat" lang={lang} state={state} title={c.readingChat} thread="type" mode="full" />
        </div>
    );
}

export function Site({ lang, onLang }: { lang: SiteLang; onLang: (lang: SiteLang) => void }) {
    const c = SITE_COPY[lang];
    useEffect(() => { document.title = `Roomy: ${c.heroTitle}`; }, [c.heroTitle]);
    const actions = (note: boolean) => (
        <div className="actions">
            <InstallButton c={c} large note={note} />
            <SourceButton c={c} />
        </div>
    );
    const heroText = (
        <div className="hero__text">
            <h1>{c.heroTitle}</h1>
            <p className="lead">{c.heroLead}</p>
            {actions(true)}
        </div>
    );
    return (
        <>
            <SiteNav lang={lang} onLang={onLang} current="home" />
            <main id="main" tabIndex={-1}>
                <HeroStage lang={lang} c={c} text={heroText} />

                <section className="section container split" id="sites">
                    <div className="split__text"><h2>{c.sitesTitle}</h2><p className="lead">{c.sitesLead}</p></div>
                    <div className="split__media"><SitesTable lang={lang} c={c} /></div>
                </section>

                <section className="section container split split--flip">
                    <div className="split__text"><h2>{c.widthTitle}</h2><p className="lead">{c.widthLead}</p></div>
                    <div className="split__media"><WidthBars c={c} /></div>
                </section>

                <section className="section container split">
                    <div className="split__text"><h2>{c.readingTitle}</h2><p className="lead">{c.readingLead}</p></div>
                    <div className="split__media"><ReadingDemo lang={lang} c={c} /></div>
                </section>

                <section className="section container privacy" id="privacy">
                    <div className="privacy__figure">
                        <span className="privacy__zero num">0</span>
                        <span className="privacy__label">{c.privacyFigure}</span>
                    </div>
                    <div className="privacy__text">
                        <h2>{c.privacyTitle}</h2>
                        <p className="lead">{c.privacyLead}</p>
                        <dl className="perms" aria-label={c.permissions}>
                            <div><dt>storage</dt><dd>{c.permStorage}</dd></div>
                            <div><dt>scripting</dt><dd>{c.permScripting}</dd></div>
                            <div><dt>activeTab</dt><dd>{c.permActiveTab}</dd></div>
                        </dl>
                    </div>
                </section>

                <section className="section container close">
                    <div>
                        <RoomyIcon size={72} />
                        <h2>{c.closeTitle}</h2>
                        <p className="lead">{c.closeLead}</p>
                        {actions(false)}
                    </div>
                </section>
            </main>
            <SiteFooter lang={lang} />
        </>
    );
}
