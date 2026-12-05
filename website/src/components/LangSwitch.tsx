import { Check, ChevronDown, Languages } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { SITE_LANGS, type SiteLang } from '@/lib/route';

const LANGS = Object.entries(SITE_LANGS) as [SiteLang, (typeof SITE_LANGS)[SiteLang]][];

export function LangSwitch({ lang, onLang, label }: { lang: SiteLang; onLang: (lang: SiteLang) => void; label: string }) {
    const current = SITE_LANGS[lang];
    return (
        <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger className="langbtn" aria-label={`${label}: ${current.name}`}>
                <Languages aria-hidden size={16} />
                <span lang={lang}>{current.name}</span>
                <ChevronDown aria-hidden size={14} className="langbtn__chevron" />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
                <DropdownMenu.Content className="langlist" align="end" sideOffset={8} collisionPadding={12} aria-label={label}>
                    <DropdownMenu.RadioGroup value={lang} onValueChange={next => onLang(next as SiteLang)}>
                        {LANGS.map(([value, { name }]) => (
                            <DropdownMenu.RadioItem key={value} value={value} className="langlist__item">
                                <span lang={value}>{name}</span>
                                <DropdownMenu.ItemIndicator className="langlist__mark"><Check aria-hidden size={16} /></DropdownMenu.ItemIndicator>
                            </DropdownMenu.RadioItem>
                        ))}
                    </DropdownMenu.RadioGroup>
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
}
