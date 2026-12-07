const assert = require('assert');

const utils = {
    ...require('../src/shared/settings.ts'),
    ...require('../src/shared/codecs.ts'),
    ...require('../src/shared/protocol.ts'),
    hasCapability: require('../src/shared/sites.ts').hasCapability
};
const plain = value => JSON.parse(JSON.stringify(value));
assert.ok(utils, 'settings utils are exposed');

{
    const normalized = utils.normalizeStorage({
        chatWidth: 1350,
        presets: [
            { id: 'p1', nameKey: 'btnNarrow', width: 800 },
            { id: 'p2', nameKey: 'btnDefault', width: 1000 },
            { id: 'p3', nameKey: 'btnWider', width: 1200 },
            { id: 'p4', nameKey: 'btnUltra', width: 1350 },
            { id: 'p5', nameKey: 'btnInsane', width: 2000 }
        ]
    });

    assert.strictEqual(normalized.chatWidthSetting.value, 1350);
    assert.strictEqual(normalized.chatWidthSetting.unit, 'px');
    assert.strictEqual(normalized.presets[0].value, 800);
    assert.strictEqual(normalized.presets[0].unit, 'px');
    assert.strictEqual(normalized.presetsByUnit.px[3].value, 1350);
    assert.strictEqual(normalized.presetsByUnit.percent[1].value, 70);
    assert.strictEqual(normalized.presetsByUnit.percent[1].unit, 'percent');
    assert.strictEqual(normalized.legacyChatWidth, 1350);
}

{
    const normalized = utils.normalizeStorage({
        chatWidthSetting: { value: 125, unit: 'percent' },
        widthPercentMin: 40,
        widthPercentMax: 95
    });

    assert.strictEqual(normalized.chatWidthSetting.value, 95);
    assert.strictEqual(normalized.chatWidthSetting.unit, 'percent');
    assert.strictEqual(utils.getWidthCssValue(normalized.chatWidthSetting), '95vw');
    assert.strictEqual(normalized.legacyChatWidth, 1000);
}

for (const [unit, limits] of [['px', utils.PX_RANGE], ['percent', utils.PERCENT_RANGE]]) {
    for (const min of [limits.min, limits.min + 1, limits.min + 0.5]) {
        for (const max of [min + 1, min + limits.step * 2.5, limits.max - 1, limits.max]) {
            const ranges = unit === 'px' ? { widthMin: min, widthMax: max } : { widthPercentMin: min, widthPercentMax: max };
            const inputs = [min - limits.step, min, min + 0.5, (min + max) / 2, max - 0.5, max, max + limits.step];
            let previous = -Infinity;
            for (const input of inputs.sort((a, b) => a - b)) {
                const result = utils.normalizeWidthSetting({ value: input, unit }, ranges);
                const label = JSON.stringify({ unit, min, max, input, result });
                assert.strictEqual(result.unit, unit, label);
                assert.ok(result.value >= min && result.value <= max, label);
                assert.ok(result.value >= previous, label);
                assert.strictEqual(utils.normalizeWidthSetting(result, ranges).value, result.value, label);
                previous = result.value;
            }
        }
    }
}

for (const site of utils.SITE_IDS) {
    for (const unit of ['px', 'percent']) {
        for (const input of [0, 49, 75, 1025, 6000]) {
            const stored = { chatWidth: 1350, chatgptReadingSettings: { messageFontSize: 150 } };
            const current = utils.normalizeSiteSettings(stored, site);
            const requested = { ...current, chatWidthSetting: { value: input, unit } };
            const written = { ...stored, ...utils.getSiteWidthStoragePayload(requested, site) };
            const restored = utils.normalizeSiteSettings(written, site);
            assert.deepStrictEqual(restored.chatWidthSetting, utils.normalizeWidthSetting(requested.chatWidthSetting, current));
            assert.strictEqual(restored.messageFontSize, current.messageFontSize);
            for (const other of utils.SITE_IDS.filter(id => id !== site)) {
                assert.deepStrictEqual(utils.normalizeSiteSettings(written, other), utils.normalizeSiteSettings(stored, other),
                    JSON.stringify({ site, other, unit, input }));
            }
        }
    }
}

