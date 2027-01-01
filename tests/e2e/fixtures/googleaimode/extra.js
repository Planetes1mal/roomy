module.exports.pageScenario = `
    window.addEventListener('load', async () => {
        const wait = () => new Promise(resolve => setTimeout(resolve, 100));
        const q = selector => document.querySelector(selector);
        const rect = selector => q(selector).getBoundingClientRect();
        const key = widerGeminiSettings.getSiteKeys('googleaimode');
        const set = (k, v) => {
            window.store[k] = v;
            window.deliverStorage({ [k]: { newValue:v } }, 'sync');
        };
        const width = (value, unit = 'px') => set(key.width, { chatWidthSetting:{ value, unit } });
        const marked = () => document.querySelectorAll('[data-wgx-width]').length;
        const hit = selector => {
            const node = q(selector);
            const box = node.getBoundingClientRect();
            return node.contains(document.elementFromPoint(box.left + 2, box.top + box.height / 2));
        };
        const geometry = () => ({
            answer:rect('.mZJni').width, shell:rect('.t0ITR').width,
            composerOffset:rect('.t0ITR textarea').left - rect('.mZJni').left,
            tabsOffset:rect('.P3mIxe').left - rect('.mZJni').left,
            questionOffset:rect('.tbIZh').right - rect('.mZJni').right,
            sources:rect('.oRipZb').width, gap:rect('.oRipZb').left - rect('.mZJni').right,
            sidebarRight:rect('[aria-hidden="false"]').right, answerLeft:rect('.mZJni').left,
            cardLeft:rect('.t0ITR').left, sourcesRight:rect('.oRipZb').right,
            reachable:['.mZJni', '.P3mIxe', '.t0ITR'].map(hit),
            viewport:document.documentElement.clientWidth, windowWidth:innerWidth,
            overflow:document.documentElement.scrollWidth - document.documentElement.clientWidth
        });
        try {
            await wait();
            const out = {};
            const start = location.href;
            width(700);
            q('button').click();
            out.entry = [marked(), location.href === start];
            document.body.append(q('template').content.cloneNode(true));
            await wait();
            const status = () => { let s; window.deliver({action:'getLayoutStatus'}, {}, v => {s=v;}); return s; };
            out.surface = status().surface.kind;
            out.at700 = geometry();
            width(1000);
            out.at1000 = geometry();
            width(90, 'percent');
            out.capped = geometry();
            out.sidebar = [];
            for (const [value, unit] of [[1000, 'px'], [70, 'percent'], [90, 'percent'], [2000, 'px']]) {
                width(value, unit);
                await wait();
                for (const action of ['close', 'open']) {
                    const button = q('button[data-sidebar="' + action + '"]');
                    const box = button.getBoundingClientRect();
                    const target = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
                    if (target !== button) throw Error('Sidebar toggle is covered: ' + action);
                    target.click();
                    await wait();
                    out.sidebar.push({ value, unit, open:action === 'open', ...geometry() });
                }
            }
            document.documentElement.style.overflowY = 'hidden';
            width(90, 'percent');
            out.noScrollbar = geometry();
            document.documentElement.style.removeProperty('overflow-y');
            await wait();
            const main = q('[data-artifact-opened]');
            main.setAttribute('data-artifact-opened','true');
            await wait();
            status();
            out.panel = [marked(), rect('.mZJni').width];
            main.setAttribute('data-artifact-opened','false');
            width(700);
            set(key.enabled,false);
            out.paused = [marked(), rect('.mZJni').width];
            set(key.enabled,true);
            const turn = q('[data-scope-id]');
            turn.remove();
            out.empty = [status().surface.kind, rect('.t0ITR').width];
            main.prepend(turn);
            out.returned = [status().surface.kind, rect('.mZJni').width];
            const wrap = document.createElement('div');
            wrap.setAttribute('data-container-id','');
            wrap.style.display = 'contents';
            const answer = q('.mZJni');
            answer.replaceWith(wrap);
            wrap.append(answer);
            out.wrappedSurface = status().surface.kind;
            out.wrapped = geometry();
            main.remove();
            await wait();
            out.exit = [status().surface.kind, marked(), location.href === start];
            q('.e9EfHf').remove();
            document.body.classList.add('five');
            document.body.append(q('template').content.cloneNode(true));
            width(1200);
            out.five = geometry();
            width(100, 'percent');
            out.fiveMax = geometry();
            set(key.enabled, false);
            out.fiveNative = geometry();
            set(key.enabled, true);
            document.body.classList.add('single');
            out.single = [status().capabilities.width, marked()];
            const mode = async (name, template) => {
                q('.e9EfHf')?.remove();
                document.body.className = name;
                await wait();
                document.body.append(q(template).content.cloneNode(true));
                await wait();
            };
            const place = () => {
                const [answer, card, sources, tabs] = ['.pWvJNd', '.t0ITR', '.oRipZb', '.P3mIxe'].map(rect);
                return { kind:status().surface.kind, state:status().capabilities.width, answer:answer.width, left:answer.left,
                    card:card.width, cardOffset:card.left - answer.left, tabsOffset:tabs.left - answer.left,
                    below:sources.top >= answer.bottom, beside:sources.left - answer.right, sources:sources.width, end:document.documentElement.clientWidth - sources.right,
                    form:q('[data-wg-aim-form]')?.dataset.wgAimForm ?? null };
            };
            const modes = async (name, template = 'template') => {
                await mode(name, template);
                if (name.includes('rail')) q('button[data-sidebar="close"]').click();
                set(key.enabled, false);
                await wait();
                const native = place();
                set(key.enabled, true);
                const samples = {};
                for (const value of [700, 1000, 2000]) { width(value); await wait(); samples[value] = place(); }
                set(key.enabled, false);
                await wait();
                const back = place();
                set(key.enabled, true);
                return { native, samples, back };
            };
            width(1000);
            out.compact = await modes('compact');
            out.edge = await modes('compact edge');
            out.rail = await modes('compact rail');
            out.fixed = await modes('compact rail fixed');
            await mode('compact', 'template');
            const earlier = q('[data-scope-id]').cloneNode(true);
            earlier.classList.add('earlier');
            q('[data-scope-id]').before(earlier);
            const turnWidths = () => ['.pWvJNd', '.sources'].flatMap(part => [...document.querySelectorAll('[data-scope-id] ' + part)]
                .map(node => Math.round(node.getBoundingClientRect().width)));
            set(key.enabled, false);
            await wait();
            out.turns = { native:turnWidths() };
            set(key.enabled, true);
            width(1000);
            await wait();
            out.turns.on = turnWidths();
            out.stacked = await modes('thirteen stacked');
            width(1000);
            out.resized = [];
            for (const name of ['compact', 'five', 'thirteen stacked', 'thirteen', 'single', 'compact', 'five']) {
                document.body.className = name;
                await wait();
                out.resized.push([name, status().capabilities.width, place().below, place().form]);
            }
            out.thirteen = await modes('thirteen');
            await mode('thirteen nested', '#nested');
            q('.t0ITR').style.gridColumn = 'auto';
            await wait();
            out.overview = [status().surface.kind, marked()];
            q('.e9EfHf').remove();
            const nested = q('#nested').content;
            const question = document.createElement('div');
            question.className = 'ilZyRc';
            question.setAttribute('data-rfsp', '');
            question.innerHTML = '<div class="xEFZqe"><div class="tbIZh">A follow-up</div></div>';
            nested.querySelector('[data-artifact-opened]').prepend(question);
            out.nested = await modes('thirteen nested', '#nested');
            report(out);
        } catch (error) { report({error:String(error.stack || error)}); }
    });
`;

