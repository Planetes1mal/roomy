import { chat, defineAdapter, home, NOT_APPLICABLE, owners, UNKNOWN } from '../runtime/adapter.ts';
import { findVisible, type Reads } from '../runtime/reads.ts';

export const selectors = {
    scroll: '.ds-virtual-list',
    list: '.ds-virtual-list-items',
    column: '.ds-virtual-list-visible-items',
    message: '.ds-message',
    assistantBody: '.ds-message .ds-markdown',
    userBubble: '.ds-message > div:has(> .ds-collapsible-text)',
    codeBanner: '.md-code-block-banner-wrap',
    controls: '.ds-button, [role="button"]',
    editor: 'textarea',
    markers: '.ds-virtual-list, .ds-virtual-list-items, .ds-virtual-list-visible-items, .ds-message, textarea'
};

function widthOwner(reads: Reads, start: Element): Element | null {
    for (let element: Element | null = start; element; element = element.parentElement) {
        const parent = element.parentElement;
        if (!parent) break;
        const max = parseFloat(reads.computed(element, 'max-width'));
        const available = reads.clientWidth(parent) - parseFloat(reads.computed(parent, 'padding-left')) -
            parseFloat(reads.computed(parent, 'padding-right'));
        if (Number.isFinite(max) && max > 0 && available > max + 1) return element;
    }
    return null;
}

export default defineAdapter({
    id: 'deepseek',
    selectors,
    discover(reads) {
        const column = findVisible(reads, selectors.column);
        const list = column?.closest(selectors.list);
        const scroll = list?.closest(selectors.scroll);
        if (column && list && scroll) {
            return chat({ root: column, scroll, pane: scroll, width: owners({ element: scroll, strategy: 'variable' }) });
        }
        if (column || findVisible(reads, selectors.scroll)) return UNKNOWN;
        const editor = findVisible(reads, selectors.editor);
        const owner = editor ? reads.native(() => widthOwner(reads, editor), null, 'width') : null;
        if (owner?.parentElement) {
            return home({ pane: owner.parentElement, width: owners({ element: owner, strategy: 'maxWidth' }) });
        }
        return NOT_APPLICABLE;
    },
    reading: {
        assistantRoot: selectors.assistantBody,
        userBubble: selectors.userBubble,
        exclude: `${selectors.codeBanner}, ${selectors.controls}`
    },
    watch: { markers: selectors.markers, timing: 'frame' }
});
