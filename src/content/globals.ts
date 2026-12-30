import { getStorageKeys } from '../shared/sites.ts';
import { deriveDensityFromCompactness } from '../shared/settings.ts';

const widerGeminiSettings = { getSiteKeys: getStorageKeys, deriveDensityFromCompactness };

Object.assign(globalThis, { widerGeminiSettings });