module.exports.check = function (out, expected, { assert, near }) {
    assert.deepStrictEqual(out.entry, [0, true], 'search and its entry toggle stay native');
    assert.strictEqual(out.surface, 'chat');
    const cap = sample => sample.viewport - sample.sidebarRight - expected.sourceWidth - expected.sourceGap - 48;
    assert.strictEqual(out.noScrollbar.viewport - out.capped.viewport, 16, 'the fixture reserves a real scrollbar gutter');
    for (const sample of [out.capped, out.noScrollbar]) {
        assert(cap(sample) > 700 && cap(sample) < sample.viewport * .9, 'the percent case reaches the available-space cap');
    }
    for (const [sample, width] of [[out.at700, 700], [out.at1000, Math.min(1000, cap(out.at1000))],
        [out.capped, cap(out.capped)], [out.noScrollbar, cap(out.noScrollbar)]]) {
        near(sample.answer, width, 'answer width');
        near(sample.shell, width + 40, 'composer keeps its original outer inset');
        near(sample.composerOffset, 0, 'input text aligns with answers');
        near(sample.tabsOffset, 0, 'tabs align with the left edge of answers');
        near(sample.questionOffset, 0, 'questions align with the right edge of answers');
        near(sample.sources, expected.sourceWidth, 'sources keep their native width');
        near(sample.gap, expected.sourceGap, 'sources stay clear of answers');
        assert.strictEqual(sample.overflow, 0);
    }
    for (const sample of out.sidebar) {
        const sidebar = sample.open ? 261 : 64;
        const label = [sample.viewport, sample.value + sample.unit, sample.open ? 'open' : 'closed'].join(' ');
        const requested = sample.unit === 'percent' ? sample.windowWidth * sample.value / 100 : sample.value;
        near(sample.answer, Math.min(requested, cap(sample)), label + ': width within the usable area');
        near(sample.answerLeft - sidebar, sample.viewport - sample.sourcesRight, label + ': centered between the rail and viewport edge');
        near(sample.composerOffset, 0, label + ': editor');
        near(sample.tabsOffset, 0, label + ': tabs');
        near(sample.questionOffset, 0, label + ': question');
        near(sample.gap, expected.sourceGap, label + ': sources gap');
        near(sample.sources, expected.sourceWidth, label + ': sources width');
        assert(sample.cardLeft > sidebar && sample.sourcesRight < sample.viewport, label + ': card and sources are inside the available bounds');
        assert(sample.reachable.every(Boolean), label + ': sidebar does not intercept the answer, tabs or composer');
        assert.strictEqual(sample.overflow, 0, label + ': no page overflow');
    }
    assert.deepStrictEqual(out.panel, [0, expected.nativeWidth]);
    assert.deepStrictEqual(out.paused, [0, expected.nativeWidth]);
    assert.deepStrictEqual(out.empty, ['home', 740]);
    assert.deepStrictEqual(out.returned, ['chat', 700]);
    assert.strictEqual(out.wrappedSurface, 'chat', 'wrapped answer remains a recognized conversation');
    near(out.wrapped.answer, 700, 'wrapped answer follows the width');
    near(out.wrapped.shell, 740, 'wrapped answer and follow-up box stay aligned');
    near(out.wrapped.gap, expected.sourceGap, 'wrapped answer leaves room for sources');
    near(out.wrapped.composerOffset, 0, 'wrapped answer and editor align');
    assert.deepStrictEqual(out.exit, ['notApplicable', 0, true]);
    const native = out.fiveNative;
    near(native.answer, 708, 'the five-column layout returns to its own answer width');
    near(native.shell, 748, 'the five-column composer returns to its own width');
    const limit = native.viewport - native.sidebarRight - native.gap - native.sources - 48;
    for (const [sample, wanted] of [[out.five, Math.min(1200, limit)], [out.fiveMax, limit]]) {
        near(sample.answer, wanted, 'five-column answer width');
        near(sample.shell, wanted + 40, 'five-column composer width');
        near(sample.sources, native.sources, 'five-column sources keep their width');
        near(sample.gap, native.gap, 'five-column sources keep their gap');
        near(sample.tabsOffset, 0, 'five-column tabs');
        near(sample.composerOffset, 0, 'five-column editor');
        near(sample.questionOffset, 0, 'five-column question');
        assert(sample.cardLeft > sample.sidebarRight && sample.sourcesRight < sample.viewport);
        assert.strictEqual(sample.overflow, 0);
    }
    assert.deepStrictEqual(out.single, ['notApplicable', 0], 'a single narrow column keeps its native layout');
    assert.deepStrictEqual(out.overview, ['notApplicable', 0], 'an AI Overview with a follow-up box stays native');
    assert.deepStrictEqual(out.resized, [['compact', 'active', false, 'beside'], ['five', 'active', false, null],
        ['thirteen stacked', 'active', true, 'below'], ['thirteen', 'active', false, null], ['single', 'notApplicable', false, null],
        ['compact', 'active', false, 'beside'], ['five', 'active', false, null]], 'the sources stay where Google puts them at each window width');
    assert.deepStrictEqual(out.turns.native, [708, 664, 276, 320], 'fixture: an earlier answer is wider than the latest one');
    assert(out.turns.on.every((value, i) => value >= out.turns.native[i]), 'no answer or source gets narrower than Google shows it: ' + JSON.stringify(out.turns));
    const besideRoom = 1294 - 261 - 320 - 48;
    for (const [name, room, card] of [['compact', besideRoom, 728], ['edge', besideRoom, 728], ['rail', 476, 728], ['fixed', 708, 728],
        ['stacked', 1150 - 261 - 48], ['thirteen'], ['nested']]) {
        const wide = name === 'thirteen' || name === 'nested';
        const { native, samples, back } = out[name];
        const label = text => `${name}: ${text}: ${JSON.stringify(out[name])}`;
        assert.strictEqual(native.state, 'paused', label('measured with Roomy off'));
        for (const [value, sample] of Object.entries(samples)) {
            assert.deepStrictEqual([sample.kind, sample.state], ['chat', 'active'], label('recognized'));
            if (room) near(sample.answer, Math.max(Math.min(Number(value), room), card ? native.answer : 0), label('answer width'));
            else assert(Number(value) === 2000 || Math.abs(sample.answer - Math.max(value, 708)) < 1, label('at least the width of Google, or its sources drop below'));
            near(sample.cardOffset, wide ? -20 : 0, label('input box lines up'));
            near(sample.card, card ?? sample.answer + (wide ? 40 : 0), label('input box follows the answer'));
            near(sample.tabsOffset, 0, label('tabs line up'));
            assert.strictEqual(sample.below, native.below, label('sources position'));
            if (!native.below) near(sample.beside, native.beside, label('sources keep their gap'));
            near(sample.sources, native.sources, label('sources keep their width'));
        }
        if (name === 'nested') near(samples[1000].left - 64, samples[1000].end, label('centered between the rail of the search page and the window edge'));
        assert.deepStrictEqual({ ...back, state:null }, { ...native, state:null }, label('turning Roomy off restores the page'));
    }
};

module.exports.runMotion = require('./motion.cjs');

module.exports.brokenSetup = `document.body.append(document.querySelector('template').content.cloneNode(true));`;
