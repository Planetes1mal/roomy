import { ICONS } from '../../../src/ui/icons.ts';

export function Icon({ name, size = 16 }: { name: keyof typeof ICONS; size?: number }) {
    return <svg className="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={ICONS[name]} /></svg>;
}
