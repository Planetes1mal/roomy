import { chat, home, isPlaced, NATIVE, NOT_APPLICABLE, owners, UNKNOWN, type SiteAdapter, type WidthOwner } from '../runtime/adapter.ts';
import { findVisible, scrollOwner, type Reads } from '../runtime/reads.ts';

const NATIVE_WIDTH = '[class~="max-w-(--thread-body-max-width)"]';
const PROJECT_WIDTH = '[class~="max-w-[var(--thread-content-max-width)]"]';
const HOME_COMPOSER = 'form[data-composer-placement="home"]';
const USER_BUBBLE = ':is([data-user-message-bubble], [data-message-author-role="user"] .user-message-bubble-color, ' +
    '[data-message-author-role="user"] .whitespace-pre-wrap, article.message-row.self .message-surface > .message-bubble)';

export const selectors = {
    overlay: '[role="dialog"], [role="menu"], dialog, [data-composer-overlay-floating-ui]',
    floatingOverlay: '[data-composer-overlay-floating-ui]',
    dotsList: '.messaging-root .thread-pane .message-list',
    dotsPane: '.thread-pane',
    dotsComposerPane: 'main.thread-pane',
    dotsComposer: `[data-codex-composer-root] ${NATIVE_WIDTH}, ` +
        `.conversation-footer .composer-wrap ${NATIVE_WIDTH}:has([contenteditable="true"])`,
    dotsScroll: '[data-role="messages-scroll"]',
    dotsUserRow: 'article.message-row.self:has(.message-surface)',
    transcript: 'main [data-thread-user-message-navigation-content]',
    transcriptScroll: '[data-app-action-timeline-scroll]',
    footer: '[data-pip-obstacle="thread-footer"]',
    quickChat: 'section[data-pip-obstacle="quick-chat"]',
    quickTranscript: '[data-thread-user-message-navigation-content]',
    loggedOut: 'section[data-web-mobile-conversation][data-conversation-id]',
    loggedOutFooter: '[data-swipable-detail-footer]',
    loggedOutComposer: '[data-composer-positioner]',
    loggedOutScroll: '[data-swipable-detail-body]',
    home: `main :is(${NATIVE_WIDTH}, ${PROJECT_WIDTH}):has(${HOME_COMPOSER})`,
    defaultHome: 'main[data-default-home] [data-composer-positioner]',
    pageDocument: '[data-page-document-selection]',
    conversationShell: '[data-app-action-timeline-scroll], [data-pip-obstacle="thread-footer"], [data-user-message-bubble], ' +
        `[data-message-author-role], .messaging-root, ${HOME_COMPOSER}`,
    assistantBody: ':is([data-markdown-text-style="assistant-message"], ' +
        '[data-message-author-role="assistant"] .markdown, [data-assistant-markdown])',
    userBubble: USER_BUBBLE,
    bubbleButton: 'button[data-user-message-bubble]',
    blockCode: '[data-markdown-copy="code-block"] code',
    writingEditor: '[data-testid="chatgpt-writing-block"] [contenteditable]',
    bubbleWrap: '.message-bubble-wrap',
    turnOwner: '[data-turn-key], [data-message-id]',
    turnText: '.message-text',
    markers: '[data-thread-user-message-navigation-content], [data-pip-obstacle], ' +
        `form[data-chatgpt-composer], ${HOME_COMPOSER}, .messaging-root, .message-list, [data-role="messages-scroll"], ` +
        '[data-codex-composer-root], .composer-wrap, [data-page-document-selection], main, ' +
        '[data-web-mobile-conversation], [data-composer-positioner]'
};

const DOTS_PAGE = /^\/dots(\/|$)/;
const SPACE_PAGE = /^\/space(\/|$)/;
const QUICK_INSETS = { topInset: 8, bottomInset: 8, scrollInset: 16 };

function widthOwners(reads: Reads, column: Element, others: readonly (Element | null)[]) {
    const parent = column.parentElement;
    const available = parent ? reads.clientWidth(parent) : null;
    const rest = others.filter((element): element is Element => element !== null)
        .map((element): WidthOwner => ({ element, strategy: 'variable', available }));
    return owners({ element: column, strategy: 'variable', available: null }, ...rest);
}