{
    const normalized = utils.normalizeStorage({
        presetsByUnit: {
            px: [
                { id: 'p1', nameKey: 'btnNarrow', value: 800, unit: 'px' },
                { id: 'p2', nameKey: 'btnDefault', value: 1000, unit: 'px' },
                { id: 'p3', nameKey: 'btnWider', value: 1200, unit: 'px' },
                { id: 'p4', nameKey: 'btnUltra', value: 1350, unit: 'px' },
                { id: 'p5', nameKey: 'btnInsane', value: 9000, unit: 'px' }
            ],
            percent: [
                { id: 'p1', name: 'Small', value: 40, unit: 'percent' },
                { id: 'p2', nameKey: 'btnDefault', value: 70, unit: 'percent' },
                { id: 'p3', nameKey: 'btnWider', value: 80, unit: 'percent' },
                { id: 'p4', nameKey: 'btnUltra', value: 90, unit: 'percent' },
                { id: 'p5', nameKey: 'btnInsane', value: 125, unit: 'percent' }
            ]
        }
    });

    assert.strictEqual(normalized.presetsByUnit.percent[0].value, 50);
    assert.strictEqual(normalized.presetsByUnit.percent[0].unit, 'percent');
    assert.strictEqual(normalized.presetsByUnit.percent[4].value, 100);
    assert.strictEqual(normalized.presetsByUnit.percent[4].unit, 'percent');
    assert.strictEqual(normalized.presetsByUnit.px[4].value, 2000);
    assert.strictEqual(normalized.presetsByUnit.px[4].unit, 'px');
}

{
    const normalized = utils.normalizeStorage({
        presets: [
            { id: 'p1', name: 'Desk', width: 850 },
            { id: 'p2', nameKey: 'btnDefault', value: 1000, unit: 'px' },
            { id: 'p3', name: 'Wrong unit', value: 1550, unit: 'em' },
            { id: 'p4', nameKey: 'btnUltra', value: 70, unit: 'percent' },
            { id: 'p5', nameKey: 'btnInsane', value: 2000, unit: 'px' }
        ]
    });

    assert.strictEqual(normalized.presetsByUnit.px[0].value, 850, 'a legacy shortcut without a unit keeps its pixel width');
    assert.strictEqual(normalized.presetsByUnit.px[0].name, 'Desk');
    assert.strictEqual(normalized.presetsByUnit.px[2].value, 1200, 'an unknown unit restores just this shortcut');
    assert.strictEqual(normalized.presetsByUnit.px[2].name, undefined);
    assert.strictEqual(normalized.presetsByUnit.px[3].value, 1350);
    assert.strictEqual(normalized.presetsByUnit.px[3].unit, 'px');
    assert.strictEqual(normalized.presetsByUnit.percent[1].value, 70);
    assert.strictEqual(normalized.presetsByUnit.percent[3].value, 90);
}

{
    const density = utils.deriveDensityFromCompactness(50);
    assert.strictEqual(density.messageCompactness, 50);
    assert.strictEqual(density.messageLineHeight, 1.32);
    assert.strictEqual(density.messageParagraphSpacing, 7);
}

{
    const off = utils.deriveDensityFromCompactness(0);
    const low = utils.deriveDensityFromCompactness(5);
    const medium = utils.deriveDensityFromCompactness(50);
    const high = utils.deriveDensityFromCompactness(100);

    assert.strictEqual(off.messageLineHeight, 1.42);
    assert.strictEqual(off.messageParagraphSpacing, 12);
    assert.ok(low.messageLineHeight <= 1.4, 'low compactness must not be looser than Gemini native line height');
    assert.ok(low.messageParagraphSpacing < off.messageParagraphSpacing);
    assert.ok(low.messageLineHeight > medium.messageLineHeight);
    assert.ok(low.messageParagraphSpacing > medium.messageParagraphSpacing);
    assert.ok(medium.messageLineHeight > high.messageLineHeight);
    assert.ok(medium.messageParagraphSpacing > high.messageParagraphSpacing);
    assert.strictEqual(high.messageLineHeight, 1.24);
    assert.strictEqual(high.messageParagraphSpacing, 2);
}

{
    const normalized = utils.normalizeDensity({
        messageCompactness: 100,
        messageLineHeight: 4,
        messageParagraphSpacing: -5,
        messageSpacingCustom: true
    });

    assert.strictEqual(normalized.messageCompactness, 100);
    assert.strictEqual(normalized.messageLineHeight, 1.8);
    assert.strictEqual(normalized.messageParagraphSpacing, 0);
    assert.strictEqual(normalized.messageSpacingCustom, true);
}

