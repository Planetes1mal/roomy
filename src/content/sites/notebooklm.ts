import { chat, defineAdapter, home, NOT_APPLICABLE, owners, UNKNOWN } from '../runtime/adapter.ts';
import { findVisible } from '../runtime/reads.ts';

export const selectors = {
    pane: 'notebook chat-panel',
    transcript: '.chat-panel-content',
    pair: '.chat-message-pair',
    overview: ':scope > chat-panel-header, :scope > .chat-panel-empty-state, :scope > chat-panel-zero-state',
    footer: 'omnibar .omnibar-container',
    userText: 'chat-message .from-user-container .message-text-content',
    markers: 'notebook, chat-panel, .chat-panel-content, .chat-message-pair, chat-panel-header, ' +
        '.chat-panel-empty-state, chat-panel-zero-state, .omnibar-container, query-box, .from-user-container'
};

const HISTORY_PAGE = 10;

export default defineAdapter({
    id: 'notebooklm',
    selectors,
    discover(reads) {
        const pane = findVisible(reads, selectors.pane);
        if (!pane) return NOT_APPLICABLE;
        const scroll = findVisible(reads, selectors.transcript, pane);
        const footer = findVisible(reads, selectors.footer, pane);
        if (!scroll || !footer) return UNKNOWN;
        const pair = findVisible(reads, selectors.pair, scroll);
        const column = pair ?? findVisible(reads, selectors.overview, scroll);
        if (!column || (!pair && findVisible(reads, selectors.userText, scroll))) return UNKNOWN;
        const surface = { root: scroll, column, scroll, footer, pane, width: owners({ element: pane, strategy: 'variable' }) };
        return pair ? chat({ ...surface, lead: [...scroll.querySelectorAll(selectors.overview)].at(-1) ?? null, historyPage: HISTORY_PAGE })
            : home(surface);
    },
    turns(surface) {
        return Array.from(surface.root.querySelectorAll(selectors.userText), element => ({
            element, key: null, text: element.textContent, attachments: []
        }));
    },
    rail: { topInset: 8, bottomInset: 8, scrollInset: 16 },
    watch: { markers: selectors.markers, timing: 'beforePaint' }
});
