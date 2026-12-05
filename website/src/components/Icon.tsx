const PATHS = {
    gear: 'M10.53 5.16L10.74 2.58L13.26 2.58L13.47 5.16L15.8 6.12L17.76 4.45L19.55 6.24L17.88 8.2L18.84 10.53L21.42 10.74L21.42 13.26L18.84 13.47L17.88 15.8L19.55 17.76L17.76 19.55L15.8 17.88L13.47 18.84L13.26 21.42L10.74 21.42L10.53 18.84L8.2 17.88L6.24 19.55L4.45 17.76L6.12 15.8L5.16 13.47L2.58 13.26L2.58 10.74L5.16 10.53L6.12 8.2L4.45 6.24L6.24 4.45L8.2 6.12ZM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6Z',
    external: 'M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4',
    chevron: 'm10 7 5 5-5 5',
    minus: 'M6 12h12',
    plus: 'M6 12h12M12 6v12',
    clip: 'M15.75 6.75 8.7 13.8a2.1 2.1 0 0 0 3 3l7.5-7.5a4.2 4.2 0 0 0-6-6l-7.5 7.5a6.3 6.3 0 0 0 9 9l6.3-6.3'
} as const;

export function Icon({ name, size = 16 }: { name: keyof typeof PATHS; size?: number }) {
    return <svg className="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={PATHS[name]} /></svg>;
}
