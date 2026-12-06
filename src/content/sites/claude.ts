import { chat, defineAdapter, home, NOT_APPLICABLE, owners, UNKNOWN } from '../runtime/adapter.ts';
import { findVisible, scrollOwner } from '../runtime/reads.ts';

export const selectors = {
    scroll: '[data-autoscroll-container]',
    chatColumn: '[data-testid="chat-column"]',
    transcript: '[data-testid="transcript-list"]',
    footer: '[data-chat-input-container]',
    chatBody: '[data-testid="chat-column-body"]',
    turn: '[data-turn-key]',
    userMessage: '[data-testid="user-message"]',
    assistantMessage: '[data-testid="assistant-message"]',
    assistantBody: '[data-testid="assistant-message"] :is(.standard-markdown, .prose)',
    messageActions: '[data-testid="message-actions"], [data-testid="user-message-actions"]',
    editor: '[data-testid="chat-input"]',
    homeSlot: '[data-chorus-card-slot]',
    homeGrid: '[data-new-page-scroll-column] [data-chat-input-container]:has(> form[data-composer-card-holder])',
    chatScroller: '[data-claude-chat-column][data-autoscroll-container]',
    messageRow: 'article[data-transcript-row]',
    markers: '[data-testid="chat-column"], [data-testid="transcript-list"], [data-autoscroll-container], ' +
        '[data-chat-input-container], [data-testid="chat-column-body"], [data-chorus-card-slot], ' +
        '[data-testid="transcript-row"], [data-testid="chat-input"], main'
};

export default defineAdapter({
    id: 'claude',
    selectors,
    discover(reads) {
        const transcript = findVisible(reads, selectors.transcript);
        if (transcript) {
            const column = transcript.closest(selectors.chatColumn);
            const scroll = transcript.closest(selectors.scroll) ?? scrollOwner(reads, transcript, document.body) ??
                transcript.parentElement!;
            const innerScroller = scroll.matches(selectors.chatScroller);
            const frame = column ?? (transcript.parentElement !== scroll ? transcript.parentElement : null);
            return chat({
                root: transcript, scroll, footer: column ? findVisible(reads, selectors.footer, column) : null,
                pane: column && !innerScroller ? column.parentElement : scroll,
                fullGutter: innerScroller,
                width: frame ? owners({ element: frame, strategy: 'variable' }) : owners()
            });
        }
        const editor = findVisible(reads, selectors.editor);
        if (editor) {
            const grid = editor.closest(selectors.homeGrid);
            if (grid) return home({ pane: grid, width: owners({ element: grid, strategy: 'variable' }) });
            const slot = editor.closest(selectors.homeSlot);
            let owner: Element | null = null;
            for (let element: Element | null = editor; slot && element && element !== slot; element = element.parentElement) {
                if (element.parentElement === slot) owner = element;
            }
            if (owner && slot?.parentElement) {
                return home({ pane: slot.parentElement, width: owners({ element: owner, strategy: 'maxWidth' }) });
            }
        }
        return findVisible(reads, selectors.chatColumn) || findVisible(reads, selectors.chatBody) ? UNKNOWN : NOT_APPLICABLE;
    },
    reading: {
        assistantRoot: selectors.assistantBody,
        userBubble: selectors.userMessage,
        fullWidthBoundary: selectors.messageRow,
        exclude: `${selectors.messageActions}, .sr-only`
    },
    turnKey: element => element.closest(selectors.turn)?.getAttribute('data-turn-key') ?? null,
    rail: { topInset: 56, bottomInset: 8, scrollInset: 72 },
    watch: {
        markers: selectors.markers,
        attributes: ['data-testid', 'data-is-streaming', 'data-chat-hidden', 'data-turn-key', 'data-autoscroll-container',
            'data-chat-input-container', 'data-chorus-card-slot'],
        timing: 'frame'
    }
});
