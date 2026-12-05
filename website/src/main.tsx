import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig, preloadFeatures } from 'motion/react';
import './index.css';
import { App } from './App';
import display300 from '@fontsource/funnel-display/files/funnel-display-latin-300-normal.woff2?url';
import display400 from '@fontsource/funnel-display/files/funnel-display-latin-400-normal.woff2?url';
import sans400 from '@fontsource/funnel-sans/files/funnel-sans-latin-400-normal.woff2?url';
import sans500 from '@fontsource/funnel-sans/files/funnel-sans-latin-500-normal.woff2?url';

for (const href of [display300, display400, sans400, sans500]) {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous', href }));
}
document.documentElement.dataset.skin = 'pool';
document.fonts.ready.then(() => preloadFeatures());

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <MotionConfig reducedMotion="user">
            <App />
        </MotionConfig>
    </StrictMode>
);
