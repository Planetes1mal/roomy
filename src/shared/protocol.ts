export const PROTOCOL_VERSION = 2;
export const LAYOUT_PORT = 'layoutStatus';

export type SiteMessage =
    | { action: 'updateSiteEnabled' }
    | { action: 'refreshSettings' }
    | { action: 'getLayoutStatus' }
    | { action: 'previewSettings'; values: Record<string, unknown> };

export type LayoutStatus = {
    site?: string;
    protocolVersion?: number;
    siteEnabled?: boolean;
    widthEnabled?: boolean;
    status?: string;
    reading?: { status?: string };
    surface?: { kind?: string };
};

export type BackgroundMessage = { action: 'restoreSiteScript'; site: string };
export type RestoreReply = { ok: boolean };
