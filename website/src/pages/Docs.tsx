import { useEffect, type ReactNode } from 'react';
import docs from 'virtual:docs';
import { SiteFooter, SiteNav } from '@/components/SiteChrome';
import type { Block, Inline } from '@/lib/doc';
import { FONT_LICENCES, PACKAGE_LICENCES } from '@/lib/licences';
import type { SiteLang } from '@/lib/route';
import { glideTo } from '@/motion';
import { SITE_COPY } from './copy';

export type DocKind = 'changelog' | 'privacy' | 'licenses';

interface Part { id: string; title: Inline[]; blocks: Block[] }

function Text({ parts }: { parts: Inline[] }) {
    return parts.map((part, index) => typeof part === 'string' ? part
        : 'code' in part ? <code key={index}>{part.code}</code>
            : 'strong' in part ? <strong key={index}><Text parts={part.strong} /></strong>
                : <a key={index} href={part.link}><Text parts={part.text} /></a>);
}

function Blocks({ blocks }: { blocks: Block[] }) {
    return blocks.map((block, index) => {
        switch (block.kind) {
            case 'heading': return block.level === 2 ? <h2 key={index}><Text parts={block.text} /></h2> : <h3 key={index}><Text parts={block.text} /></h3>;
            case 'paragraph': return <p key={index}><Text parts={block.text} /></p>;
            case 'list': return <ul key={index}>{block.items.map((item, at) => <li key={at}><Text parts={item} /></li>)}</ul>;
            case 'rule': return <hr key={index} />;
        }
    });
}

function split(blocks: Block[], level: 2 | 3): { lead: Block[]; parts: Part[] } {
    const lead: Block[] = [];
    const parts: Part[] = [];
    for (const block of blocks) {
        if (block.kind === 'heading' && block.level === level) parts.push({ id: `part-${parts.length + 1}`, title: block.text, blocks: [] });
        else (parts.at(-1)?.blocks ?? lead).push(block);
    }
    return { lead, parts };
}

function Contents({ kind, parts, label }: { kind: DocKind; parts: Part[]; label: string }) {
    return (
        <nav className={kind === 'changelog' ? 'doc__toc doc__toc--versions' : 'doc__toc'} aria-label={label}>
            <p className="doc__toc-title">{label}</p>
            <ol>{parts.map(part => (
                <li key={part.id}><a href={`#/${kind}`} onClick={event => {
                    const target = document.getElementById(part.id);
                    if (!target) return;
                    event.preventDefault();
                    glideTo(target);
                }}><Text parts={part.title} /></a></li>
            ))}</ol>
        </nav>
    );
}

function Changelog({ parts }: { parts: Part[] }) {
    return parts.map(part => {
        const { lead, parts: groups } = split(part.blocks, 3);
        return (
            <section key={part.id} id={part.id} className="doc__section" aria-labelledby={`${part.id}-title`}>
                <h2 id={`${part.id}-title`} tabIndex={-1}><Text parts={part.title} /></h2>
                {lead.length > 0 && <div className="doc__flow"><Blocks blocks={lead} /></div>}
                {groups.length > 0 && <div className="doc__groups">{groups.map(group => (
                    <div key={group.id} className="doc__group"><h3><Text parts={group.title} /></h3><Blocks blocks={group.blocks} /></div>
                ))}</div>}
            </section>
        );
    });
}

function Sections({ parts }: { parts: Part[] }) {
    return parts.map(part => (
        <section key={part.id} id={part.id} className="doc__section" aria-labelledby={`${part.id}-title`}>
            <h2 id={`${part.id}-title`} tabIndex={-1}><Text parts={part.title} /></h2>
            <div className="doc__flow"><Blocks blocks={part.blocks} /></div>
        </section>
    ));
}

function Licenses({ lang }: { lang: SiteLang }) {
    const c = SITE_COPY[lang];
    return (
        <div className="doc__body doc__body--short">
            <p className="lead">{c.licensesLead}</p>
            <h2>{c.packages}</h2>
            <ul><li><a href={PACKAGE_LICENCES}>{c.packagesLink}</a></li></ul>
            <h2>{c.fonts}</h2>
            <ul>{FONT_LICENCES.map(font => <li key={font.file}><a href={`licenses/${font.file}`}>{font.name}</a></li>)}</ul>
        </div>
    );
}

function sectioned(kind: 'changelog' | 'privacy', lang: SiteLang): { lead: ReactNode; parts: Part[]; body: ReactNode; docLang: string } {
    const c = SITE_COPY[lang];
    if (kind === 'changelog') {
        const { parts } = split(docs.changelog[lang], 2);
        return { lead: null, parts, body: <Changelog parts={parts} />, docLang: lang };
    }
    const { date, intro, text } = docs.privacy;
    const { lead, parts } = split(text[lang], 3);
    if (lang === 'en') return { lead: <><Blocks blocks={intro} /><Blocks blocks={lead} /></>, parts, body: <Sections parts={parts} />, docLang: 'en' };
    const day = new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));
    return {
        lead: <><p><strong>{c.effectiveDate}：</strong>{day}</p><Blocks blocks={lead} /></>,
        parts, body: <Sections parts={parts} />, docLang: lang
    };
}

export function Docs({ kind, lang, onLang }: { kind: DocKind; lang: SiteLang; onLang: (lang: SiteLang) => void }) {
    const c = SITE_COPY[lang];
    const title = { changelog: c.changelog, privacy: c.privacyPolicy, licenses: c.licenses }[kind];
    useEffect(() => { document.title = `Roomy: ${title}`; }, [title]);
    useEffect(() => { scrollTo(0, 0); }, [kind]);
    if (kind === 'licenses') {
        return (
            <>
                <SiteNav lang={lang} onLang={onLang} />
                <main id="main" tabIndex={-1} className="doc container">
                    <header className="doc__head"><h1>{title}</h1></header>
                    <Licenses lang={lang} />
                </main>
                <SiteFooter lang={lang} />
            </>
        );
    }
    const { lead, parts, body, docLang } = sectioned(kind, lang);
    return (
        <>
            <SiteNav lang={lang} onLang={onLang} />
            <main id="main" tabIndex={-1} className="doc doc--sections container">
                <header className="doc__head"><h1>{title}</h1></header>
                <Contents kind={kind} parts={parts} label={kind === 'changelog' ? c.versions : c.contents} />
                <article className="doc__body" lang={docLang}>
                    {lead && <div className="doc__lead">{lead}</div>}
                    {body}
                </article>
            </main>
            <SiteFooter lang={lang} />
        </>
    );
}
