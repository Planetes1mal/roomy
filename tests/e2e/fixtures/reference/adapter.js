import { chat, defineAdapter, home, NOT_APPLICABLE, owners, UNKNOWN } from '../../../../src/content/runtime/adapter.ts';
import { findVisible } from '../../../../src/content/runtime/reads.ts';

const selectors = {
    column: 'main .column[data-conversation]',
    scroll: 'main .scroll',
    composer: 'main .composer',
    footer: 'main .composer-wrap',
    userBubble: '[data-role="user"] .bubble',
    assistantRoot: '[data-role="assistant"] .markdown',
    markers: 'main, .column, .composer, .scroll, [data-role]'
};

export default defineAdapter({
    id: 'reference',
    selectors,
    discover(reads) {
        const column = findVisible(reads, selectors.column);
        const composer = findVisible(reads, selectors.composer);
        if (!column) {
            if (composer && composer.getAttribute('data-placement') === 'home') {
                return home({ width: owners({ element: composer, strategy: 'maxWidth' }) });
            }
            return document.body.dataset.page === 'settings' ? NOT_APPLICABLE : UNKNOWN;
        }
        return chat({
            root: column,
            scroll: column.closest(selectors.scroll) || column.parentElement,
            footer: composer ? composer.closest(selectors.footer) : null,
            lead: column.querySelector(':scope > [data-lead]'),
            historyPage: Number(column.dataset.historyPage) || null,
            width: owners(...(composer ? [column, composer] : [column]).map(element => ({ element, strategy: 'maxWidth' })))
        });
    },
    reading: { assistantRoot: selectors.assistantRoot, userBubble: selectors.userBubble },
    turnKey: element => element.getAttribute('data-turn-key'),
    turnText: '.ask',
    attachment: '.file',
    rail: { topInset: 56, bottomInset: 8, scrollInset: 72 },
    watch: { markers: selectors.markers, attributes: ['data-conversation', 'data-role', 'data-placement'], timing: 'frame' }
});
