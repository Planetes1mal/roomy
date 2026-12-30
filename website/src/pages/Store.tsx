import type { StoreLang } from '@/lib/route';
import { Card, Feature, Readme } from './StorePromo';

export function Store({ kind, lang, variant }: { kind: string; lang: StoreLang; variant?: string }) {
    if (kind === 'readme') return <Readme lang={lang} />;
    if (kind === 'card') return <Card lang={lang} kind={variant ?? 'social'} />;
    return <Feature lang={lang} n={Math.min(5, Math.max(1, Number(variant) || 1))} />;
}