{
    assert.strictEqual(
        utils.getWidthCssValue({ value: 1200, unit: 'px' }),
        '1200px'
    );
    assert.strictEqual(
        utils.getWidthCssValue({ value: 88, unit: 'percent' }),
        '88vw'
    );
}

{
    assert.strictEqual(utils.normalizeStorage({}).widthEnabled, true, 'existing installs remain enabled');
    assert.strictEqual(utils.normalizeStorage({ widthEnabled: false }).widthEnabled, false);
    assert.strictEqual(utils.normalizeStorage({ widthEnabled: 'false' }).widthEnabled, true);
    assert.strictEqual(utils.normalizeStorage({ widthEnabled: 0 }).widthEnabled, true);
    assert.strictEqual(utils.normalizeStorage({}).userFullWidth, false);
    assert.strictEqual(utils.normalizeStorage({ userFullWidth: true }).userFullWidth, true);
    assert.strictEqual(utils.normalizeStorage({ userFullWidth: 'yes' }).userFullWidth, false);
}

{
    assert.strictEqual(utils.normalizeFontSize(undefined), 100);
    assert.strictEqual(utils.normalizeFontSize('abc'), 100);
    assert.strictEqual(utils.normalizeFontSize(50), 75);
    assert.strictEqual(utils.normalizeFontSize(250), 200);
    assert.strictEqual(utils.normalizeFontSize(150), 150);
    assert.strictEqual(utils.normalizeStorage({}).messageFontSize, 100);
    assert.strictEqual(utils.normalizeStorage({ messageFontSize: 130 }).messageFontSize, 130);
    assert.strictEqual(utils.normalizeStorage({ messageFontSize: 30 }).messageFontSize, 75);
    assert.strictEqual(utils.normalizeStorage({ messageFontSize: 999 }).messageFontSize, 200);
}

{
    assert.strictEqual(utils.normalizeUiLanguage(undefined), 'auto');
    assert.strictEqual(utils.normalizeUiLanguage('auto'), 'auto');
    assert.strictEqual(utils.normalizeUiLanguage('en'), 'en');
    assert.strictEqual(utils.normalizeUiLanguage('zh_CN'), 'zh_CN');
    assert.strictEqual(utils.normalizeUiLanguage('zh_TW'), 'zh_TW');
    assert.strictEqual(utils.normalizeUiLanguage('ko'), 'ko');
    assert.strictEqual(utils.normalizeUiLanguage('ja'), 'ja');
    assert.strictEqual(utils.normalizeUiLanguage('es'), 'es');
    assert.strictEqual(utils.normalizeUiLanguage('fr'), 'auto');
    assert.strictEqual(utils.normalizeStorage({}).uiLanguage, 'auto');
    assert.strictEqual(utils.normalizeStorage({ uiLanguage: 'en' }).uiLanguage, 'en');
    assert.strictEqual(utils.normalizeStorage({ uiLanguage: 'zh_TW' }).uiLanguage, 'zh_TW');
    assert.strictEqual(utils.normalizeStorage({ uiLanguage: 'ko' }).uiLanguage, 'ko');
    assert.strictEqual(utils.normalizeStorage({ uiLanguage: 'ja' }).uiLanguage, 'ja');
    assert.strictEqual(utils.normalizeStorage({ uiLanguage: 'es' }).uiLanguage, 'es');
    assert.strictEqual(utils.normalizeStorage({ uiLanguage: 'fr' }).uiLanguage, 'auto');
}

{
    assert.deepStrictEqual(['auto', 'light', 'dark', 'system', 'Dark', 1, null, undefined].map(utils.normalizeUiTheme),
        ['auto', 'light', 'dark', 'auto', 'auto', 'auto', 'auto', 'auto']);
    assert.strictEqual(utils.normalizeStorage({}).uiTheme, 'auto', 'a new install follows the system');
    assert.strictEqual(utils.normalizeStorage({ uiTheme: 'dark' }).uiTheme, 'dark');
    assert.strictEqual(utils.normalizeStorage({ uiTheme: 'light', uiLanguage: 'ja' }).uiTheme, 'light');
    const payload = utils.getSiteWidthStoragePayload({ ...utils.normalizeSiteWidthSettings({}, 'chatgpt'), uiTheme: 'dark' }, 'chatgpt');
    assert.strictEqual(payload[utils.CHATGPT_WIDTH_KEY].uiTheme, undefined, 'the theme stays out of site settings');
}

