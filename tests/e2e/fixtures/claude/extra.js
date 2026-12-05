module.exports = {
    scenario: `
        q('main.dframe-content').hidden = true;
        q('#grid-home').hidden = false;
        await width({ widthEnabled:true, chatWidthSetting:{ value:1100, unit:'px' } });
        const form = q('#grid-home form');
        out.gridHome = { kind:status().surface.kind, width:form.offsetWidth };
        await width({ widthEnabled:false });
        out.gridHome.native = form.offsetWidth;
        q('#grid-home').hidden = true;
        const pane = q('#split-pane');
        pane.hidden = false;
        const answer = pane.querySelector('.standard-markdown');
        const composer = pane.querySelector('form');
        async function splitState() {
            status();
            await wait();
            const scroll = pane.querySelector('[data-autoscroll-container]');
            const right = scroll.getBoundingClientRect().left + scroll.clientLeft + scroll.clientWidth;
            return { rail:rails(), gap:right - answer.getBoundingClientRect().right,
                width:answer.offsetWidth, composer:composer.offsetWidth };
        }
        await reading({ userFullWidth:true });
        out.splitWidthOff = await splitState();
        await width({ widthEnabled:true });
        out.splitActive = await splitState();
        await save(K.navigation, false);
        out.splitNavigationOff = await splitState();
        await save(K.navigation, true);
        pane.style.width = '1200px';
        out.splitWide = await splitState();
        pane.hidden = true;
        q('#share-page').hidden = false;
        const shareTranscript = q('#share-transcript');
        const shareText = () => { const s = getComputedStyle(shareTranscript);
            return shareTranscript.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); };
        async function shareState() {
            const s = status();
            await wait();
            const nav = q('.wg-nav') && !q('.wg-nav').hidden ? q('.wg-nav').getBoundingClientRect() : null;
            const scroll = q('#share-scroll');
            return { kind:s.surface.kind, status:s.status, text:shareText(), font:parseFloat(getComputedStyle(q('#share-answer')).fontSize),
                rail:!!nav, railFits:!!nav && nav.left >= shareTranscript.getBoundingClientRect().right - 16.5 &&
                    nav.right <= scroll.getBoundingClientRect().left + scroll.clientWidth + 0.5 };
        }
        await reading({ messageFontSize:100, userFullWidth:false });
        await width({ widthEnabled:false });
        out.shareNative = await shareState();
        await width({ widthEnabled:true, chatWidthSetting:{ value:1100, unit:'px' } });
        await reading({ messageFontSize:125 });
        out.shareActive = await shareState();
        await width({ chatWidthSetting:{ value:100, unit:'percent' } });
        out.shareFull = await shareState();
        q('#share-page').hidden = true;
        q('#code-project').hidden = false;
        const codeStatus = status();
        await wait();
        out.codeProject = { kind:codeStatus.surface.kind, status:codeStatus.status, owners:qa('[data-wgx-width]').length, rails:rails() };
        q('#code-project').hidden = true;`,
    check(out, expected, { assert }) {
        assert.deepStrictEqual(out.gridHome, { kind:'home', width:1100, native:656 });
        for (const state of [out.splitWidthOff, out.splitActive]) {
            assert.strictEqual(state.rail, 1, `navigation is visible in the narrow Artifacts split: ${JSON.stringify(state)}`);
            assert.ok(state.gap >= 24 && state.composer === state.width, 'messages and composer clear the rail together');
        }
        assert.strictEqual(out.splitNavigationOff.rail, 0);
        assert.ok(out.splitNavigationOff.width > out.splitActive.width, 'disabling navigation returns its gutter');
        assert.strictEqual(out.splitWide.rail, 1);
        assert.ok(out.splitWide.width > out.splitActive.width, 'widening the split lets the chat use more space');
        assert.deepStrictEqual([out.shareNative.kind, Math.round(out.shareNative.text)], ['chat', 720], `fixture: the share page column is 720px natively: ${JSON.stringify(out.shareNative)}`);
        assert.deepStrictEqual([out.shareActive.kind, out.shareActive.status], ['chat', 'active'], `a share page widens like a conversation: ${JSON.stringify(out.shareActive)}`);
        assert.ok(Math.abs(out.shareActive.text - 1100) <= 1, `the share page column reaches the requested width: ${JSON.stringify(out.shareActive)}`);
        assert.ok(Math.abs(out.shareActive.font - out.shareNative.font * 1.25) < 0.6, 'the share page follows the text size');
        assert.ok(out.shareActive.rail && out.shareFull.rail && out.shareFull.railFits, `the share page keeps its Timeline beside the column: ${JSON.stringify(out.shareFull)}`);
        assert.deepStrictEqual(out.codeProject, { kind:'notApplicable', status:'notApplicable', owners:0, rails:0 },
            `a Claude Code project page stays native and reports not applicable: ${JSON.stringify(out.codeProject)}`);
    }
};
