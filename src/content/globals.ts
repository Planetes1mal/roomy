import { CORE_LOADED_FLAG } from '../shared/sites.ts';
import { deriveDensityFromCompactness } from '../shared/settings.ts';
import { getSiteKeys } from '../shared/codecs.ts';

const widerRoomySites = { CORE_LOADED_FLAG };

const widerGeminiSettings = { getSiteKeys, deriveDensityFromCompactness };

Object.assign(globalThis, { widerRoomySites, widerGeminiSettings });
