module.exports = {
    scenario: `
        const live = () => window.contexts[window.contexts.length - 1];
        const box = el => el.getBoundingClientRect();
        async function layout() {
            const s = status();
            await wait();
            const main = box(q('[role="main"]'));
            const nav = q('.wg-nav') && !q('.wg-nav').hidden ? box(q('.wg-nav')) : null;
            return { kind:s.surface.kind, status:s.status, main:main.width, mainRight:main.right,
                row:rect('column').width, rowLeft:rect('column').left - main.left, rowRight:main.right - rect('column').right,
                composer:rect('composer').width, rail:rails(), railLeft:nav && nav.left, railRight:nav && nav.right,
                contentRight:live().navigation.contentRight() };
        }
        await reading({ messageFontSize:100, userFullWidth:false });
        await width({ widthEnabled:true, chatWidthSetting:{ value:1000, unit:'px' } });
        out.wide = await layout();
        const follow = document.createElement('div');
        follow.className = 'grok-follow';
        follow.innerHTML = '<div class="grok-follow-frame" data-probe="follow-frame"><div data-slot="follow-up-suggestions" role="toolbar">' +
            '<div><button type="button" data-follow-up-index="0">Ask more</button></div></div></div>';
        probe('dock').after(follow);
        await wait();
        out.follow = { left:rect('follow-frame').left - rect('composer').left, right:rect('follow-frame').right - rect('composer').right };
        follow.remove();
        await wait();
        q('#right-pane').hidden = false;
        out.pane = await layout();
        q('#right-pane').hidden = true;
        out.paneClosed = await layout();

        probe('composer').setAttribute('data-composer-variant', 'temporary');
        out.privateChat = await layout();
        probe('composer').setAttribute('data-composer-variant', 'default');

        q('[data-probe="chat-body"]').hidden = true;
        q('#home').hidden = false;
        q('#home-form').setAttribute('data-composer-variant', 'temporary');
        s = status();
        await wait();
        out.privateNew = { kind:s.surface.kind, status:s.status, width:contentWidth('home-composer'), rails:rails() };
        q('#home-form').setAttribute('data-composer-variant', 'default');
        q('#home').hidden = true;

        q('#share-page').hidden = false;
        const shareRow = q('#share-row');
        const shareText = () => { const st = getComputedStyle(shareRow);
            return box(shareRow).width - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight); };
        async function shareState() {
            const st = status();
            await wait();
            const nav = q('.wg-nav') && !q('.wg-nav').hidden ? box(q('.wg-nav')) : null;
            const scroll = q('#share-scroll');
            return { kind:st.surface.kind, status:st.status, text:shareText(), font:parseFloat(getComputedStyle(q('#share-answer')).fontSize),
                owners:qa('[data-wgx-width]').length, rail:!!nav,
                railFits:!!nav && nav.left >= box(shareRow).right - 17.5 && nav.right <= box(scroll).left + scroll.clientLeft + scroll.clientWidth + 0.5 };
        }
        await width({ widthEnabled:false });
        out.shareNative = await shareState();
        await width({ widthEnabled:true });
        await reading({ messageFontSize:125 });
        out.shareActive = await shareState();
        await width({ chatWidthSetting:{ value:100, unit:'percent' } });
        out.shareFull = await shareState();
        q('#share-page').hidden = true;
        q('[data-probe="chat-body"]').hidden = false;
        await width({ chatWidthSetting:{ value:1000, unit:'px' } });
        await reading({ messageFontSize:100 });`,
    check(out, expected, { assert }) {
        const near = (actual, wanted, label, tolerance = 1) => assert.ok(Math.abs(actual - wanted) <= tolerance, `${label}: ${actual}, expected ${wanted}`);
        assert.deepStrictEqual([out.wide.kind, out.wide.status, out.wide.rail], ['chat', 'active', 1]);
        near(out.wide.row, 1034, 'a turn row is the text width plus its 17 px side padding');
        near(out.wide.composer, out.wide.row, 'the composer keeps the width of the turn rows');
        assert.ok(Math.abs(out.follow.left) <= 1 && Math.abs(out.follow.right) <= 1,
            `follow-up suggestions that appear after an answer line up with the composer: ${JSON.stringify(out.follow)}`);
        near(out.pane.main, out.wide.main * 0.4, `the right pane takes 60% of the content area: ${JSON.stringify(out.pane)}`);
        assert.deepStrictEqual([out.pane.kind, out.pane.status, out.pane.rail], ['chat', 'active', 1], `the right pane keeps the conversation: ${JSON.stringify(out.pane)}`);
        assert.ok(out.pane.row <= out.pane.main - 48 + 0.5 && Math.abs(out.pane.rowLeft - out.pane.rowRight) <= 1,
            `rows follow main and keep at least 24 px on each side next to the pane: ${JSON.stringify(out.pane)}`);
        near(out.pane.composer, out.pane.row, 'the composer follows the rows next to the pane');
        assert.ok(out.pane.railRight <= out.pane.mainRight + 0.5 && out.pane.railLeft >= out.pane.contentRight - 0.5,
            `the Timeline stays inside main, left of the pane: ${JSON.stringify(out.pane)}`);
        near(out.paneClosed.row, out.wide.row, 'closing the pane restores the width');
        assert.deepStrictEqual(out.privateChat, { ...out.wide, rail:1 }, 'a private chat works like a normal chat');
        assert.deepStrictEqual([out.privateNew.kind, out.privateNew.status, out.privateNew.rails], ['home', 'active', 0], 'a new private chat widens only the composer');
        near(out.privateNew.width, 1000, 'the new private chat composer width');
        assert.deepStrictEqual([out.shareNative.kind, Math.round(out.shareNative.text)], ['chat', 730], `fixture: the share column is 730 px natively: ${JSON.stringify(out.shareNative)}`);
        assert.deepStrictEqual([out.shareActive.kind, out.shareActive.status, out.shareActive.owners], ['chat', 'active', 1],
            `a share page widens like a conversation and has no composer: ${JSON.stringify(out.shareActive)}`);
        near(out.shareActive.text, 1000, 'the share column reaches the requested width');
        near(out.shareActive.font, out.shareNative.font * 1.25, 'the share page follows the text size', 0.6);
        assert.ok(out.shareActive.rail && out.shareFull.rail && out.shareFull.railFits, `the share page keeps its Timeline beside the column: ${JSON.stringify(out.shareFull)}`);
    }
};

module.exports.runMotion = require('./motion.cjs');
