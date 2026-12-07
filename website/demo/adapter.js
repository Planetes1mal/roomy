import { chat, defineAdapter, owners, UNKNOWN } from '../../src/content/runtime/adapter.ts';
import { findVisible } from '../../src/content/runtime/reads.ts';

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
    id: 'demo',
    selectors,
    discover(reads) {
        const column = findVisible(reads, selectors.column);
        if (!column) return UNKNOWN;
        const composer = findVisible(reads, selectors.composer);
        return chat({
            root: column,
            scroll: column.closest(selectors.scroll) || column.parentElement,
            footer: composer ? composer.closest(selectors.footer) : null,
            width: owners(...(composer ? [column, composer] : [column]).map(element => ({ element, strategy: 'maxWidth' })))
        });
    },
    reading: { assistantRoot: selectors.assistantRoot, userBubble: selectors.userBubble },
    turnKey: element => element.getAttribute('data-turn-key'),
    rail: { topInset: 56, bottomInset: 8, scrollInset: 72 },
    watch: { markers: selectors.markers, attributes: ['data-conversation', 'data-role'], timing: 'frame' }
});
