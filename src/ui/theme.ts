import { normalizeUiTheme, type UiTheme } from '../shared/settings.ts';

const LAST_THEME = 'uiTheme';
const system = matchMedia('(prefers-color-scheme: dark)');
let choice = normalizeUiTheme(localStorage.getItem(LAST_THEME));

function paint() {
    document.documentElement.dataset.theme = choice === 'auto' ? system.matches ? 'dark' : 'light' : choice;
}

export function useTheme(theme: UiTheme) {
    choice = theme;
    localStorage.setItem(LAST_THEME, theme);
    system.onchange = paint;
    paint();
}

paint();