{
    const stored = {
        widthEnabled: false,
        chatWidth: 1350,
        widthMin: 900,
        widthMax: 1800,
        presets: utils.getDefaultPresetsForUnit('px').map(preset => ({ ...preset, name: 'Gemini preset' }))
    };
    const gemini = utils.normalizeSiteWidthSettings(stored, 'gemini');
    const chatgpt = utils.normalizeSiteWidthSettings(stored, 'chatgpt');
    assert.strictEqual(gemini.chatWidthSetting.value, 1350, 'Gemini keeps its legacy width');
    assert.strictEqual(gemini.widthEnabled, false);
    assert.strictEqual(chatgpt.widthEnabled, true, 'Gemini pause must not disable ChatGPT');
    assert.strictEqual(gemini.presetsByUnit.px[0].name, 'Gemini preset');
    assert.strictEqual(chatgpt.chatWidthSetting.value, 1000, 'ChatGPT starts independently');
    assert.strictEqual(chatgpt.widthMin, 700);
    assert.strictEqual(chatgpt.presetsByUnit.px[0].name, undefined);

    const payload = utils.getSiteWidthStoragePayload({
        ...chatgpt,
        widthEnabled: false,
        chatWidthSetting: { value: 95, unit: 'percent' },
        widthPercentMin: 40,
        widthPercentMax: 90,
        presetsByUnit: {
            ...chatgpt.presetsByUnit,
            percent: chatgpt.presetsByUnit.percent.map(preset => ({ ...preset, name: 'ChatGPT preset' }))
        },
        codeWrap: true,
        uiLanguage: 'ja'
    }, 'chatgpt');
    assert.deepStrictEqual(Object.keys(payload), [utils.CHATGPT_WIDTH_KEY]);
    const updated = utils.normalizeSiteWidthSettings({ ...stored, ...payload }, 'chatgpt');
    assert.strictEqual(updated.chatWidthSetting.value, 90, 'ChatGPT uses its own range');
    assert.strictEqual(updated.widthEnabled, false, 'ChatGPT pause survives width normalization');
    assert.strictEqual(payload[utils.CHATGPT_WIDTH_KEY].widthEnabled, false);
    assert.strictEqual(updated.presetsByUnit.percent[0].name, 'ChatGPT preset');
    assert.strictEqual(updated.presetsByUnit.percent[4].value, 90);
    assert.strictEqual(payload[utils.CHATGPT_WIDTH_KEY].codeWrap, undefined);
    assert.strictEqual(payload[utils.CHATGPT_WIDTH_KEY].uiLanguage, undefined);
    assert.strictEqual(payload[utils.CHATGPT_WIDTH_KEY].chatWidth, undefined);
    assert.strictEqual(payload[utils.CHATGPT_WIDTH_KEY].presets, undefined);
    assert.strictEqual(utils.normalizeSiteWidthSettings({ ...stored, ...payload }, 'gemini').chatWidthSetting.value, 1350);

    const legacyPayload = utils.getSiteWidthStoragePayload(gemini, 'gemini');
    assert.strictEqual(legacyPayload.widthEnabled, false);
    assert.strictEqual(legacyPayload.chatWidth, 1350);
    assert.strictEqual(legacyPayload.presets[0].name, 'Gemini preset');
    assert.strictEqual(legacyPayload[utils.CHATGPT_WIDTH_KEY], undefined);
    const invalid = utils.normalizeSiteWidthSettings({
        [utils.CHATGPT_WIDTH_KEY]: { widthMin: 1800, widthMax: 900, presetsByUnit: { px: [] } }
    }, 'chatgpt');
    assert.strictEqual(invalid.widthMin, 700);
    assert.strictEqual(invalid.widthMax, 2000);
    assert.strictEqual(invalid.presetsByUnit.px.length, 5);
}