export default {
    id: 'chatgpt',
    selectors,
    discover(reads, ctx) {
        const timeline = ctx.settings.dotsTimeline === true || !DOTS_PAGE.test(location.pathname);
        const nativeOwner = (node: Element) => node.matches(NATIVE_WIDTH) && !node.closest(selectors.overlay);
        const dotsList = findVisible(reads, selectors.dotsList, document, nativeOwner);
        if (dotsList) {
            const pane = dotsList.closest(selectors.dotsPane)!;
            const composerPane = pane.closest(selectors.dotsComposerPane) ?? pane;
            const composer = findVisible(reads, selectors.dotsComposer, composerPane, nativeOwner);
            return chat({
                root: dotsList, scroll: dotsList.closest(selectors.dotsScroll) ?? pane, label: 'dots', sealed: true,
                turn: selectors.dotsUserRow, timeline, width: widthOwners(reads, dotsList, [composer])
            });
        }
        const transcript = findVisible(reads, selectors.transcript, document, nativeOwner);
        if (transcript) {
            const scroll = transcript.closest(selectors.transcriptScroll);
            const footer = scroll && findVisible(reads, selectors.footer, scroll, nativeOwner);
            return chat({
                root: transcript, scroll: scroll ?? transcript.parentElement, footer, timeline,
                width: footer ? widthOwners(reads, transcript, [footer]) : owners()
            });
        }
        const quickChat = findVisible(reads, selectors.quickChat);
        if (quickChat) {
            const root = findVisible(reads, selectors.quickTranscript, quickChat);
            const footer = findVisible(reads, selectors.footer, quickChat);
            if (!root) return home({ host: quickChat, footer, label: 'quickChat', width: NATIVE });
            const scroll = scrollOwner(reads, root, quickChat) ?? root.parentElement;
            return chat({
                root, scroll, footer, host: quickChat, label: 'quickChat', width: NATIVE, insets: QUICK_INSETS, timeline,
                container: quickChat !== scroll ? quickChat : quickChat.parentElement,
                padding: { targets: [root], sides: 'end', priority: '' }
            });
        }
        const loggedOut = findVisible(reads, selectors.loggedOut);
        if (loggedOut) {
            const footer = findVisible(reads, selectors.loggedOutFooter);
            const composer = footer && findVisible(reads, selectors.loggedOutComposer, footer);
            return chat({
                root: loggedOut, scroll: loggedOut.closest(selectors.loggedOutScroll) ?? loggedOut.parentElement, footer, timeline,
                width: widthOwners(reads, loggedOut, [composer])
            });
        }
        const owner = findVisible(reads, selectors.home, document, node => !node.closest(selectors.overlay)) ??
            findVisible(reads, selectors.defaultHome);
        if (owner) return home({ width: owners({ element: owner, strategy: 'variable', available: null }) });
        if (findVisible(reads, selectors.pageDocument) || SPACE_PAGE.test(location.pathname) ||
            !findVisible(reads, selectors.conversationShell)) return NOT_APPLICABLE;
        return UNKNOWN;
    },
    reading: {
        assistantRoot: selectors.assistantBody,
        userBubble: selectors.userBubble,
        exclude: selectors.floatingOverlay,
        fontTarget: `${selectors.blockCode}, ${selectors.writingEditor}`,
        fixedLine: selectors.blockCode,
        fullWidthActions: selectors.bubbleWrap
    },
    isExcluded(node, hit, surface) {
        if (hit.matches(selectors.bubbleButton) || (hit === node && hit.matches(selectors.writingEditor))) return hit.parentElement ?? false;
        return !(isPlaced(surface) && surface.label === 'quickChat' && hit === surface.host);
    },
    turnKey(element) {
        const owner = element.closest(selectors.turnOwner);
        return owner && (owner.getAttribute('data-turn-key') || owner.getAttribute('data-message-id'));
    },
    turnText: selectors.turnText,
    watch: {
        markers: selectors.markers,
        attributes: ['data-thread-user-message-navigation-content', 'data-pip-obstacle', 'data-composer-placement',
            'data-app-action-timeline-scroll', 'data-chatgpt-composer', 'data-composer-overlay-floating-ui'],
        timing: 'frame'
    }
} satisfies SiteAdapter;
