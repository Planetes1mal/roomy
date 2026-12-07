import { chat, defineAdapter, home, NOT_APPLICABLE, owners, UNKNOWN } from '../runtime/adapter.ts';
import { findVisible, type Reads } from '../runtime/reads.ts';

export const selectors = {
    main: '[role="main"]',
    transcript: '[data-transcript-renderer]',
    response: '[id^="response-"]',
    message: '[data-testid="user-message"], [data-testid="assistant-message"]',
    userMessage: '[data-testid="user-message"]',
    userText: '[data-bubble-text]',
    assistantBody: '[data-testid="assistant-message"] [data-response-markdown]',
    turnHeading: '[id^="turn-heading-"]',
    messageActions: '[data-testid="user-message-actions"], [data-testid="response-footer-actions"]',
    composer: 'form[data-composer-surface]',
    suggestions: '[data-slot="follow-up-suggestions"]',
    markers: '[role="main"], [data-transcript-renderer], [id^="response-"], [data-testid="user-message"], ' +
        '[data-testid="assistant-message"], form[data-composer-surface], [data-slot="follow-up-suggestions"]'
};

const NATIVE_PATHS = /^\/(automations|tasks)\/?$/;

function limiters(reads: Reads, start: Element): Element[] {
    const found: Element[] = [];
    for (let element = start.parentElement; element && !element.matches(selectors.main); element = element.parentElement) {
        if (reads.computed(element, 'max-width').endsWith('px')) found.push(element);
    }
    return found;
}

export default defineAdapter({
    id: 'grok',
    selectors,
    discover(reads) {
        if (NATIVE_PATHS.test(location.pathname)) return NOT_APPLICABLE;
        const form = findVisible(reads, selectors.composer);
        const transcript = findVisible(reads, selectors.transcript);
        const composer = form ? reads.native(() => limiters(reads, form), transcript, 'width') : [];
        if (transcript) {
            const suggestions = form ? findVisible(reads, selectors.suggestions) : null;
            const floating = suggestions ? reads.native(() => limiters(reads, suggestions), transcript, 'width')
                .filter(element => !composer.includes(element)) : [];
            const row = transcript.querySelector(selectors.message)?.closest(selectors.response)?.parentElement;
            if (!row || !transcript.contains(row) || row === transcript) return UNKNOWN;
            return chat({
                root: transcript, column: row, scroll: transcript, pane: transcript, footer: composer.at(-1) ?? null,
                width: owners({ element: transcript, strategy: 'variable' },
                    ...[...composer, ...floating].map(element => ({ element, strategy: 'variable' as const })))
            });
        }
        if (!form) return NOT_APPLICABLE;
        const outer = composer.at(-1);
        if (!outer?.parentElement || findVisible(reads, selectors.message)) return UNKNOWN;
        return home({ pane: outer.parentElement, width: owners(...composer.map(element => ({ element, strategy: 'width' as const }))) });
    },
    jump: 'instant',
    reading: {
        assistantRoot: selectors.assistantBody,
        userBubble: selectors.userMessage,
        fullWidthBoundary: selectors.response,
        exclude: `${selectors.turnHeading}, ${selectors.messageActions}`
    },
    turns(surface) {
        return Array.from(surface.root.querySelectorAll(selectors.userMessage), element => ({
            element, key: element.closest(selectors.response)?.id ?? null,
            text: (element.querySelector(selectors.userText) ?? element).textContent, attachments: []
        }));
    },
    watch: {
        markers: selectors.markers,
        attributes: ['data-testid', 'data-transcript-renderer', 'data-composer-surface'],
        timing: 'frame'
    }
});