{
    const legacy = { widthEnabled: false, messageFontSize: 120, codeWrap: true,
        [utils.CHATGPT_WIDTH_KEY]: { widthEnabled: false, chatWidthSetting: { value: 1200, unit: 'px' } } };
    const gemini = utils.normalizeSiteSettings(legacy, 'gemini');
    const chatgpt = utils.normalizeSiteSettings(legacy, 'chatgpt');
    assert.strictEqual(gemini.siteEnabled, true);
    assert.strictEqual(gemini.widthEnabled, false);
    assert.strictEqual(gemini.messageFontSize, 120);
    assert.strictEqual(chatgpt.siteEnabled, true);
    assert.strictEqual(chatgpt.messageFontSize, 100, 'ChatGPT does not inherit Gemini reading values');
    assert.strictEqual(chatgpt.messageCompactness, 0);
    assert.strictEqual(chatgpt.messageSpacingCustom, false);
    assert.strictEqual(chatgpt.userFullWidth, false);
    assert.strictEqual(chatgpt.codeWrap, undefined, 'ChatGPT has no extension code-wrap field');
    assert.strictEqual(utils.normalizeSiteSettings({ chatgptEnabled: false }, 'chatgpt').siteEnabled, false);
    assert.strictEqual(utils.normalizeSiteSettings({ chatgptEnabled: false }, 'gemini').siteEnabled, true);
    assert.deepStrictEqual(Object.keys(utils.getSiteEnabledPatch('chatgpt', false)), ['chatgptEnabled']);

    const stored = { ...legacy, [utils.CHATGPT_READING_KEY]: { messageFontSize: 130, userFullWidth: true } };
    const readingPatch = utils.getSiteReadingPatch(stored, 'chatgpt', { messageCompactness: 40, codeWrap: true });
    assert.deepStrictEqual(Object.keys(readingPatch), [utils.CHATGPT_READING_KEY]);
    const reading = readingPatch[utils.CHATGPT_READING_KEY];
    assert.strictEqual(reading.messageFontSize, 130);
    assert.strictEqual(reading.userFullWidth, true);
    assert.strictEqual(reading.messageCompactness, 40);
    assert.strictEqual(reading.codeWrap, undefined);
    const widthPatch = utils.getSiteWidthStoragePayload(utils.normalizeSiteSettings(stored, 'chatgpt'), 'chatgpt');
    const afterWidth = utils.normalizeSiteSettings({ ...stored, ...widthPatch }, 'chatgpt');
    assert.strictEqual(afterWidth.messageFontSize, 130, 'width writes keep ChatGPT reading values');
    assert.strictEqual(afterWidth.userFullWidth, true);

    const geminiPatch = utils.getSiteReadingPatch(stored, 'gemini', { messageFontSize: 150 });
    assert.deepStrictEqual(plain(geminiPatch), { messageFontSize: 150 }, 'partial Gemini edit writes only that field');
    const densityPatch = utils.getSiteReadingPatch(stored, 'gemini', { messageCompactness: 50 });
    assert.deepStrictEqual(Object.keys(densityPatch).sort(),
        ['messageCompactness', 'messageLineHeight', 'messageParagraphSpacing', 'messageSpacingCustom']);
}

{
    assert.strictEqual(utils.normalizeSiteSettings({ deepseekMessageNavigationEnabled: true }, 'deepseek').navigationEnabled, undefined);
    assert.deepStrictEqual(Object.keys(utils.getSiteNavigationPatch('deepseek', true)), []);
    assert.strictEqual(utils.normalizeSiteSettings({}, 'gemini').navigationEnabled, true);
    assert.strictEqual(utils.normalizeSiteSettings({ chatgptMessageNavigationEnabled: false }, 'chatgpt').navigationEnabled, false);
    assert.strictEqual(utils.normalizeSiteSettings({ chatgptMessageNavigationEnabled: false }, 'gemini').navigationEnabled, true);
    assert.deepStrictEqual(Object.keys(utils.getSiteNavigationPatch('gemini', false)), ['geminiMessageNavigationEnabled']);
    assert.ok(utils.getSiteStorageKeys('chatgpt').includes('chatgptMessageNavigationEnabled'));
    assert.strictEqual(utils.normalizeSiteSettings({}, 'chatgpt').dotsTimeline, false, 'the Timeline stays off on ChatGPT Dots pages by default');
    assert.strictEqual(utils.normalizeSiteSettings({ chatgptDotsTimelineEnabled: true }, 'chatgpt').dotsTimeline, true);
    assert.deepStrictEqual(utils.getSiteDotsTimelinePatch('chatgpt', true), { chatgptDotsTimelineEnabled: true });
    assert.ok(utils.getSiteStorageKeys('chatgpt').includes('chatgptDotsTimelineEnabled'), 'the ChatGPT script receives the Dots setting');
    assert.strictEqual('dotsTimeline' in utils.normalizeSiteSettings({}, 'claude'), false, 'only ChatGPT has the Dots setting');
    assert.deepStrictEqual(utils.getSiteDotsTimelinePatch('claude', true), {});
}

