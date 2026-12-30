import { CORE_LOADED_FLAG, getStorageKeys } from '../shared/sites.ts';
import { deriveDensityFromCompactness } from '../shared/settings.ts';

const widerRoomySites = { CORE_LOADED_FLAG };

const widerGeminiSettings = { getSiteKeys: getStorageKeys, deriveDensityFromCompactness };

Object.assign(globalThis, { widerRoomySites, widerGeminiSettings });
