export const CLASSES = {
    siteActive: 'wider-core-active',
    widthActive: 'wider-width-active',
    navGutter: 'wider-nav-gutter'
} as const;

export const ATTRIBUTES = {
    site: 'data-wgx-site',
    width: 'data-wgx-width',
    reading: 'data-wgx-reading',
    full: 'data-wgx-full',
    fullPath: 'data-wgx-full-path',
    font: 'data-wgx-font',
    line: 'data-wgx-line',
    space: 'data-wgx-space',
    codeWrap: 'data-wgx-code-wrap',
    own: 'data-wgx-own'
} as const;

export const VARIABLES = {
    width: '--wgx-width',
    fit: '--wgx-fit',
    available: '--wgx-available',
    gutter: '--wgx-gutter',
    pad: '--wgx-pad',
    box: '--wgx-box',
    font: '--wgx-font',
    line: '--wgx-line',
    lineCut: '--wgx-line-cut',
    marginTop: '--wgx-mt',
    marginBottom: '--wgx-mb',
    fontScale: '--wgx-font-scale',
    density: '--wgx-density',
    spaceScale: '--wgx-space-scale',
    manualLine: '--wgx-manual-line',
    manualGap: '--wgx-manual-gap'
} as const;

export const GRID = 'data-wg-aim-grid';

export const GEMINI_READING = {
    line: 'data-wg-line',
    gap: 'data-wg-gap',
    lineHeight: '--wg-native-line-height',
    lineCut: '--wg-line-reduction',
    rowGap: '--wg-native-row-gap'
} as const;

export type LegacyMarkers = {
    readonly rootClasses: readonly string[];
    readonly bodyClasses: readonly string[];
    readonly rootProperties: readonly string[];
    readonly attributes: readonly string[];
    readonly nodeProperties: readonly string[];
};

const CURRENT = {
    rootClasses: [CLASSES.siteActive, CLASSES.widthActive, CLASSES.navGutter],
    bodyClasses: [],
    rootProperties: [VARIABLES.width, VARIABLES.fit, VARIABLES.gutter, VARIABLES.fontScale, VARIABLES.density, VARIABLES.spaceScale,
        VARIABLES.manualLine, VARIABLES.manualGap],
    attributes: [ATTRIBUTES.site, ATTRIBUTES.width, ATTRIBUTES.reading, ATTRIBUTES.full, ATTRIBUTES.fullPath,
        ATTRIBUTES.font, ATTRIBUTES.line, ATTRIBUTES.space],
    nodeProperties: [VARIABLES.available, VARIABLES.pad, VARIABLES.box, VARIABLES.font, VARIABLES.line, VARIABLES.lineCut,
        VARIABLES.marginTop, VARIABLES.marginBottom]
} as const satisfies LegacyMarkers;

export const LEGACY = {
    gemini: {
        rootClasses: [...CURRENT.rootClasses, 'wider-gemini-active', 'wider-gemini-width-enabled'],
        bodyClasses: [...CURRENT.bodyClasses, 'code-wrap-enabled', 'wider-gemini-user-full-width', 'wider-gemini-density-enabled',
            'wider-gemini-font-enabled', 'wider-gemini-spacing-custom'],
        rootProperties: [...CURRENT.rootProperties, '--gemini-chat-width', '--gemini-density-progress', '--gemini-density-spacing-scale',
            '--gemini-font-scale', '--gemini-message-line-height', '--gemini-message-paragraph-spacing'],
        attributes: [...CURRENT.attributes, 'data-wg-typography', 'data-wg-line', 'data-wg-spacing', 'data-wg-gap'],
        nodeProperties: [...CURRENT.nodeProperties, '--wg-native-font-size', '--wg-native-line-height', '--wg-line-reduction',
            '--wg-native-margin-top', '--wg-native-margin-bottom', '--wg-native-row-gap']
    },
    chatgpt: {
        rootClasses: [...CURRENT.rootClasses, 'wider-chatgpt-width-active', 'wider-chatgpt-nav-gutter'],
        bodyClasses: [],
        rootProperties: [...CURRENT.rootProperties, '--wg-chatgpt-width', '--wg-chatgpt-nav-gutter', '--wgc-font-scale', '--wgc-density',
            '--wgc-space-scale', '--wgc-manual-line', '--wgc-manual-gap'],
        attributes: [...CURRENT.attributes, 'data-wgc-width', 'data-wgc-reading', 'data-wgc-full', 'data-wgc-full-path', 'data-wgc-font',
            'data-wgc-line', 'data-wgc-space'],
        nodeProperties: [...CURRENT.nodeProperties, '--wg-chatgpt-available-width', '--wgc-font', '--wgc-line', '--wgc-line-cut', '--wgc-mt', '--wgc-mb']
    },
    googleaimode: {
        ...CURRENT,
        attributes: [...CURRENT.attributes, 'data-wg-aim-motion', GRID, 'data-wg-aim-ready', 'data-wg-aim-form'],
        nodeProperties: [...CURRENT.nodeProperties, '--wg-aim-available', '--wg-aim-sidebar-inset', '--wg-aim-native-bias', '--wg-aim-native',
            '--wg-aim-source-space', '--wg-aim-tracks', '--wg-aim-source-tracks', '--wg-aim-requested', '--wg-aim-widest']
    },
    core: CURRENT
} as const satisfies Record<string, LegacyMarkers>;
