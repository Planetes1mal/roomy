export function RoomyIcon({ size = 24, small, padded, title }: { size?: number; small?: boolean; padded?: boolean; title?: string }) {
    if (small) {
        return (
            <svg className="roomy-icon" width={size} height={size} viewBox="0 0 16 16" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
                <rect x="1" y="1" width="14" height="14" rx="3.5" fill="var(--icon-tile)" />
                <g fill="var(--icon-ink)">
                    <path d="M5.5 4H5c-1.25 0-2 .75-2 2v4c0 1.25.75 2 2 2h.5v-1.5H5c-.375 0-.5-.125-.5-.5V6c0-.375.125-.5.5-.5h.5z" />
                    <path d="M10.5 4h.5c1.25 0 2 .75 2 2v4c0 1.25-.75 2-2 2h-.5v-1.5h.5c.375 0 .5-.125.5-.5V6c0-.375-.125-.5-.5-.5h-.5z" />
                    <rect x="6" y="6" width="4" height="1.5" rx=".75" />
                    <rect x="6" y="8.5" width="3" height="1.5" rx=".75" />
                </g>
            </svg>
        );
    }
    return (
        <svg className="roomy-icon" width={size} height={size} viewBox={padded ? '0 0 128 128' : '16 16 96 96'} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
            <rect x="16" y="16" width="96" height="96" rx="25" fill="var(--icon-tile)" />
            <g fill="var(--icon-ink)">
                <path d="M47 42H42c-6 0-10 4-10 10v24c0 6 4 10 10 10h5v-7h-5c-2 0-3-1-3-3V52c0-2 1-3 3-3h5z" />
                <path d="M81 42h5c6 0 10 4 10 10v24c0 6-4 10-10 10h-5v-7h5c2 0 3-1 3-3V52c0-2-1-3-3-3h-5z" />
                <rect x="48" y="54" width="32" height="7" rx="3.5" />
            </g>
            <rect x="48" y="68" width="24" height="7" rx="3.5" fill="var(--icon-line)" />
        </svg>
    );
}