for (const site of utils.SITE_IDS) {
    const at = record => utils.SITE_WIDTH_KEYS[site] ? { [utils.SITE_WIDTH_KEYS[site]]: record } : record;
    const switched = (record, unit) => plain(utils.switchWidthUnit(utils.normalizeSiteSettings(at(record), site), unit).chatWidthSetting);
    const label = text => `${site}: ${text}`;
    assert.deepStrictEqual(switched({ chatWidthSetting: { value: 1200, unit: 'px' } }, 'percent'), { value: 70, unit: 'percent' },
        label('settings saved before the field existed switch to the % default'));
    assert.deepStrictEqual(switched({ chatWidthSetting: { value: 85, unit: 'percent' } }, 'px'), { value: 1000, unit: 'px' },
        label('settings saved before the field existed switch to the px default'));
    assert.deepStrictEqual(switched({ chatWidthSetting: { value: 85, unit: 'percent' } }, 'percent'), { value: 85, unit: 'percent' },
        label('picking the current unit keeps the width'));
    for (const lastWidthByUnit of ['wide', 1200, null, [1200, 85], { px: '1200', percent: null }, { px: {}, percent: [85] }]) {
        assert.deepStrictEqual(switched({ chatWidthSetting: { value: 85, unit: 'percent' }, lastWidthByUnit }, 'px'), { value: 1000, unit: 'px' },
            label(`a malformed field ${JSON.stringify(lastWidthByUnit)} falls back to the px default`));
        assert.deepStrictEqual(switched({ chatWidthSetting: { value: 1200, unit: 'px' }, lastWidthByUnit }, 'percent'), { value: 70, unit: 'percent' },
            label(`a malformed field ${JSON.stringify(lastWidthByUnit)} falls back to the % default`));
    }
    assert.deepStrictEqual(switched({ chatWidthSetting: { value: 85, unit: 'percent' }, lastWidthByUnit: { px: 9000 } }, 'px'), { value: 2000, unit: 'px' },
        label('a remembered px width above the range is clamped'));
    assert.deepStrictEqual(switched({ chatWidthSetting: { value: 1200, unit: 'px' }, lastWidthByUnit: { percent: 5 } }, 'percent'), { value: 50, unit: 'percent' },
        label('a remembered % width below the range is clamped'));

    const write = (stored, edit) => {
        const settings = utils.normalizeSiteSettings(stored, site);
        return { ...stored, ...utils.getSiteWidthStoragePayload({ ...settings, ...edit(settings) }, site) };
    };
    const width = stored => plain(utils.normalizeSiteSettings(stored, site).chatWidthSetting);
    let stored = write({}, () => ({ chatWidthSetting: { value: 1200, unit: 'px' } }));
    stored = write(stored, settings => utils.switchWidthUnit(settings, 'percent'));
    assert.deepStrictEqual(width(stored), { value: 70, unit: 'percent' });
    stored = write(stored, () => ({ chatWidthSetting: { value: 85, unit: 'percent' } }));
    stored = write(stored, settings => utils.switchWidthUnit(settings, 'px'));
    assert.deepStrictEqual(width(stored), { value: 1200, unit: 'px' }, label('px brings back 1200 px'));
    stored = write(stored, settings => utils.switchWidthUnit(settings, 'percent'));
    assert.deepStrictEqual(width(stored), { value: 85, unit: 'percent' }, label('% brings back 85%'));
    const record = utils.SITE_WIDTH_KEYS[site] ? stored[utils.SITE_WIDTH_KEYS[site]] : stored;
    assert.deepStrictEqual(plain(record.lastWidthByUnit), { px: 1200, percent: 85 }, label('the widths sync next to chatWidthSetting'));
    stored = write(stored, () => ({ widthPercentMax: 80 }));
    stored = write(stored, settings => utils.switchWidthUnit(settings, 'px'));
    assert.deepStrictEqual(width(stored), { value: 1200, unit: 'px' }, label('a range edit keeps the remembered widths'));
    stored = write(stored, settings => utils.switchWidthUnit(settings, 'percent'));
    assert.deepStrictEqual(width(stored), { value: 80, unit: 'percent' }, label('a remembered width is clamped to the current range'));
    for (const other of utils.SITE_IDS.filter(id => id !== site)) {
        assert.deepStrictEqual(utils.normalizeSiteSettings(stored, other), utils.normalizeSiteSettings({}, other), `${site} widths stay out of ${other}`);
    }
}

console.log('settings-utils tests passed');
