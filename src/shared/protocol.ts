import type { Capability } from './sites.ts';
import type { WidthSetting } from './settings.ts';

export const PROTOCOL_VERSION = 2;

export type SiteMessage =
    | { action: 'updateSiteEnabled' }
    | { action: 'updateReadingSettings' }
    | { action: 'refreshSettings' }
    | { action: 'getLayoutStatus' }
    | {
        action: 'updateWidthSetting';
        setting: WidthSetting;
        ranges: { widthMin: number; widthMax: number; widthPercentMin: number; widthPercentMax: number };
        enabled: boolean;
    };

export type LayoutStatus = {
    site?: string;
    protocolVersion?: number;
    capabilities?: Partial<Record<Capability, unknown>>;
    siteEnabled?: boolean;
    widthEnabled?: boolean;
    status?: string;
    reading?: { status?: string };
    surface?: { kind?: string };
};

export type BackgroundMessage = { action: 'restoreSiteScript'; site: string };
export type RestoreReply = { ok: boolean };
